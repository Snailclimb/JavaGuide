---
title: Go 并发编程常见面试题总结
description: 通过代码讲解 goroutine、channel、select、Context、WaitGroup、互斥锁和原子操作等 Go 并发面试题，分析 goroutine 泄漏、请求取消、并发控制和协程池的常见问题。
category: Go
tag:
  - Go 并发编程
  - Go 面试
head:
  - - meta
    - name: keywords
      content: Go并发面试题,goroutine泄漏,channel底层原理,select,context,WaitGroup,Mutex,RWMutex,sync.Map,Go协程池
---

你好，我是小 G。假设你让 AI 帮你写一段 Go 代码，同时向两个只读副本查询商品价格，调用方先收到哪份结果就用哪份。

AI 给出的方案挺简单。创建一个无缓冲的 channel，启动两个 goroutine，各查一次价格，把结果发到同一个 channel。调用方收到第一份结果就返回。

两个副本查到的都是 99 元，接口也确实返回了 99 元。**那另一个 goroutine 呢？它查完价格之后，还能正常退出吗？**

这篇文章整理了 **27 道 Go 并发编程面试题**。讲到 goroutine 泄漏时，咱们再回来改这段代码，顺便写个测试，看看只检查价格漏掉了什么。

文中的代码用 Go 1.26.4 验证过，省略了包名和导入语句。

## goroutine 与 WaitGroup

### goroutine 和操作系统线程有什么区别？

在一个函数调用前加上 `go` 关键字，比如 `go sendEmail()`，就会启动一个新的 goroutine 执行这个函数。调用方可以继续往下执行。

操作系统负责调度线程，Go 运行时负责把 goroutine 调度到线程上执行。多个 goroutine 可以复用同一个线程。比如一个 goroutine 在等 channel 里的数据，运行时就可以让这个线程去执行其他就绪的 goroutine。

