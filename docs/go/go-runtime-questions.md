---
title: Go 运行时常见面试题总结
description: 用批量下载回单的例子讲解 Go 运行时常见面试题，涵盖 GMP 调度、GOMAXPROCS、网络 I/O、系统调用、栈增长、逃逸分析、内存分配、三色标记、混合写屏障、Green Tea GC 和内存调优。
category: Go
tag:
  - Go 运行时
  - Go 面试
head:
  - - meta
    - name: keywords
      content: Go运行时,Go面试题,Golang面试题,GMP调度,GOMAXPROCS,netpoll,逃逸分析,内存分配,三色标记,混合写屏障,Green Tea GC,GOGC,GOMEMLIMIT
---

你好，我是小 G。假设咱们要批量下载 100 张电子回单，银行那边要求，同一时间最多只能有 4 个下载请求。

你让 AI 帮忙改一下代码。它在程序开头加了一行 `runtime.GOMAXPROCS(4)`，后面还是每张回单启动一个 goroutine 去下载。

**前 4 个请求都发出去了，银行还没返回数据。第 5 个请求能发出去吗？**

能。前面 4 个 goroutine 等响应的时候，其他 goroutine 可以接着发请求。要弄清楚这行代码到底限制了什么，得先看看 Go 是怎么调度 goroutine 的。

这篇文章整理了 **20 道 Go 运行时面试题**。文中的代码用 Go 1.26.4（darwin/arm64）验证过，调度策略、内存分配和垃圾回收的实现细节也以这个版本为准。官网的源码会随版本更新，想对照本机的实现，可以运行 `go env GOROOT`，到输出目录下的 `src/runtime` 里找对应文件。

## GMP 调度模型

### G、M、P 分别是什么？为什么要有 P？