goroutine 的初始栈很小，运行时可以根据需要调整栈的大小。这也是同一个 Go 程序里能启动大量 [goroutine](https://go.dev/doc/faq#goroutines) 的原因之一。关于运行时具体怎么调度 goroutine，可以看[Go 运行时常见面试题总结](./go-runtime-questions.md)。

**启动了两个 goroutine，它们就一定能并行执行吗？** 如果只有一个逻辑 CPU 可用，两个计算任务可以交替推进，这叫并发。要让两个任务在同一时刻分别执行 Go 代码，还得有足够的 CPU 执行资源和运行时允许的并行度。

### main 函数返回时，会等其他 goroutine 执行完吗？

不会。`main` 函数一返回，程序就退出了。即使在 `main` 的最后写了 `go sendEmail()`，也不能保证邮件已经发出去，甚至不能保证 `sendEmail` 已经开始执行。

想等一组任务全部完成，可以用 `sync.WaitGroup`。

```go
var wg sync.WaitGroup
var price, stock int

wg.Go(func() { price = 99 })
wg.Go(func() { stock = 20 })

wg.Wait()
fmt.Println(price, stock) // 99 20
```

[Go 1.25 新增的 `WaitGroup.Go`](https://pkg.go.dev/sync#WaitGroup.Go) 会登记一个任务，启动新的 goroutine 执行传入的函数，函数返回后这个任务就完成了。等 `Wait()` 返回，就可以读到两个任务分别写入的价格和库存了。

直接写 `wg.Go(f)` 就行了，前面不用再加 `go`。另外，标准库要求传给 `Go` 的函数不能发生未处理的 panic，`Wait()` 也不会帮你把 panic 转成错误返回。

### 为什么通常要在启动 goroutine 之前调用 Add？

在 Go 1.25 之前，大家更常见到下面这种写法。

```go
var wg sync.WaitGroup
var price int

wg.Add(1)
go func() {
    defer wg.Done()
    price = 99
}()

wg.Wait()
fmt.Println(price) // 99
```

`Add(1)` 把待完成的任务数加 1，`Done()` 把它减 1，`Wait()` 等计数归零。

**把 `wg.Add(1)` 挪到匿名函数的第一行会怎么样？** 假设新的 goroutine 还没来得及执行，`main` 就调用了 `Wait()`。两种写法里，`Wait()` 看到的计数分别是多少？

![把 Add 放进新任务时，Wait 可能看到计数为 0 直接返回。先 Add 再启动任务，Wait 就会等到 Done](./images/waitgroup-add.svg)

`Add(1)` 放在匿名函数里面，计数还是 0，`Wait()` 直接返回。这时 `main` 读 `price` 和新任务写 `price` 就可能发生数据竞争。按上面代码的写法，计数已经是 1，`main` 得等新任务调用了 `Done()` 才会读到 99。

准确地说，当前计数为 0 时，增加任务的操作要发生在 `Wait()` 之前。计数还大于 0 时，已经在执行的任务可以继续添加子任务。复用同一个 [WaitGroup](https://pkg.go.dev/sync#WaitGroup.Add) 等下一批任务时，要等上一批的所有 `Wait()` 都返回。

**如果有两个 goroutine 都在等同一个 `WaitGroup`，最后一次 `Done()` 会唤醒谁？** 两个都会被唤醒。看一下 [`WaitGroup` 的实现](https://github.com/golang/go/blob/go1.26.4/src/sync/waitgroup.go#L104-L214)，它分别记录了还有多少任务没完成、多少人在等。调用 `Wait()` 时，如果任务数还没归零，调用方就登记自己，通过信号量等待。最后一个任务把计数减到 0 时，会按登记的人数逐个唤醒等待者。

### 用 WaitGroup 等所有任务完成，并发 append 就安全了吗？

假设有 3 个 goroutine 分别计算 3 件商品打九折后的价格。每个 goroutine 算完都执行一次 `prices = append(prices, price)`，最后调用 `wg.Wait()`，能保证 3 个价格都在吗？

不能。**`WaitGroup` 能让调用方等到所有任务完成，几个任务之间仍然可以同时执行。** 多个 goroutine 同时读写同一个切片变量会有数据竞争。哪怕用 `make([]int, 0, 3)` 预留了 3 个位置，3 个任务也可能都读到长度为 0，往底层数组的第一个位置写数据。

![并发 append 可能争写下标 0。预先把长度设为 3，各写一个下标，依次得到 90、180、270](./images/waitgroup-append.svg)

如果事先就知道有多少件商品，可以把切片的**长度**也设为商品数，让每个任务直接按下标写入。

```go
original := []int{100, 200, 300}
prices := make([]int, len(original))

var wg sync.WaitGroup
for i, price := range original {
    wg.Go(func() {
        prices[i] = price * 9 / 10
    })
}
wg.Wait()
fmt.Println(prices) // [90 180 270]
```

这段代码里没有人修改切片的长度和容量。哪怕最后一件商品最先算完，270 也会写进 `prices[2]`，输出顺序和输入顺序一致。

注意例子使用的是 Go 1.22 起的循环变量语义，`:=` 声明的 `i` 和 `price` 每轮都有自己的一份。关于切片共享底层数组和循环变量的例子，可以看[Go 基础常见面试题总结](./go-basic-questions.md)。

## channel

### 有缓冲和无缓冲的 channel 有什么区别？

`make(chan int)` 创建的是无缓冲 channel，发送方和接收方需要配对，通信才能完成。`make(chan int, 2)` 创建的是有缓冲 channel，最多能暂存两个还没被接收的值。

```go
ch := make(chan int, 2)
ch <- 10
ch <- 20
fmt.Println(len(ch), cap(ch)) // 2 2
fmt.Println(<-ch, <-ch)       // 10 20
```

如果在打印之前再写一句 `ch <- 30`，会发生什么？

前两次发送把缓冲区填满了。第三次发送要等有人取走数据才能继续。如果整个程序只有这一个 goroutine，它连下面两次接收都执行不到，就死锁了。

**无缓冲 channel 发送成功，能说明对方已经处理完任务了吗？** 只能说明对方已经接收了这个值。比如对方拿到了邮件任务，接下来还要连接邮件服务器、发送邮件。如果要知道邮件发送结果，还得让对方把处理结果传回来。

### channel 底层是怎么实现的？每次发送都要先写入缓冲区吗？

以 Go 1.26 为例，运行时用 [`hchan`](https://go.dev/src/runtime/chan.go) 表示 channel。看发送过程主要关注下面几个字段。

| 字段                        | 作用                                 |
| --------------------------- | ------------------------------------ |
| `buf`、`dataqsiz`、`qcount` | 环形缓冲区的地址、容量和当前元素个数 |
| `sendx`、`recvx`            | 下一次写入和读取缓冲区的位置         |
| `sendq`、`recvq`            | 等待发送和等待接收的队列             |
| `lock`                      | 保护 channel 内部的共享状态          |

还是用上面容量为 2 的 `ch`，假设它还没关闭。G1 执行 `ch <- 10` 时，运行时会先看 `recvq` 里有没有人在等。如果 G2 已经在等了，就直接把 10 交给 G2，省去了先写入缓冲区再取出来的步骤。

没有接收方在等，才要看缓冲区有没有空位。有空位就把 10 写进去，更新 `sendx` 和 `qcount`。缓冲区满了，G1 就得去 `sendq` 里排队。

![G1 发送 10 时，有接收方就直接交给它，否则写入空闲的缓冲槽。两个槽位都满时 G1 阻塞](https://oss.javaguide.cn/github/javaguide/go/channel-send.webp)

图中最后一种情况，缓冲区里已经有了 1 和 2。G1 排队前后，`len(ch)` 都是 2。它只统计缓冲区里的元素，没法告诉你有没有 goroutine 在等着发送。无缓冲 channel 的长度更是始终为 0。

**反过来，缓冲区里已经有 10 和 20，还有一个 goroutine 卡在 `ch <- 30`，这时执行 `<-ch` 会拿到谁？**

先拿到 10。按照上面容量为 2 的例子，[运行时](https://github.com/golang/go/blob/go1.26.4/src/runtime/chan.go#L707-L745)会把队头的 10 交给接收方，再把等待发送的 30 放进刚腾出来的槽位，唤醒发送方。环形缓冲区的队头已经移到了 20，所以接下来依次收到 20、30。

### 向 nil channel 和已关闭的 channel 发送、接收数据会怎样？

`var ch chan int` 只是声明了一个变量，它的零值是 nil。用 `make(chan int)` 创建一个无缓冲 channel，和它有什么区别？

| channel 的状态   | 发送                         | 接收                                           | 调用 `close` |
| ---------------- | ---------------------------- | ---------------------------------------------- | ------------ |
| nil              | 一直阻塞                     | 一直阻塞                                       | panic        |
| 已创建，尚未关闭 | 满足发送条件时发送，否则阻塞 | 有数据可接收时接收，否则阻塞                   | 关闭成功     |
| 已关闭           | panic                        | 先取完缓冲区里的值，之后立即返回元素类型的零值 | panic        |

假如收到的是 0，怎么区分发送方发了个 0，还是 channel 已经关闭了？

```go
ch := make(chan int, 1)
ch <- 0
close(ch)

v, ok := <-ch
fmt.Println(v, ok) // 0 true
v, ok = <-ch
fmt.Println(v, ok) // 0 false
```

第一次接收时，channel 明明已经关闭，为什么 `ok` 还是 `true`？因为这次拿到了之前发进去的 0。**只有 channel 已关闭、里面的值也都取完了，接收操作才会返回 `ok == false`。**

### channel 一定要关闭吗？多个发送方由谁来关闭？

`close(ch)` 用来通知接收方，后面不会再有新数据了。接收方用 `for v := range ch` 持续读取时，channel 关闭且数据读完，循环才会自然结束。

如果双方约定只发一个值，接收方读完一次就返回，也没有其他人在等待，就不用特意关闭这个 channel。

多个 goroutine 往同一个 channel 里发送数据时，如果第一个发送完的就把它关了，其他人再发送就会 panic。可以让一个专门的 goroutine 等所有发送方都结束，再统一关闭。

```go
results := make(chan int)
var senders sync.WaitGroup

for _, n := range []int{1, 2, 3} {
    senders.Go(func() {
        results <- n * n
    })
}

go func() {
    senders.Wait()
    close(results)
}()

sum := 0
for v := range results {
    sum += v
}
fmt.Println(sum) // 14
```

**能不能把 `senders.Wait()` 和 `close(results)` 直接写在接收循环前面，省掉一个 goroutine？**

这里不行。`results` 没有缓冲区，发送方在等 `main` 取走结果，`main` 却停在 `Wait()` 等发送方结束，谁也走不下去了。

![main 先等发送方结束会死锁。另开 goroutine 等待并关闭 results，main 就能边接收边累加](./images/channel-close-order.svg)

上面代码里的 `main` 可以直接开始接收。1、4、9 谁先到都行，**`close(results)` 一定要等三个发送方都发完**。用 `sync.Once` 包住 `close(results)` 只能保证最多关闭一次，保证不了这个先后顺序。

### 用 channel 传递切片，接收方拿到的是一份独立的数据吗？

发送时会复制切片的值，底层数组仍然是共享的。下面的代码只用了一个 goroutine，发送之后、接收之前改了一个字节。

```go
ch := make(chan []byte, 1)
buf := []byte("abc")
ch <- buf
buf[0] = 'x'
fmt.Println(string(<-ch)) // xbc
```

为什么收到的是 `xbc`？缓冲槽里的切片和 `buf` 指向同一个数组。把发送那一行换成 `ch <- bytes.Clone(buf)`，后面的 `buf[0] = 'x'` 就改不到副本里的数据了。

![先发送再修改 buf，直接发送 buf 时读出 xbc，发送 bytes.Clone(buf) 时读出 abc](./images/channel-slice.svg)

如果换成两个 goroutine，发送方刚发完就复用 `buf`，接收方同时还在读取这段数据，就可能发生数据竞争。

[Go 内存模型](https://go.dev/ref/mem#chan)保证发送前的写入，对完成这次接收后的代码可见。发送完成后的修改和接收方接下来的读取，还需要另外协调。换成无缓冲 channel 也一样。

处理网络数据时，如果每读完一段都复制一份，开销可能比较大。也可以约定发送方交出缓冲区后就不再使用它，等接收方处理完再通过 channel 归还。

这也是 Go 里常说的[通过通信共享内存](https://go.dev/doc/effective_go#sharing)的一个例子。Go 的并发设计借鉴了 **CSP（Communicating Sequential Processes）** 的思想。这里两个 goroutine 通过 channel 协调谁可以使用这块缓冲区。至于交出去以后能不能继续改，编译器不会替你检查。

## select 与多个 channel

### select 有多个 case 同时就绪，先执行哪一个？

Go 的 [`select`](https://go.dev/ref/spec#Select_statements) 会从当前可以执行的通信操作中，按均匀的伪随机方式选一个。把某个 `case` 写在第一行，并不能让它优先执行。

比如，一个 channel 里已经有结果，同时请求也被取消了。

```go
ctx, cancel := context.WithCancel(context.Background())
result := make(chan int, 1)
result <- 99
cancel()

select {
case <-ctx.Done():
    fmt.Println("请求取消")
case price := <-result:
    fmt.Println(price)
}
```

这里可能打印“请求取消”，也可能打印 99。如果接下来要根据价格发起另一次查询，可以在拿到价格后再检查一次 `ctx.Err()`。当然，取消也可能发生在这次检查之后，所以后续查询还要继续使用这个 `ctx`。

如果没有任何通信能执行，有 `default` 就走 `default`，没有就阻塞等待。把一个空的 `default` 放到 `for` 循环里的 `select` 中，空闲时也会不停地循环，白白消耗 CPU。

### select 同时等多个 channel，会一直轮询吗？

把上面的例子改一下。价格还没查到，请求也没取消，`select` 里只有 `<-result` 和 `<-ctx.Done()` 两个分支。要是查询得花 200 毫秒，这段时间里，goroutine 会一直检查这两个 channel 吗？

不会。看一下 Go 1.26.4 处理多路 `select` 的 [`selectgo`](https://github.com/golang/go/blob/go1.26.4/src/runtime/select.go#L167-L401)，可以把这次等待分成三步。

1. **检查就绪状态。** 运行时按统一的顺序给涉及的 channel 加锁，再按打乱的顺序检查各个分支。加锁顺序用来避免死锁，跟哪个分支优先执行是两回事。
2. **登记等待。** 两个分支都没就绪，又没有 `default`，就在两个 channel 的接收等待队列里各登记一次，挂起当前 goroutine 并释放锁。图中的记录 A 和记录 B 都指向同一个 goroutine，也就是 G1。
3. **唤醒并清理。** 假设价格 99 先送到了，发送方通过记录 A 唤醒 G1。G1 恢复执行后，还要从 `ctx.Done()` 对应的等待队列里移除记录 B。

![两条等待记录都指向 G1。价格先送达，G1 通过记录 A 被唤醒，恢复后移除记录 B](./images/select-wakeup.svg)

**如果结果送达和请求取消几乎同时发生呢？** 两边找到的等待记录虽然不同，但[只有一边能成功唤醒这次等待](https://github.com/golang/go/blob/go1.26.4/src/runtime/chan.go#L902-L918)，一次 `select` 仍然只会执行一个分支。

### select 走了 default，为什么还会调用发送语句里的函数？

看看这段代码会打印几行。

```go
ch := make(chan int)
price := func() int {
    fmt.Println("查询价格")
    return 99
}

select {
case ch <- price():
    fmt.Println("发送成功")
default:
    fmt.Println("没人接收")
}
```

输出如下。

```text
查询价格
没人接收
```

进入 `select` 时，各个 `case` 里用到的 channel 表达式和要发送的值都会按源码顺序求值。这里先执行了 `price()`，随后发现无缓冲 channel 没有接收方，才走了 `default`。至于分支里的 `fmt.Println("发送成功")`，只有真正发出数据才会执行。

如果把 `price()` 换成一次慢查询，哪怕另一个 `case` 正在等超时信号，也要等这次查询返回才能做选择。需要限制查询耗时时，记得把超时条件传给查询本身。

### 为什么 channel 关闭后，for select 循环的 CPU 占用反而高了？

假设用 `select` 同时从 `a` 和 `b` 接收整数。`a` 已经关闭，里面的数据也取完了，`b` 迟迟没有数据。这时从 `a` 接收，每次都能立即拿到 `0, false`。哪怕发现 `!ok` 就执行 `continue`，只要 `b` 还没就绪，下一轮还是会选中 `a`。

前面提到过，从 nil channel 接收会一直阻塞。利用这个特点，**读完一路就把这一路的局部变量设为 nil**，后续 `select` 就会跳过它。

![a 已关闭且读空，b 尚未就绪。继续接收 a 会让循环空转，设置 a = nil 后 select 只等 b](./images/select-closed-channel.svg)

```go
func total(a, b <-chan int) int {
    sum := 0
    for a != nil || b != nil {
        select {
        case v, ok := <-a:
            if !ok {
                a = nil
                continue
            }
            sum += v
        case v, ok := <-b:
            if !ok {
                b = nil
                continue
            }
            sum += v
        }
    }
    return sum
}
```

参数里的 `<-chan int` 表示只允许接收。这里约定每个非 nil 的 channel 最终都会被发送方关闭。两路都读完后要退出循环，否则只剩两个 nil channel，又会一直等下去。

### 如何让两个 goroutine 交替打印 1 到 6？

一个 goroutine 打印奇数，另一个打印偶数。让它们各等一个信号，每次打印完就通知对方。

```go
odd := make(chan struct{})
even := make(chan struct{})
var wg sync.WaitGroup

wg.Go(func() {
    for i := 1; i <= 5; i += 2 {
        <-odd
        fmt.Print(i)
        even <- struct{}{}
    }
})
wg.Go(func() {
    for i := 2; i <= 6; i += 2 {
        <-even
        fmt.Print(i)
        if i < 6 {
            odd <- struct{}{}
        }
    }
})

odd <- struct{}{}
wg.Wait() // 输出 123456
```

第一个信号由 `main` 发给 `odd`。如果打印完偶数就往 `odd` 里发信号，省掉 `i < 6` 这个判断，数字倒是能打印完，`wg.Wait()` 还能返回吗？

![打印 5 后，奇数任务向 even 发出最后一个信号。打印 6 后再向 odd 发送就没人接收了](./images/channel-alternation.svg)

不能。打印完 5，负责奇数的 goroutine 向 `even` 发出信号就结束了。打印完 6 再往 `odd` 里发信号，谁来接收呢？

## Context 与 goroutine 泄漏

### Context 有什么用？调用 cancel 就能停止 goroutine 吗？

一个请求进来，后端可能要查数据库、调用其他服务，还要启动几个 goroutine 并行处理。调用方已经取消了请求，怎么通知这些任务可以停下来了？

Go 的 [`context.Context`](https://pkg.go.dev/context#Context) 可以沿着调用链传递取消信号、截止时间和请求相关的数据。平时看到的 `ctx context.Context` 通常就是函数的第一个参数。

| 方法         | 作用                                                                            |
| ------------ | ------------------------------------------------------------------------------- |
| `Done()`     | 返回一个只读 channel，取消时会关闭。永远不会取消的 Context 可以返回 nil         |
| `Err()`      | 还没取消时返回 nil，取消后返回 `context.Canceled` 或 `context.DeadlineExceeded` |
| `Deadline()` | 返回截止时间，以及是否设置了截止时间                                            |
| `Value(key)` | 获取和当前请求相关的值                                                          |

```go
ctx, cancel := context.WithCancel(context.Background())
exited := make(chan struct{})

go func() {
    defer close(exited)
    <-ctx.Done()
    fmt.Println(ctx.Err()) // context canceled
}()

cancel()
<-exited
```

这段代码里，`cancel()` 发出取消通知，`<-exited` 等待 goroutine 收尾。把最后一行删掉，`main` 有可能在打印之前就返回了。

**`cancel()` 不会强制终止 goroutine，也不会等待它退出。** 如果 goroutine 正在执行耗时计算，就需要在合适的位置检查 `ctx.Err()`。如果卡在一次网络请求里，就要让网络调用也能感知取消。

### 取消一个子 Context，会影响父 Context 和其他子 Context 吗？

商品详情页要查价格和推荐商品。价格必须查到，推荐商品如果迟迟查不到，就放弃这次查询。能不能只取消推荐商品这一路？

可以。给两次查询分别派生一个子 Context，取消信号会从父 Context 向下传递。咱们试一下。

```go
parent, stop := context.WithCancel(context.Background())
defer stop()

price, stopPrice := context.WithCancel(parent)
defer stopPrice()
recommend, stopRecommend := context.WithCancel(parent)
defer stopRecommend()

stopRecommend()
fmt.Println(parent.Err(), price.Err(), recommend.Err())

stop()
fmt.Println(parent.Err(), price.Err(), recommend.Err())
```

输出如下。

```text
<nil> <nil> context canceled
context canceled context canceled context canceled
```

看每行的第二个值，也就是 `price.Err()`。调用 `stopRecommend()` 后它还是 nil，直到调用 `stop()` 取消父请求，价格查询才跟着取消。

![stopRecommend() 只取消推荐查询，stop() 取消父请求后，价格查询也被取消](./images/context-cancel.svg)

代码里已经调用过的取消函数，返回时再通过 `defer` 执行一次也是安全的。

**如果父 Context 只剩 500 ms，给子 Context 设置 1 秒超时，子任务能再等 1 秒吗？**

不能。`context.WithTimeout` 指定能等多久，[`context.WithDeadline`](https://pkg.go.dev/context#WithDeadline) 直接指定等到什么时间。两种写法都受父 Context 截止时间的限制。任务提前结束时，记得调用返回的取消函数释放资源。

在 HTTP 服务中，通常从 [`r.Context()`](https://pkg.go.dev/net/http#Request.Context) 拿到请求的 Context。调接口时把它交给 `http.NewRequestWithContext`，查数据库时交给 `db.QueryContext`，这样请求取消时，正在等待的调用也有机会提前结束。中途换成 `context.Background()`，这条取消链就断了。具体可以看后端篇的[接口只允许耗时 800 ms，调用三个下游，超时时间怎么设置？](./go-backend-questions.md#接口只允许耗时-800-ms-调用三个下游-超时时间怎么设置)

### Context 可以传递哪些值？多个 goroutine 能共用吗？

可以把同一个 Context 传给多个 goroutine。比如希望同一个请求的几处日志都带上请求 ID，可以用 [`context.WithValue`](https://pkg.go.dev/context#WithValue) 把 ID 放进去。

```go
type requestIDKey struct{}

ctx := context.WithValue(context.Background(), requestIDKey{}, "req-42")
id, ok := ctx.Value(requestIDKey{}).(string)
fmt.Println(id, ok) // req-42 true
```

传给 `context.WithValue` 的 key 不能是 nil，类型还必须可比较。这里定义了一个包内使用的类型，避免不同包都用 `"id"` 这样的字符串作为 key，相互覆盖。商品 ID、购买数量这类业务必填参数，直接写在函数签名里更清楚。

**又调用了一次 `child := context.WithValue(ctx, requestIDKey{}, "req-43")`，原来那个请求 ID 会被改掉吗？**

从 `child` 里读，得到的是 `req-43`。从 `ctx` 里读，还是 `req-42`。标准库的 [`WithValue`](https://github.com/golang/go/blob/go1.26.4/src/context/context.go#L727-L806) 每次都会新建一层，保留对父 Context 的引用。查找时从当前层往上走，遇到第一个匹配的 key 就返回。子 Context 里存了同名的 key，父 Context 里的值仍然保留着。

Context 自身可以被并发使用。如果往里面放了普通 `map`，同时读写这份 `map` 还是得做同步。

### 什么是 goroutine 泄漏？只取第一个查询结果，另一个 goroutine 怎么办？

回到开头那道题。假设查询副本 B 的 goroutine 先查到了价格，但还没来得及发送，调用方就收到了副本 A 的 99 元并返回了。这时 B 这边再发结果，谁来接收呢？

两个 goroutine 各尝试发送一次，调用方只接收一次。由于 channel 没有缓冲，等两次查询都返回了，总有一个 goroutine 会卡在发送结果的那一行。

**一个 goroutine 已经没有继续工作的必要，却一直无法退出，这就是一种 goroutine 泄漏。** 如果每次请求都留下一个，服务运行得越久，等待发送的 goroutine 就越多。它们还可能一直引用着本来可以被回收的数据。

最简单的改法是给结果 channel 加缓冲。这里只有两次发送，且调用方保证会取走一个值，容量为 1 就能容纳剩下的那份结果。**如果调用方超时后可能一个都不取呢？** 这时容量为 1 就不够了。即便把容量加到 2，另一个副本也可能还在做一次已经用不上的查询。

咱们换个做法。收到第一份结果就通知另一个查询停止。如果另一个已经查完，正在等着发结果，也要给它一个退出的机会。

```go
func first(parent context.Context,
    query func(context.Context, string) (int, error),
) (int, error) {
    type result struct {
        price int
        err   error
    }
    ctx, cancel := context.WithCancel(parent)
    defer cancel()

    out := make(chan result)
    for _, replica := range []string{"A", "B"} {
        go func() {
            price, err := query(ctx, replica)
            select {
            case out <- result{price, err}:
            case <-ctx.Done():
            }
        }()
    }

    select {
    case r := <-out:
        return r.price, r.err
    case <-ctx.Done():
        return 0, ctx.Err()
    }
}
```

还是假设调用方先收到了 A 的 99 元。`first` 返回前会执行 `cancel()`。B 那边即使已经查到了价格，正等着往 `out` 里发，也能走 `<-ctx.Done()` 这个分支退出。

![调用方只收 A 的结果。B 直接发送会一直阻塞，用 select 同时监听取消信号就可以退出](./images/first-result.svg)

**如果 B 还卡在 `query` 里面呢？** 它连发送结果的 `select` 都没执行到，这就得靠 `query` 本身支持取消了。类似的问题也会出现在流水线处理中，Go 官方的 [Pipelines and cancellation](https://go.dev/blog/pipelines) 里有更详细的例子。

题目还有个条件值得确认。上面的代码取**最先收到的结果**，其中也包括错误。如果要求取最先成功的结果，第一个副本报错时，还得等另一个副本成功、失败或者请求被取消。

### 怎么写测试，才能发现上面这个 goroutine 泄漏？

只检查 `price == 99`，有问题的写法也能通过。咱们把查询换成一个立即返回 99 的函数，用 Go 1.25 正式加入标准库的 [`testing/synctest`](https://pkg.go.dev/testing/synctest) 来测。

在 Go 1.26 的模块里新建 `first_test.go`。如果用空目录做实验，可以先执行 `go mod init example.com/first`。文件开头写上 `package first`，导入 `context`、`testing` 和 `testing/synctest`，把上面的 `first` 函数和下面的测试都放进去，执行 `go test -run TestFirst`。

```go
func TestFirst(t *testing.T) {
    synctest.Test(t, func(t *testing.T) {
        query := func(context.Context, string) (int, error) {
            return 99, nil
        }
        price, err := first(context.Background(), query)
        if err != nil || price != 99 {
            t.Fatalf("price = %d, err = %v", price, err)
        }
    })
}
```

把发送结果的整个 `select` 换成一句 `out <- result{price, err}`，再运行一次。价格检查依然能通过，但测试会报告死锁。`synctest.Test` 会等测试范围内启动的 goroutine 全部退出，第二个发送方一直在等一个已经不存在的接收方。

这个测试能复现例子里的 channel 阻塞。真正的数据库和网络请求能否及时响应取消，还要另外验证。

## 锁与并发安全

### Mutex 和 RWMutex 有什么区别？读多写少就一定用读写锁吗？

`sync.Mutex` 是互斥锁。同一时刻只有一个 goroutine 能持有这把锁，其他尝试加锁的 goroutine 要等它释放。

[`sync.RWMutex`](https://pkg.go.dev/sync#RWMutex) 把读和写分开了。多个读者可以同时持有读锁，写锁则是独占的。比如读取缓存时用 `RLock` 和 `RUnlock`，更新缓存时用 `Lock` 和 `Unlock`。

假设 A 已经拿到读锁，B 正在等写锁，C 这时候也调用了 `RLock()`。**A 一释放读锁，C 就能读了吗？**

![B 已经在等写锁，后来的 C 得等到 B 释放写锁才能拿到读锁](./images/rwmutex-writer.svg)

还得等 B 写完并释放锁。否则，只要新的读者源源不断地进来，B 就可能一直拿不到写锁。

如果把 C 换成已经持有读锁的 A，让 A 再调用一次 `RLock()` 呢？A 拿着读锁等 B，B 又在等 A 释放读锁，谁也走不下去了。这也是为什么不能指望递归加读锁一定能成功。读锁也不能直接升级成写锁。

**读多写少，只是选择读写锁时要考虑的一个因素。** 如果临界区只读一个整数，维护读锁状态的开销可能抵消并发读取的收益。可以用实际的读写比例和并发度做基准测试。

还有个细节很容易漏掉。`Mutex` 和 `RWMutex` 在首次使用后都不能复制。比如一个缓存结构体里有一把锁和一个 `map`，如果把方法写成值接收者，每次调用都会复制锁，底层的 `map` 却还是同一份。多个 goroutine 拿着各自的锁，怎么保护同一份数据呢？这种方法应该使用指针接收者。

### Mutex 解锁后，等得最久的 goroutine 一定先拿到锁吗？

假设 A 正在更新缓存，B 排在同一把 `sync.Mutex` 的等待队列最前面。A 刚解锁，C 也来更新缓存。**C 有没有可能抢在 B 前面？**

有。Go 1.26.4 的 [`Mutex` 实现](https://github.com/golang/go/blob/go1.26.4/src/internal/sync/mutex.go#L31-L55)有两种模式。

- **正常模式。** B 被唤醒后还得和 C 竞争。C 已经在 CPU 上运行，B 可能还没被调度到，C 就拿到了锁。如果 B 没抢到，需要重新排队，它会排到队首。为了减少挂起和唤醒的开销，满足条件时，抢锁的 goroutine 还可以短暂自旋，等锁释放。
- **饥饿模式。** 如果 B 醒来时已经等了超过 1 毫秒，再次抢锁时发现锁还被占着，就可能触发饥饿模式。此时解锁会直接把锁交给队首的等待者，新来的 goroutine 会去队尾排队。

![A 解锁后，正常模式下被唤醒的 B 仍可能被 C 抢先。饥饿模式下，锁直接交给队首的 B，C 排队等待](https://oss.javaguide.cn/github/javaguide/go/mutex-handoff.webp)

如果接手锁的 goroutine 是最后一个等待者，或者它的等待时间没超过这个阈值，锁就会[切回正常模式](https://github.com/golang/go/blob/go1.26.4/src/internal/sync/mutex.go#L149-L168)。这里的 **1 毫秒是运行时切换策略用的阈值**，业务代码不能据此推断一次 `Lock()` 最多只等 1 毫秒。

### count++ 为什么不是原子操作？用 atomic 就能解决吗？

假设两个 goroutine 同时给访问次数加 1。它们都读到了 10，各自加 1 后又都写回 11，结果少算了一次。

单独统计请求次数，可以使用 [`atomic.Int64`](https://pkg.go.dev/sync/atomic#Int64)。

```go
var count atomic.Int64
var wg sync.WaitGroup

for range 100 {
    wg.Go(func() {
        count.Add(1)
    })
}
wg.Wait()
fmt.Println(count.Load()) // 100
```

把 `count.Add(1)` 换成 `count.Store(count.Load() + 1)`，还一定输出 100 吗？

不一定。`Load` 和 `Store` 各自都是原子操作，但如果两个 goroutine 都在对方写回之前读到了 10，接下来就都会写回 11。

![两个任务各加 1，count++ 和分开执行的 Load、Store 都可能让 10 只变成 11，用 Add(1) 则得到 12](https://oss.javaguide.cn/github/javaguide/go/counter-atomicity.webp)

用 `Add(1)` 把读、加、写合成一次原子操作，就不会少算这一次了。至于下单时既要扣减可售库存，又要增加锁定库存，就要考虑如何同时保护这两个字段，比如在同一个临界区里更新。

### sync.Map 和普通 map 加锁怎么选？

对于大多数业务代码，普通 `map` 配合锁就够用了。比如更新缓存时还得同时维护一份淘汰顺序，用同一把锁保护两份数据会比较方便，而且 key 和 value 的类型都能在编译时检查。

[`sync.Map`](https://pkg.go.dev/sync#Map) 针对两种场景做了优化。

- 每个 key 只写一次，后面会读取很多次，比如只增不减的缓存。
- 多个 goroutine 分别读写不同的一组 key，彼此操作的 key 很少重叠。

面试官如果问到底层实现，要注意版本。过去大家常说的 `read` 和 `dirty` 两张表是旧实现。Go 1.24 更换了默认实现，Go 1.26 的 [`sync.Map` 源码](https://go.dev/src/sync/map.go) 中用的是哈希前缀树（`HashTrieMap`）。

举个例子，`Load` 会根据 key 的哈希值，一次取出其中的几位，决定往树的哪个分支找。用 [`LoadOrStore` 插入新 key](https://go.dev/src/internal/sync/hashtriemap.go) 时，先找到要插入的位置，再锁住管理这个位置的内部节点，重新检查能否插入。两个 key 即使不同，只要插入位置归同一个内部节点管理，就可能争用同一把锁。

**用 `sync.Map` 统计每个页面的访问次数，先 `Load`，加 1 再 `Store` 可以吗？** 和上道题一样，两次操作之间可能有其他人更新这个 key。可以把每个页面的计数器存进去，所有人都给同一个计数器做原子加法。

```go
var views sync.Map
var wg sync.WaitGroup
for range 100 {
    wg.Go(func() {
        v, _ := views.LoadOrStore("/go", new(atomic.Int64))
        v.(*atomic.Int64).Add(1)
    })
}
wg.Wait()

v, _ := views.Load("/go")
fmt.Println(v.(*atomic.Int64).Load()) // 100
```

这里约定统计期间不删除或替换计数器。`LoadOrStore` 在 key 不存在时存入给定的值，并返回实际存进去的值。即使好几个 goroutine 同时第一次访问 `"/go"`，也能拿到同一个计数器。

不过，每次调用前都会先求值 `new(atomic.Int64)`。如果换成一个代价很高的初始化函数，`LoadOrStore` 可不能保证这个函数只执行一次。

### sync.Once 初始化失败后，下次调用会重试吗？

不会。对于同一个 `sync.Once`，传给 `Do` 的函数只会执行一次。其他同时调用 `Do` 的 goroutine 也要等这次执行结束才能返回。

```go
var once sync.Once
var err error
for range 2 {
    once.Do(func() {
        fmt.Println("加载配置")
        err = errors.New("读取失败")
    })
    fmt.Println(err)
}
```

输出如下。

```text
加载配置
读取失败
读取失败
```

这里把 `err` 声明在循环外，两次都能读到第一次初始化的错误。如果每次进入循环都重新声明一个 `err`，第二次调用 `Do` 时传入的函数不会执行，新的 `err` 就会一直是 nil，调用方反而以为初始化成功了。

如果初始化函数 panic 了呢？即使外层捕获了 panic，[`Once.Do`](https://pkg.go.dev/sync#Once.Do) 也会认为这次调用已经结束。对于临时网络故障后还要重新拉取配置的场景，需要自己处理重试和初始化状态。

**能不能只用一次 CAS（比较并交换），把“配置已加载”从 false 改成 true，谁改成功谁去加载？**

假设 A 改成功了，刚开始读文件，B 看到标记已经是 true 就直接返回了。可这时 A 还没把文件内容读回来，B 拿到的配置可能还是零值。

[`Once.Do`](https://github.com/golang/go/blob/go1.26.4/src/sync/once.go#L51-L80) 先用原子操作检查完成标记。没完成就加锁，再检查一次。A 执行完初始化函数才设置完成标记，随后释放锁。这样 B 从 `Do` 返回时，A 的初始化函数已经执行完了。

### 如何排查数据竞争？go test -race 通过了就一定安全吗？

两个 goroutine 访问同一个内存位置，至少一个在写，又没有通过锁、channel 等方式建立必要的先后关系，就可能出现数据竞争。前面说的并发 `append`、同时执行普通变量的 `count++` 都是例子。

可以在项目里执行下面的命令。

```bash
go test -race ./...
```

[Go 的数据竞争检测器](https://go.dev/doc/articles/race_detector) 发现问题时会打印冲突访问的调用栈，以及相关 goroutine 是在哪里创建的。先对照两处读写的代码，确认共享的是哪个变量，再看它们有没有遵守同一套同步规则。

即使命令没有报错，下面两种情况也值得留意。

- 测试只启动了一个请求，根本没执行到两个请求同时更新缓存的路径。检测器只能发现运行期间实际发生的数据竞争。
- `count.Store(count.Load() + 1)` 的每一步都用了原子操作，没有数据竞争，最终的数字仍然可能不对。这就要靠测试断言实际计数了。

## 并发控制与任务协作

### 如何用 channel 限制并发数？和协程池有什么区别？

假设有一万张图片需要生成缩略图，最多允许 8 张图片同时处理。可以用一个容量为 8 的 channel，发送一个空结构体表示占用一个名额，任务结束时接收一个值归还名额。

```go
func resizeAll(files []string, resize func(string)) {
    slots := make(chan struct{}, 8)
    var wg sync.WaitGroup
    for _, file := range files {
        slots <- struct{}{}
        wg.Go(func() {
            defer func() { <-slots }()
            resize(file)
        })
    }
    wg.Wait()
}
```

**把 `slots <- struct{}{}` 移到 goroutine 里面，效果一样吗？**

两种写法都能限制同时执行 `resize` 的任务数。不过，放在里面时，一万个 goroutine 可能都已经启动了，大部分在等名额。放在外面时，名额用完，提交任务的循环就会停下来等。

如果面试官要求手写一个简单的协程池，可以固定启动 8 个 goroutine，让它们反复从任务队列里取文件。

```go
func resizeWithPool(files []string, resize func(string)) {
    jobs := make(chan string)
    var wg sync.WaitGroup
    for range 8 {
        wg.Go(func() {
            for file := range jobs {
                resize(file)
            }
        })
    }

    for _, file := range files {
        jobs <- file
    }
    close(jobs)
    wg.Wait()
}
```

假设前 8 张图片都还在处理，**提交第 9 张图片时，谁在等？** 协程池里的 `jobs` 没有缓冲区，8 个 worker 都在忙，提交方就会卡在 `jobs <- file` 这一行。

![提交第 9 张图时，先占名额会阻塞提交方，先启动任务会阻塞新任务。协程池里，提交方等空闲 worker 接收任务](https://oss.javaguide.cn/github/javaguide/go/resize-strategies.webp)

图里的第一种和第三种写法都会阻塞提交方，区别在于**谁来处理第 9 张图片**。`resizeAll` 拿到名额后会新启动一个 goroutine，`resizeWithPool` 则把图片交给刚空闲下来的 worker。哪怕处理一万张图片，协程池用的还是这 8 个 goroutine。

上面两段代码都假设 `resize` 能安全地并发调用，并且会正常返回。

还要注意限制的范围。把上面的函数放到 HTTP 接口里，每个请求都会有自己的一组名额。10 个请求同时进来，最多可能有 80 张图片在处理。如果希望整个进程最多同时处理 8 张，就得让这些请求共用一组名额或者同一个协程池。

### 多个任务并发执行，一个失败了，如何让其他任务也停下来？

假设订单页必须同时拿到商品信息和库存，缺一项就返回错误。查商品失败后，继续等库存查完就没什么意义了。

前面的 `WaitGroup` 只负责等待。想同时处理错误和取消，可以用 Go 扩展库中的 [`errgroup.WithContext`](https://pkg.go.dev/golang.org/x/sync/errgroup#WithContext)。

- 用 `g, ctx := errgroup.WithContext(parent)` 创建任务组和子 Context。
- 用 `g.Go` 分别启动两个返回 `error` 的函数。两个查询都要使用这个 `ctx`。
- 第一个返回非 nil 错误的任务会触发取消。另一个任务感知到取消后，就可以提前结束。`g.Wait()` 等所有任务返回后，给调用方返回第一个非 nil 错误。

假设商品查询在 10 ms 时就报错了，库存查询原本要花 3 秒。**`g.Wait()` 还要等满 3 秒吗？**

![商品查询报错后，库存任务响应取消就能提前结束，否则可能要等约 3 秒。g.Wait() 要等库存任务退出](./images/errgroup-wait.svg)

这得看库存查询什么时候退出。如果它还在等一个没有设置超时、也不接受 Context 的调用，`g.Wait()` 就只能继续等。即使等了 3 秒，最后返回的还是商品查询在 10 ms 时就报的那个错。

还有一个容易忽略的细节。**哪怕两个查询都成功了，`g.Wait()` 返回时，派生出来的 `ctx` 也会被取消。** 如果后面还要查询运费，应该继续用仍然有效的 `parent`，或者从它派生一个新的 Context。