执行 `go download(id)`，Go 运行时要安排一个线程来执行 `download`。这里涉及[调度器的三个核心数据结构](https://go.dev/src/runtime/HACKING.md)。

| 名称           | 代表什么                   | 和这次下载有什么关系                                            |
| -------------- | -------------------------- | --------------------------------------------------------------- |
| G（Goroutine） | 一个 goroutine             | 记录执行到哪里了、栈在哪里、当前是在运行还是等待                |
| M（Machine）   | 一个操作系统线程           | 真正执行下载代码的线程                                          |
| P（Processor） | 执行用户 Go 代码所需的资源 | 包含本地运行队列、内存分配缓存等，M 拿到 P 才能执行用户 Go 代码 |

假设把 100 个下载任务都放在同一个队列里，再用一把锁保护这个队列。线程越多，取放任务时就越容易发生锁竞争。给每个 P 分一个本地队列，大部分时候线程只需要操作当前 P 的队列。

![M 持有 P 执行下载任务 G1，G2 和 G3 还在 P 的本地队列里等着](https://oss.javaguide.cn/github/javaguide/go/gmp-download.webp)

**那把队列直接放到 M 上不就行了吗？** 假如图里的 M 执行 G1 时卡在了系统调用里，排在后面的 G2 和 G3 怎么办？

把队列放在 P 上，运行时就可以把这个 P 交给另一个 M，G2 和 G3 不用等原来的线程回来。内存分配缓存 `mcache` 也放在 P 上。这样即使线程数增加，也只需要维护 `GOMAXPROCS` 份这样的资源。

### GOMAXPROCS 设为 1，多个 goroutine 还能并发执行吗？

可以。**`GOMAXPROCS` 决定 P 的数量，限制同一时刻能并行执行用户 Go 代码的线程数。** 已经发出去、还在等响应的请求有多少个，它管不着。

做个小实验。咱们用发送编号表示请求已经发出，用等待 `finish` 模拟等银行返回数据。只有收齐了 5 个编号，才允许这些下载结束。

```go
package main

import (
    "fmt"
    "runtime"
    "sync"
)

func main() {
    runtime.GOMAXPROCS(1)
    started := make(chan int)
    finish := make(chan struct{})
    var wg sync.WaitGroup
    for i := 1; i <= 5; i++ {
        wg.Go(func() {
            started <- i
            <-finish
        })
    }
    for range 5 {
        fmt.Println("开始下载", <-started)
    }
    fmt.Println("允许结束")
    close(finish)
    wg.Wait()
}
```

一次运行的结果如下。这里用到了 Go 1.25 新增的 `WaitGroup.Go`。

```text
开始下载 5
开始下载 1
开始下载 2
开始下载 3
开始下载 4
允许结束
```

编号的顺序可能会变。打印“允许结束”的那一刻，有几个任务已经开始了？又有几个任务结束了？

![只有一个 P，关闭 finish 前，5 个下载任务都已开始，尚无任务结束](./images/gomaxprocs-downloads.svg)

主 goroutine 已经收齐了 5 个编号，说明 5 个任务都开始了。可这时还没执行 `close(finish)`，谁也过不了 `<-finish` 这一行。

回到开头的需求。假设只有这一个进程负责下载，可以让 4 个 goroutine 从同一个任务队列取回单编号，每个 goroutine 下载完一张再取下一张。具体写法可以看并发篇的[协程池示例](./go-concurrency-questions.md#如何用-channel-限制并发数-和协程池有什么区别)。如果启动了 3 个服务实例，每个实例都按这个办法限制为 4 个，银行那边就可能同时收到 12 个请求。

### 容器里 GOMAXPROCS 默认等于 CPU 核数吗？

要看程序能用多少 CPU。比如宿主机有 32 个逻辑 CPU，进程可以在这 32 个 CPU 上运行，Linux 容器的 CPU 限额是 2.5 核。按 Go 1.26 的默认策略，`GOMAXPROCS` 取多少？

答案是 **3**。从 [Go 1.25](https://go.dev/doc/go1.25#runtime) 开始，Linux 上的运行时会比较逻辑 CPU 数、CPU 亲和性允许使用的 CPU 数和 cgroup 的 CPU 配额。配额表示一段时间内允许使用的平均算力，换算为并行度时向上取整。这里算出来是 3，再和前两个数取最小值，结果就是 `min(32, 32, 3) = 3`。

再把配额降到 1 核呢？在上面的条件下，默认值是 2。按照 [`runtime.GOMAXPROCS` 的计算规则](https://pkg.go.dev/runtime@go1.26.4#GOMAXPROCS)，除非逻辑 CPU 数或 CPU 亲和性允许使用的 CPU 数小于 2，否则默认值至少是 2。

这两个例子假设主模块声明的 Go 版本至少为 1.25，没有手动指定 `GOMAXPROCS`，也没有调整相关的 `GODEBUG` 选项。较旧的语言版本默认关闭容器配额感知和自动更新。

用 `runtime.GOMAXPROCS(0)` 可以读出当前值。通过环境变量 `GOMAXPROCS` 或调用 `runtime.GOMAXPROCS(n)` 指定正数，都会关闭自动更新。想恢复运行时的默认策略，可以调用 `runtime.SetDefaultGOMAXPROCS()`。

### 新建的 goroutine 会按创建顺序执行吗？什么是工作窃取？

再看前面的输出，为什么 5 号能跑到 1 号前面？

在 Go 1.26.4 的[调度器源码](https://go.dev/src/runtime/proc.go)中，`newproc` 创建好新的 G 后，调用 `runqput` 尝试把它放到当前 P 的 `runnext` 位置。这个位置只能放一个 G，原来占着这个位置的 G 会被挪到普通运行队列里。

假设主 goroutine 一口气创建了 5 个 G，中间没有切换，5 号就有机会留在 `runnext` 里。等主 goroutine 去接收编号时，调度器可以先选中 5 号。这个例子只能解释一种可能的顺序，业务代码不能依赖它。

如果创建 100 个 G 时，大部分都排在 P1 上，P2 却没任务了呢？

持有 P2 的线程 M2 可以尝试从其他 P 的本地队列里取走一批可运行的 G，这就是**工作窃取（work stealing）**。比如 P1 的普通队列里还有 20 个 G，队列没有并发变化时，M2 一次可以取走 10 个。M1 正在执行的 G1 不在这 20 个里面。

![P1 的本地队列里有 20 个 G，M2 取走其中 10 个，M1 继续执行 G1](https://oss.javaguide.cn/github/javaguide/go/work-stealing.webp)

**取走 10 个，P2 的队列就多了 10 个吗？** 看一下 [`runqsteal`](https://github.com/golang/go/blob/go1.26.4/src/runtime/proc.go#L7727-L7748)，它会挑出 1 个 G 交给调度器执行，剩下的 9 个才排进 P2 的本地队列。

如果某个 P 的普通队列已经放满了，`runqputslow` 可以把其中一半的 G 连同这次准备入队的 G 一起放到全局队列里。即使本地一直有任务，`findRunnable` 也会定期优先看看全局队列，以免那里的 G 一直等下去。

**本地队列一空，M 就去其他 P 上偷任务吗？** 还有别的地方能找到任务。比如全局队列里有待运行的 G，就可以从中取一批。前面发给银行的请求也可能刚好有了响应，满足条件时，[调度器](https://github.com/golang/go/blob/go1.26.4/src/runtime/proc.go#L3440-L3525)会先做一次非阻塞的网络轮询，看看有没有能继续执行的 G。这些地方都没找到任务，才会考虑工作窃取。

## goroutine 的阻塞与抢占

### goroutine 阻塞在网络 I/O 上，线程也会跟着阻塞吗？

假设请求已经发出，程序执行到 `conn.Read(buf)`，银行要过 200 毫秒才返回第一批数据。对调用方来说，这一行确实要等。线程需要陪着它等 200 毫秒吗？

以 Linux 上 Go 标准库管理、支持网络轮询的 TCP 连接为例，通常不用。假设线程 M1 拿着 P1，正在执行下载任务 G1。

Go 在非阻塞套接字上[尝试读取数据](https://go.dev/src/internal/poll/fd_unix.go)。如果已经有数据，直接读出来返回。如果暂时读不到，系统调用返回 `EAGAIN`。在没有就绪通知的情况下，运行时会挂起 G1。这 200 毫秒里，M1 可以继续用手上的 P1 执行 G2。

![G1 等待网络数据时 M1 可以运行 G2，连接可读后 G1 重新变为可运行状态](./images/netpoll-read.svg)

Linux 的 [epoll](../cs-basics/operating-system/io-multiplexing.md) 通知连接可读后，Go 的[网络轮询器（netpoll）](https://go.dev/src/runtime/netpoll.go)让 G1 重新变为**可运行**状态。等调度器选中 G1，它才会再次尝试读取数据。

**可读就意味着一张回单已经下载完了吗？** 不一定。一次 `Read` 可能只拿到文件开头的几百个字节，读后面的内容时还可能再等几次。

运行时也可能安排线程阻塞在 `epoll_wait` 上。一个线程可以同时等很多条连接的事件，因此用不着给每条连接单独留一个等待的线程。

### 如果阻塞的是系统调用，G、M、P 会怎么样？

回单下载完了，G1 要把它写到本地磁盘。假设这时还是 M1 拿着 P1 执行 G1。刚才等网络数据时，M1 还能接着跑 G2。写普通文件时，系统调用有可能把 M1 也阻塞住，这时候谁来跑 G2 呢？

对于走 `entersyscall` 的普通系统调用，如果很快就返回了，M1 可能继续使用 P1 执行 G1。如果调用迟迟没有返回，运行时的监控线程 `sysmon` 可以收回 P1，交给另一个线程 M2。对于走 `entersyscallblock` 的调用，运行时会在进入时就交出 P。

![G1 随 M1 阻塞在系统调用中，M2 接手 P1 后可以执行队列里的 G2](./images/gmp-handoff.svg)

**M2 已经拿着 P1 执行 G2 了，M1 从系统调用返回后怎么办？** M1 得拿到一个 P 才能接着执行 G1。如果拿不到，G1 就要回到可运行状态，等调度器再安排。

这也解释了为什么把 `GOMAXPROCS` 设成 4，进程里的操作系统线程数仍然可能超过 4。光是阻塞在系统调用里的线程就可能有好几个。

### 只有一个 P，一个 goroutine 一直做计算，其他 goroutine 还有机会运行吗？

有。比如下载完一张回单，某个 goroutine 开始逐字节计算校验值，循环里没有调用其他函数，也没有主动让出 CPU。

从 [Go 1.14](https://go.dev/doc/go1.14#runtime) 开始，主流平台支持异步抢占。以 Linux 为例，运行时可以给执行这段代码的线程发送信号。如果当前指令处于[可以安全抢占的位置](https://go.dev/src/runtime/preempt.go)，运行时就有机会暂停这个 G，安排其他 G 执行。

**每个 goroutine 都能分到固定的 10 毫秒吗？**

不能。Go 1.26.4 的 `runtime/proc.go` 里确实有一个 `forcePreemptNS`，值为 10 毫秒。`sysmon` 观察到某个 P 的调度计数长时间没有变化，会尝试发起抢占。这个时间可能由多个通过 `runnext` 接续执行的 G 共享，发出抢占请求后也未必立刻就能切换。

## 栈与内存分配

### goroutine 很轻量，启动 1 万个要占多少内存？

多个 goroutine 可以复用一个线程。比如前面 G1 在等网络响应，原来的线程接着执行 G2，这次切换可以由 Go 运行时在用户态完成，省去了操作系统切换线程的开销。

另一个原因是栈。每个 goroutine 都有自己的栈，可以从很小的空间开始，调用层次变深了再扩容。对 Java 比较熟悉的同学，可以对照一下 [Java 虚拟线程](../java/concurrent/virtual-thread.md)如何复用平台线程。

如果面试官问起 1 万个 goroutine 要占多少内存，光拿起始栈大小乘以 1 万就不够了。除了栈和运行时维护的 G 等数据结构，得看每个任务还拿着多少数据。假设每个下载任务都先分配了一块 64 KiB 的缓冲区，等待的时候还得留着，光这些缓冲区加起来就有 625 MiB。

### 每个 goroutine 的栈都是 2 KiB 吗？栈不够了怎么办？

Go 1.26.4 的 [`runtime/stack.go`](https://go.dev/src/runtime/stack.go) 中，`stackMin` 是 2048 字节。你还会看到另一个变量 `startingStackSize`。运行时可以根据 GC 扫描到的栈使用情况，调整后续新建 goroutine 的起始栈大小。

假如一个 goroutine 在解析文件时不断递归调用函数，栈快用完了，接下来会发生什么？

大多数 Go 函数在入口处有栈空间检查。空间不够时，运行时会申请一块更大的连续空间，把正在使用的栈内容复制过去，修正指向旧栈中变量的指针，然后继续执行。新栈的大小通常从原来的 2 倍开始算，如果连这次调用需要的空间都放不下，就继续翻倍。

递归结束后，栈也有机会在 GC 期间缩小。每返回一层函数都重新申请一块更小的栈，反复复制的开销就太大了。

### g0 是什么？goroutine 的栈都快用完了，在哪里执行扩栈操作？

回到刚才递归解析文件的例子。要申请新栈、复制数据、修正指针，执行这些操作本身也得用栈。要是还在原来那块快用完的栈上执行，空间从哪儿来？

每个 M 都有一块[系统栈](https://go.dev/src/runtime/HACKING.md)，运行时用一个特殊的 G 来管理它，这个 G 就是 **g0**。同一个 M 轮流执行多个业务 goroutine 时，每个业务 goroutine 都有自己的栈，而这个 M 只需要一块 g0 栈。

以 Go 1.26.4 的 ARM64 实现为例，当 G1 的栈空间不足时，[`morestack`](https://github.com/golang/go/blob/go1.26.4/src/runtime/asm_arm64.s#L457-L507) 会保存执行位置等信息，切换到当前 M 的 g0 栈上调用 `newstack`。等[栈复制完成](https://github.com/golang/go/blob/go1.26.4/src/runtime/stack.go#L1180-L1192)，再切回 G1，让它用新栈继续执行。

![M 切到 g0 栈执行扩栈操作，把指针 p 修正为新栈中 x 的地址，再切回 G1](./images/g0-stack-growth.svg)

拿图里的指针 `p` 来说，它保存着变量 `x` 的地址。搬到新栈上以后，`x` 的地址变了。要是把 `p` 的值原样复制过去，它指向的还是旧栈里的位置。

**这里需要再启动一个线程吗？** 不需要。切换前后执行这段扩栈操作的是同一个 M，变的是它正在使用的栈。

### 什么是逃逸分析？返回局部变量的地址一定会分配堆内存吗？

函数返回后，调用方还能用它返回的指针。假如指针指向的对象放在已经失效的栈帧里，再去读就有问题了。[逃逸分析](https://go.dev/src/cmd/compile/internal/escape/escape.go)是编译器在编译时做的分析，用来判断对象的指针会流向哪里，能不能安全地把对象放在栈上。

下面两处都调用了 `newReceipt()`，一处只取回单号，另一处把指针保存到了全局变量里。大家猜一下，每次调用分别会在堆上分配几次内存？

```go
package main

import (
    "fmt"
    "testing"
)

type Receipt struct {
    ID   int64
    Size int64
}

func newReceipt() *Receipt {
    return &Receipt{ID: 42}
}

var id int64
var saved *Receipt

func main() {
    read := testing.AllocsPerRun(1000, func() {
        id = newReceipt().ID
    })
    keep := testing.AllocsPerRun(1000, func() {
        saved = newReceipt()
    })
    fmt.Println(read, keep)
}
```

保存为 `escape.go`，用 [`testing.AllocsPerRun`](https://pkg.go.dev/testing#AllocsPerRun) 统计每次执行匿名函数的平均分配次数。

```shell
go run escape.go
go run -gcflags=-l escape.go
```

第一条命令输出 `0 1`，第二条输出 `1 1`。只改了一个编译参数，为什么第一处就多了一次分配？

默认编译时，编译器把 `newReceipt` 的函数体直接展开到了调用处，这叫**内联**。第一处只用到了字段 `ID`，连整个结构体都可以省掉。第二处的指针保存在全局变量里，函数返回以后仍然能通过 `saved` 访问对象，所以发生了堆分配。

加上 `-l` 关闭内联，单独编译的 `newReceipt` 得把指针交给调用方，这个例子里两处调用就都产生了一次堆分配。

还可以运行 `go run -gcflags=-m escape.go` 看编译器的分析结果。你会同时看到 `&Receipt{...} escapes to heap` 和 `&Receipt{...} does not escape`。**看清楚每条信息对应的行号**，函数定义处和内联后的调用处可能有不同的结论。

### Go 是怎么分配堆内存的？每次分配都要加锁吗？

假设在堆上分配一个 `[33]byte`。按照 Go 1.26.4 的[内存分配规格表](https://go.dev/src/internal/runtime/gc/sizeclasses.go)，32 字节这一档放不下，下一档是 48 字节。这个数组会独占一个 48 字节的槽位，剩下的 15 字节也不能再分给别的对象。

去哪里找空位呢？[内存分配器](https://go.dev/src/runtime/malloc.go)把一段连续的页组织成一个 span。分配普通小对象时，同一个 span 里的槽位大小相同。

1. 先查当前 P 的缓存 `mcache`。对应的 span 里还有空位，直接分配就行，这一步通常不用加锁。
2. 用完了，向负责管理这类 span 的 `mcentral` 申请另一个有空位的 span。一次补充的空间够后续多次分配使用。
3. 如果没有合适的 span，再由 `mheap` 分配连续的页。堆里也找不到可用空间时，才需要向操作系统申请更多内存。

![33 字节的数组占用一个 48 字节的槽位，当前 P 的 mcache 有空位时直接分配，用完才向 mcentral 申请 span](./images/heap-size-class.svg)

大对象走的路径短一些。比如回单文件需要一块 8 MiB 的缓冲区，分配到堆上时会直接按页分配，跳过上面的小对象缓存。

## 垃圾回收

### Go 怎么判断一个对象能不能回收？什么是三色标记？

一张回单已经发给用户了，GC 能回收存放回单的字节数组吗？这得看程序还能不能找到它。

Go 的垃圾回收器从一批起点出发，比如全局变量、goroutine 栈上的有效指针，顺着指针去找堆上的对象。这些起点叫 **GC Roots**。

可以用三种颜色描述[标记过程](https://go.dev/src/runtime/mgc.go)中对象的状态。

- **白色**。本轮还没发现这个对象。
- **灰色**。已经发现这个对象，还有它里面的指针等着扫描。
- **黑色**。这个对象已经扫描完毕。

假设全局缓存里还存着回单对象，回单的 `Data` 字段指向存放文件内容的字节数组。GC 扫描完缓存，发现了这张回单。此时回单是灰色的，字节数组还是白色的。

![GC 沿回单的 Data 找到字节数组并直接标黑，互相引用的 X 和 Y 从根不可达，标记结束时仍为白色](./images/gc-tricolor.svg)

接着扫描回单对象，GC 就能顺着 `Data` 找到字节数组。**为什么字节数组从白色直接变成了黑色？** `[]byte` 的底层数组里没有指针，找到它就可以直接标黑，用不着挨个检查文件里的字节。

再看右边的两个普通对象 X 和 Y。它们虽然互相引用，但从根出发一个也找不到。本轮标记结束时它们仍然是白色的，清扫阶段就可以回收它们。

### 并发标记时，业务代码还在修改指针，怎么避免漏标？

假设缓存里有 A、B 两张回单，分别用 `a`、`b` 两个指针访问。回单结构体里有个 `Data []byte` 字段。GC 已经扫描完 A，正准备扫描 B。此时只有 B 的 `Data` 指向一块文件数据，业务代码把这块数据转交给了 A。

```go
a.Data = b.Data
b.Data = nil
```

如果没有额外处理，GC 扫描 B 时，原来的指针已经没了。A 又已经扫描完了。文件数据明明还可以通过 A 访问，却有可能被漏掉。

![文件数据的引用从待扫描的 B 转到已扫描的 A，写屏障记录 A 的新指针和 B 的旧指针](./images/write-barrier.svg)

Go 使用[混合写屏障](https://go.dev/src/runtime/mbarrier.go)处理这类问题。并发标记期间，修改堆对象或全局变量中的指针时，运行时会关注即将写入的新指针和即将被覆盖的旧指针。

第一行写入 `a.Data` 的新指针和第二行清空 `b.Data` 前的旧指针，都指向**同一块文件数据**。写屏障记录下这些指针，GC 就有机会标记这块数据。即使后来谁都不用了，它也可能多保留一轮，等下一轮 GC 再回收。

**给函数里的局部指针赋值呢？** 如果编译器能确定写入的位置就在当前栈帧里，通常可以省去写屏障。混合写屏障让 GC 在标记收尾时省去了重新扫描所有 goroutine 栈的工作。这个阶段仍然有一次短暂的全局停顿。

**给 `a.Data[0]` 赋一个字节也要做这些事吗？** 单纯修改字节不会改变对象之间的引用关系，不需要这种指针写屏障。

### Go 的 GC 会暂停整个程序吗？为什么停顿很短，接口也可能变慢？

会。Go 1.26 的垃圾回收器采用并发标记清扫，堆对象不分代，也不通过搬移存活对象来整理空间。即便标记和清扫的大部分工作可以和业务代码同时进行，仍然有需要暂停所有用户 Go 代码的阶段，也就是常说的 **STW（Stop The World）**。

一次正常的 GC 周期开始时，运行时会短暂停下来，收尾上一轮的清扫工作，开启写屏障并准备标记任务。随后恢复业务代码，并发标记存活对象。标记结束时还会再暂停一次，完成标记收尾，关闭写屏障，之后的清扫可以和业务代码并发进行。

回到回单下载服务。假设一批请求同时返回，每个请求都要给文件内容分配内存，后台 GC 来不及完成标记，怎么办？

运行时可以让申请内存的 goroutine 帮忙做一部分标记工作，这叫 **GC Assist**。

![两次 STW 之间，G1 可能要协助标记，G2 仍可继续执行业务代码](./images/gc-assist.svg)

图里的 G1 和 G2 都经历了两次 STW。可在两次停顿之间，G2 能继续执行业务代码，G1 却得先帮 GC 干一会儿活，才能接着下载回单。只看全局停顿时间，就会漏掉 G1 多花的这段时间。

### Go 1.26 默认启用的 Green Tea GC 有什么变化？

[Green Tea GC](https://go.dev/blog/greenteagc) 在 Go 1.25 中作为实验功能提供，从 [Go 1.26](https://go.dev/doc/go1.26#runtime) 开始默认启用。它仍然采用并发标记清扫，主要改进了标记时扫描小对象的方式。

假设同一个 span 上有几十个带指针的回单对象，GC 从不同的地方陆续找到了其中一些。如果按发现对象的顺序逐个处理，扫描完第一张回单，可能就跳到很远的地址去扫描另一个对象，过一会儿又跳回来。

Green Tea 可以先把这个 span 加到待处理队列里。等轮到它时，根据[两组位图](https://go.dev/src/runtime/mgcmark_greenteagc.go)判断哪些对象已经发现、哪些已经扫描过。咱们从这个 span 里挑出 6 个回单对象，看看这次要扫描哪几个。

![同一个 span 中，A 和 F 已扫描，C 尚未发现，B、D、E 已发现但尚未扫描](./images/green-tea-bitmap.svg)

拿 B 和 C 对比一下。两者的“已扫描”都是 0，但 B 的“已发现”是 1，C 的是 0。这次要扫描的就是 B、D、E 这 3 个**已发现、还没扫描**的对象。把它们放在一起处理，相邻对象的数据更有可能还在 CPU 缓存里。

如果回单服务占内存最多的是几块很大的 `[]byte`，升级后能省掉扫描这些文件的时间吗？前面讲三色标记时提到过，文件内容里根本没有需要追踪的指针。评估这项优化时，还得看原来有多少时间花在扫描带指针的小对象上。

## 内存占用与 GC 调优

### 切片长度已经是 0，为什么执行了 GC 还占着几十 MiB 内存？

假设有个全局切片 `files`，用来暂存一批回单的内容。4 张回单各占 8 MiB。发送完毕后，程序用 `files = files[:0]` 清空切片，准备接收下一批。

下面的代码还特意加了一句 `clear(files)`。第一次执行 GC 后，这 32 MiB 能回收吗？

```go
package main

import (
    "fmt"
    "runtime"
)

var files [][]byte

func heapMiB() uint64 {
    runtime.GC()
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    return m.HeapAlloc >> 20
}

func main() {
    for range 4 {
        files = append(files, make([]byte, 8<<20))
    }
    files = files[:0]
    clear(files)
    before := heapMiB()
    clear(files[:cap(files)])
    after := heapMiB()
    fmt.Println(len(files), before, after)
}
```

在这次实验中，结果是 `0 32 0`。后两个数是两次 GC 后的 `HeapAlloc`，单位为 MiB，舍去了小数。最后的 0 表示不足 1 MiB，具体数值会随运行环境变化。

[切片](./go-basic-questions.md)缩短后，底层数组还在。这个数组里存了 4 个 `[]byte`，每个都指向一块 8 MiB 的数据。第一次 `clear(files)` 只清理当前长度范围内的元素，而此时长度已经是 0 了。GC 仍能顺着底层数组里的指针找到这 4 块数据。

![切片长度归零后 clear(files) 清理了 0 个元素，clear(files[:cap(files)]) 才清掉 4 个引用](./images/clear-slice-refs.svg)

第二次用 `files[:cap(files)]` 把范围扩展到整个容量，再执行 `clear`，底层数组里的 4 个元素就都变成了 `nil`。没有其他引用，GC 就能回收这 32 MiB 数据了。

实际写代码时，如果这批回单都处理完了，且这块切片由当前代码独占，可以**先执行 `clear(files)`，再执行 `files = files[:0]`**。如果连外层数组也不用了，直接给 `files` 赋 `nil` 就行。这里手动调用 `runtime.GC()` 只是为了方便观察两次实验的结果。

### 怎么看 Go 的 GC 日志？一次 GC 期间，业务停了多久？

把上面的回单程序保存为 `heap.go`，执行 `go build -o heap heap.go`，再运行 `GODEBUG=gctrace=1 ./heap`。每轮 GC 都会往标准错误输出一行日志。找一下末尾带 `(forced)` 的两行，它们对应程序里两次主动调用的 `runtime.GC()`。

下面是一次运行时截取的[几个关键字段](https://github.com/golang/go/blob/go1.26.4/src/runtime/extern.go#L114-L135)，具体耗时每次都会有差别。

| 操作                   | 各阶段耗时（ms clock） | 堆大小变化（MB） |
| ---------------------- | ---------------------- | ---------------- |
| 切片长度归零后清理     | `0.023+0.062+0.002`    | `32->32->32`     |
| 恢复到容量范围后再清理 | `0.016+0.046+0.002`    | `32->32->0`      |

**第二行的 3 个时间加起来是 0.064 毫秒，业务就停了这么久吗？**

![首尾两次 STW 合计约 0.018 毫秒，中间 0.046 毫秒的并发标记期间业务可以运行](./images/gctrace-pauses.svg)

算全局停顿时间，只加 `ms clock` 前面的第一个数和最后一个数。清扫收尾用了 0.016 毫秒，标记收尾用了 0.002 毫秒，两次 STW 合计约 **0.018 毫秒**。中间的 0.046 毫秒是并发标记和扫描的时间，这期间业务 goroutine 也可以运行。

再看 `32->32->0`。前两个数分别是 GC 开始和标记结束时的堆大小，最后一个是标记出来的存活堆大小。这里最值得对比的是两行的**最后一个数**。第一次还有约 32 MiB 数据活着，第二次已经不足 1 MiB 了。日志里写的是 MB，[运行时按 MiB 取整](https://github.com/golang/go/blob/go1.26.4/src/runtime/mgc.go#L1608-L1613)，看到 0 也不能推断进程已经把这些内存全部还给了操作系统。

线上长期观察可以用 [`runtime/metrics`](https://pkg.go.dev/runtime/metrics)。比如看 `/gc/heap/live:bytes` 在多轮 GC 后是否还在增长，再看 `/gc/heap/allocs:bytes` 每秒增加多少。要继续定位是哪些对象占用了内存，可以看后端篇的 [pprof 排查示例](./go-backend-questions.md#go-服务内存一直涨-怎么看是分配太多还是对象没释放)。

### GOGC 设为 100，堆内存翻倍时才开始 GC 吗？

`GOGC` 默认是 100。它影响的是下一轮 GC 的**目标堆大小**。为了赶在接近目标时完成标记，运行时通常会提前开始工作。

不考虑内存上限等约束，可以用 [Go 官方 GC 指南](https://go.dev/doc/gc-guide#GOGC)里的公式估算。

```text
目标堆大小 ≈ 存活堆大小 + (存活堆大小 + GC 根的扫描量) × GOGC / 100
```

从 Go 1.18 开始，计算目标堆大小时也会考虑 GC 根的扫描量。假设上一轮 GC 后有 64 MiB 存活对象，栈和全局变量等根的扫描量为 2 MiB。`GOGC=100` 时，目标就是 `64 + (64 + 2) × 100 / 100 = 130 MiB`。

可以自己跑一下这个实验，看看 [`runtime.MemStats`](https://pkg.go.dev/runtime#MemStats) 里的 `HeapAlloc` 和 `NextGC` 分别是多少。把代码保存为 `goal.go`。

```go
package main

import (
    "fmt"
    "runtime"
)

func main() {
    data := make([]byte, 64<<20)
    runtime.GC()
    var m runtime.MemStats
    runtime.ReadMemStats(&m)
    fmt.Println(m.HeapAlloc>>20, m.NextGC>>20)
    runtime.KeepAlive(data)
}
```

最后一行 `runtime.KeepAlive(data)` 让这块数据至少存活到读取统计信息之后。运行 `go build -o goal goal.go` 编译程序，分别设置 3 个不同的 `GOGC` 值。下面是一次运行的结果。

| 命令              | 已分配的堆内存（MiB） | 目标堆大小（MiB） |
| ----------------- | --------------------: | ----------------: |
| `GOGC=50 ./goal`  |                    64 |                96 |
| `GOGC=100 ./goal` |                    64 |               128 |
| `GOGC=200 ./goal` |                    64 |               193 |

刚才算出的 130 MiB 用了假设的根扫描量。程序只指定了字节数组的大小，根扫描量和其他对象的大小取决于实际运行情况。

在存活数据量和分配速度相近时，调大 `GOGC` 通常能降低 GC 频率，少花一些 CPU 时间，代价是占用更多内存。调小 `GOGC` 则会让 GC 更频繁。要是前面 4 张回单的引用一直没清掉，调得再小也回收不了它们。

**堆还没涨到触发点，也会发生 GC 吗？** 会。前面调用 `runtime.GC()` 就能主动发起一轮。Go 1.26.4 还有[按时间触发的机制](https://github.com/golang/go/blob/go1.26.4/src/runtime/mgc.go#L706-L723)。在默认配置下，如果程序已经完成过 GC，距离上次 GC 又过了[约 2 分钟](https://github.com/golang/go/blob/go1.26.4/src/runtime/proc.go#L6471-L6476)，`sysmon` 也可能发起一轮。`GOGC=off` 会关闭这个时间触发机制。

### 设置了 GOMEMLIMIT，为什么容器还可能 OOM？

给上面的程序再加一个环境变量，执行 `GOGC=200 GOMEMLIMIT=100MiB ./goal`。重复跑了几次，输出有 `64 92`，也有 `64 91`。目标堆大小从 193 MiB 降了下来，怎么连 100 MiB 都不到？

Go 1.19 引入的 [`GOMEMLIMIT`](https://pkg.go.dev/runtime/debug#SetMemoryLimit) 给 Go 运行时管理的内存设了一个**软上限**。除了堆对象，还要给 goroutine 栈、运行时元数据等留空间。用 `runtime.MemStats` 表示，它约束的是 `Sys - HeapReleased`。

有两种情况很容易碰到容器的硬上限。

- 程序通过 cgo 调用的 C 库自己分配了内存。这部分内存不受 `GOMEMLIMIT` 控制，却可能计入容器的内存用量。
- 程序还在使用的数据已经接近甚至超过软上限。为了避免把过多 CPU 时间耗在反复 GC 上，运行时允许内存用量超过这个值。即使设置了 `GOGC=off`，运行时也仍然会为了满足内存限制而尝试回收。

**容器的内存上限是 1 GiB，能直接把 `GOMEMLIMIT` 也设成 1 GiB 吗？** 这样就没给 Go 运行时管不到的内存留余量。比如压测发现 C 库高峰时会占用 150 MiB，光扣掉这部分就只剩 874 MiB，还得考虑其他开销和流量突增时的用量。

回到开头的 100 张回单。假设每张回单占 8 MiB，最多同时下载 4 张，存放文件内容只需要 `4 × 8 MiB = 32 MiB` 吗？

![最多同时下载 4 张回单，把 100 张全留在 files 里仍需 800 MiB，分块转发则可逐块释放引用](https://oss.javaguide.cn/github/javaguide/go/download-retention.webp)

这得看一张回单下载完之后，谁还拿着它。要是每次下载完都把文件留在 `files` 里，等攒齐了再发给用户，光文件内容就要占 `100 × 8 MiB = 800 MiB`。

如果业务允许边下载边转发，可以把数据分块写给接收方，写完一块就释放对它的引用。要是必须攒齐才能交付，也可以先写入临时文件。
