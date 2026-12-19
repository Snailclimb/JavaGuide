---
title: Python 并发编程常见面试题总结
description: 通过 21 道 Python 并发编程面试题，讲解线程、进程与协程的选择、GIL、asyncio 事件循环、任务调度、并发控制、超时与取消，结合后端接口分析任务积压和请求超时后仍在执行的原因。
category: Python
tag:
  - Python 并发编程
  - Python 面试
head:
  - - meta
    - name: keywords
      content: Python并发编程面试题,Python后端面试,GIL,asyncio,事件循环,协程,TaskGroup,gather,Semaphore,超时,任务取消
---

你好，我是小 G。整理近一年的后端面经时，我看到一道挺有意思的题。批量调用第三方接口，怎么保证同一时间最多只有 10 个请求在执行？

假如你回答“用信号量，给 10 个名额就行了”，面试官还可以接着问，**有一个请求超时了，这个名额能马上给下一个请求用吗？**

咱们把问题简化一下。假设你接入了一个只提供同步方法的 SDK，要求同一时间最多只能有一个调用在执行。你让 AI 帮忙改了一下代码。它用 `asyncio.Semaphore(1)` 给了一个名额。协程拿到名额后，用 `asyncio.to_thread()` 把同步调用交给工作线程，等到结果或者超时就归还名额。

拿两个都能很快返回的请求一测，确实是一个跑完才轮到另一个。

现在换一组数据。A 的同步调用要跑 3 秒，协程只等 1 秒。B 已经在排队，线程池里还有空闲线程。**从 A 开始算，B 最早什么时候能调用 SDK？1 秒后，还是 3 秒后？**

这篇文章汇总了 **21 道 Python 并发编程面试题**。建议大家先自己想一下每个任务什么时候开始、什么时候结束，再往下看解析。开头这道题，咱们留到最后再看。

文中的代码用 CPython 3.14.6 验证过。

## 线程、进程与协程

### 进程、线程和协程有什么区别？

启动一个 Python 后端服务，假设只开了一个工作进程。这个进程里可以有多个线程，其中一个线程又可以通过 `asyncio` 调度很多个协程。

- **进程（Process）** 有自己独立的虚拟地址空间。两个进程各自在内存里维护一份订单缓存，其中一个进程更新了缓存，另一个进程里的那份不会跟着变。
- **线程（Thread）** 是操作系统调度的基本单位。同一进程里的线程各有自己的调用栈，可以访问同一个字典、列表等对象。多个线程同时修改共享数据，就得考虑线程安全问题。
- **协程（Coroutine）** 可以在执行到一半时挂起，保留局部变量和执行位置，稍后再从这里继续执行。在 `asyncio` 中，事件循环通过任务（Task）调度协程。协程挂起后，原来的线程可以去干别的活儿。

**一个线程同一时刻只能执行一段代码，怎么还能并发处理多个请求呢？**

比如，请求 A 查物流，等快递公司返回结果要 500 毫秒。这段时间里，处理 A 的协程可以挂起，线程接着处理请求 B。B 都处理完了，A 的物流信息可能还没回来。

两个请求在同一段时间内都得到了处理，这就是**并发**。如果两个 CPU 核心在同一时刻分别执行两个任务，这就是**并行**。

再看图里的订单 1001。假设咱们又开了一个工作进程，两个进程都在本地缓存了这笔订单，状态都是“待发货”。进程 1 把自己的缓存更新为“已发货”后，哪些线程能读到新状态？

![进程 1 的两个线程共享已更新的订单缓存，进程 2 仍读到待发货。线程 1 里协程 A 等物流时，协程 B 可以运行](./images/python-concurrency-questions/process-thread-coroutine.svg)

线程 1 和线程 2 查的是同一个字典，都能读到“已发货”。线程 3 在另一个进程里，查自己的字典，读到的还是“待发货”。

写过 Go 的朋友可能会想到 [goroutine](../go/go-concurrency-questions.md)。Go 运行时可以把多个 goroutine 调度到不同的操作系统线程上执行。给同一个 `asyncio` 事件循环提交 100 个任务，这些任务里的 Python 代码仍然由运行这个事件循环的线程执行。

### ⭐️ Python 有 GIL，为什么多线程还有用？

GIL（Global Interpreter Lock，全局解释器锁）是 CPython 用来保护解释器内部数据的一把锁。在默认开启 GIL 的 CPython 中，线程要先拿到这把锁，才能执行 Python 字节码。**同一个解释器里，同一时刻只有一个线程能执行 Python 字节码。**

假设用两个线程分别调用两个耗时 1 秒的 HTTP 接口，绝大部分时间都花在等网络响应上。线程 A 发完请求，阻塞在读取响应的操作上时，CPython 会[释放 GIL](https://docs.python.org/zh-cn/3.14/c-api/threads.html#thread-states-and-the-global-interpreter-lock)。线程 B 就有机会拿到 GIL，发出另一个请求。

这样一来，两次网络请求等待响应的时间就可以重叠，顺利的话，1 秒多就能拿到两个结果。

![线程 A 等网络响应时释放 GIL，线程 B 可以发出请求，两个线程等响应的时间能重叠](./images/python-concurrency-questions/gil-network-wait.svg)

把任务换成用纯 Python 循环做大量计算，两个线程都得争着拿 GIL 执行字节码。即使机器有多个 CPU 核心，也很难靠增加线程数来加速这部分计算。有些 C 扩展会在计算期间释放 GIL，情况又不一样。

**有 GIL，操作共享变量就一定是线程安全的吗？**

不一定。举个例子，两个线程都去查本地缓存，没查到就从数据库加载数据，再写回缓存。线程 A 查缓存时没有这条记录，去查数据库了。等它拿到结果之前，线程 B 也查了一遍缓存，同样没查到，又访问了一次数据库。

哪怕单次读写字典没出问题，**GIL 也不能保证“查缓存、加载数据、写入缓存”这几步作为一个整体原子执行**。

**听说 Python 已经去掉 GIL 了？**

CPython 从 3.13 开始提供可选的[自由线程构建版](https://docs.python.org/zh-cn/3.14/howto/free-threading-python.html)（Free-threaded Python），从 [3.14 开始正式支持](https://docs.python.org/zh-cn/3.14/whatsnew/3.14.html#free-threaded-python-is-officially-supported)。装了 Python 3.14，默认用的仍然是开启 GIL 的版本。面试时讨论 GIL 对性能的影响，最好先把这个前提说清楚。

### 多线程、多进程和协程怎么选？

我一般会先看**时间主要花在哪儿**。同样是处理一批 PDF 文件，换个处理步骤，选型就可能变了。

| 时间主要花在哪儿               | 怎么选                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| 用同步 SDK 从对象存储下载文件  | 用线程池。一个线程等网络响应时，其他线程能继续下载                                 |
| 用异步客户端调用文字提取接口   | 用 `asyncio`。大量请求在等响应，无须给每个请求分配一个线程                         |
| 用纯 Python 逐页计算文本相似度 | 考虑进程池。默认的 CPython 中，不同进程有各自的解释器和 GIL，可以利用多个 CPU 核心 |

**既然多进程能利用多个 CPU 核心，为什么不把每一页都交给进程池处理？**

假设一页只需要计算几百微秒。用 [`ProcessPoolExecutor`](https://docs.python.org/zh-cn/3.14/library/concurrent.futures.html#concurrent.futures.ProcessPoolExecutor) 时，传给工作进程的参数和返回的结果需要序列化。把整页内容传过去，再把结果传回来，花的时间可能比计算还长。

可以试试一次提交一批页面，或者让工作进程根据文件路径和页码自己读取数据。如果实际干活儿的解析库会释放 GIL，线程池也值得测一下。比较时，记得把读取文件、传输数据和合并结果的耗时都算上。

## asyncio 与事件循环

### asyncio 是什么？它和协程有什么关系？

[`asyncio`](https://docs.python.org/zh-cn/3.14/library/asyncio.html) 是 Python 标准库中的异步编程模块，提供了事件循环、任务、异步 I/O、锁和队列等。定义协程函数用的 `async def` 和等待异步操作结果用的 `await`，都是 Python 语言本身提供的语法。

在[基础篇讲装饰器](./python-basic-questions.md#⭐️-python-装饰器是什么-它是怎么实现的)的时候，咱们聊过一个问题。给查询订单的协程函数加上统计耗时的装饰器，明明查一次订单要几百毫秒，怎么统计出来的耗时几乎是 0？

假设协程函数是 `async def query_order()`，调用 `query_order()`，拿到的只是一个**协程对象**。这时候，函数体里的第一行代码都还没执行，当然也就测不到查询时间了。

要统计实际耗时，可以在包装函数里先记下开始时间，执行 `await query_order()`，再记下结束时间。要是想在普通 Python 脚本里跑这次查询，可以用 [`asyncio.run(query_order())`](https://docs.python.org/zh-cn/3.14/library/asyncio-runner.html#asyncio.run)。它会创建事件循环，运行协程，最后做清理工作并关闭事件循环。

![只计时调用 query_order 的过程，测到的只有协程创建时间。等查询返回再结束计时，才能测出约 300 毫秒的耗时](./images/python-concurrency-questions/coroutine-timing.svg)

**在 FastAPI 的异步接口里，也可以用 `asyncio.run()` 吗？**

不行。执行这个异步接口的线程里已经有一个事件循环在运行了，再调用 `asyncio.run()` 会抛出 `RuntimeError`。直接用 `await` 就行。

### asyncio 的事件循环是怎么工作的？

有读者可能会好奇，协程把执行权让出去之后，谁知道什么时候该回来接着执行呢？

拿一个使用异步 HTTP 客户端的接口来说，假设请求 A 查物流，请求 B 查订单。咱们只看等待网络响应这一步。

1. 事件循环让任务 A 运行。物流请求已经发出，读取响应时还没有数据可读。异步 I/O 库把要等的事件交给事件循环，任务 A 挂起。
2. 这时候，任务 B 已经准备好了，事件循环就可以让 B 继续查订单。如果没有可以执行的任务，事件循环可以等 I/O 事件或者定时器到期。
3. 物流响应的数据到了，底层 I/O 操作完成，等待这次操作的任务 A 重新进入就绪队列。
4. 轮到 A 时，它从之前挂起的地方继续执行，拿到数据往下处理。

这里有个细节，**数据到了，任务 A 就能马上继续执行吗？**

假如 B 此时正在用一个循环处理十万条订单，一直没有挂起，也没有执行完，A 就得等着。`asyncio` 采用的是[协作式调度](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.Task)，同一个事件循环在同一时刻只运行一个任务。即使 A 等的只是一个 100 毫秒的定时器，也可能过了好几百毫秒才轮到它。

![物流响应到达时 B 仍在处理十万条订单，B 交还执行权后，事件循环才处理 I/O，A 随后恢复](./images/python-concurrency-questions/event-loop-ready.svg)

### 执行到 await 时，当前协程一定会让出执行权吗？

不一定。**`await` 后面的操作能直接给出结果，当前协程就可以接着往下执行。**

比如，下面的 `get_price()` 先从本地缓存里查价格，假设每次都能命中。大家先想一下，“更新库存”会在哪一行打印出来？

```python
import asyncio

async def get_price():
    return 99

async def update_stock():
    print("更新库存")

async def main():
    task = asyncio.create_task(update_stock())
    for _ in range(3):
        print(await get_price())
    await task

asyncio.run(main())
```

按 `asyncio` 的默认调度方式，先连续打印 3 次 `99`，最后才打印“更新库存”。

`asyncio.create_task()` 把更新库存的任务交给事件循环调度。虽然循环里写了 `await`，但每次调用 `get_price()` 都能直接返回，`main()` 一直执行到 `await task` 才挂起。

如果在 `return 99` 前面加一句 [`await asyncio.sleep(0)`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.sleep) 呢？这次会先打印“更新库存”。`asyncio.sleep()` 即使传入的是 0，也会挂起当前任务，给其他任务执行的机会。

### ⭐️ 为什么写了 async def，接口还是会阻塞？

用 `async def` 定义协程函数，**里面调用的同步方法依然可能阻塞事件循环所在的线程**。比如，`time.sleep(1)` 会让整个线程停 1 秒，`await asyncio.sleep(1)` 只会挂起当前任务。

假设一个 FastAPI 服务只开了一个工作进程。`/chat` 调用模型接口要等 5 秒，`/health` 直接返回一个 `"ok"`。两个接口都是用 `async def` 定义的。

如果 `/chat` 里直接调用了 `requests.post()`，等待响应的这 5 秒，运行事件循环的线程也在等。此时再去访问 `/health`，这么简单的接口也可能要等好几秒。

**前面刚说过，等待网络 I/O 时会释放 GIL，怎么还会阻塞呢？**

释放 GIL 后，其他**线程**有机会执行 Python 代码。可 `/health` 要靠**当前这个线程**上的事件循环来调度。这个线程还没从 `requests.post()` 里返回，谁来调度它呢？

**同样是等了 5 秒，怎么判断这段代码有没有阻塞事件循环？**

可以把这次调用单独放进一个本地脚本，用 `asyncio.run(main(), debug=True)` 开启[调试模式](https://docs.python.org/zh-cn/3.14/library/asyncio-dev.html#debug-mode)。默认情况下，单次回调执行超过 100 毫秒，`asyncio` 就会记录一条慢回调日志。这个阈值可以通过 `loop.slow_callback_duration` 调整。

拿协程来说，**要看任务这一次连续执行了多久**。直接调用 `requests.post()`，任务占着事件循环等了 5 秒，日志里就能看到这 5 秒。换成异步客户端，任务挂起后等响应的 5 秒就不会算进这次回调的执行时间。

![同一 worker 中，/chat 直接调用 requests.post 会让 /health 等待，改用异步客户端后 /health 可以先返回 200 OK](https://oss.javaguide.cn/github/javaguide/python/event-loop.webp)

如果手头的 SDK 只有同步方法，可以用 `await asyncio.to_thread(client.query, order_id)`，让工作线程去等。注意传进去的是 `client.query`。写成 `client.query(order_id)`，还没等 `to_thread()` 接手，查询就在当前线程里执行了。

你可能还见过 `loop.run_in_executor()`。调用它就会向指定的执行器提交任务，可以自己选线程池或者进程池。`asyncio.to_thread()` 用起来更简单，还会把当前的 `contextvars` 上下文传到工作线程，比如保存在里面的请求 ID。不过，[`to_thread()`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.to_thread) 本身是协程函数，只调用它，工作还没提交。

**把 `async def` 改成普通的 `def` 就可以了吗？**

要看改的是哪个函数。对于用 `def` 定义的路由处理函数，[FastAPI 会安排在线程池中执行](https://fastapi.tiangolo.com/zh/async/)。如果改的是你自己封装的 `query_order()`，仍然在异步接口里直接调用它，FastAPI 可不会自动帮你切换线程。

**FastAPI 的同步接口和 `asyncio.to_thread()` 共用一个线程池吗？**

不共用。FastAPI 通过 Starlette 把同步路由处理函数、同步依赖和同步后台任务交给 AnyIO 的工作线程执行。在同一个事件循环里，它们[默认共享 40 个名额](https://starlette.dev/threadpool/)。`asyncio.to_thread()` 用的是事件循环的默认执行器。

假设把 `/chat` 改成了 `def`，40 个请求正在等模型返回，占满了这 40 个名额。这时，异步接口 `/health` 依然可以很快返回。可要是给它加一个用 `def` 写的鉴权依赖呢？光是等着执行鉴权就得排队。调大 `asyncio` 的默认线程池也没用，鉴权等的是 AnyIO 的名额。

![同一事件循环里 40 个同步聊天请求占满了 AnyIO 的名额，异步健康检查可以直接响应，加了同步鉴权依赖却要排队](./images/python-concurrency-questions/anyio-capacity.svg)

再多问一句，**机器只有一个 CPU 核心，还有必要把耗时的计算移出事件循环吗？**

有必要。假设一次计算要 2 秒，直接在事件循环里算，其他请求就可能跟着等 2 秒。把它放到另一个进程里，操作系统可以在两个进程之间分配 CPU 时间，事件循环还有机会响应其他请求。单核下计算本身未必更快，改善的是其他请求的响应时间。

## 异步任务的调度与协作

### 协程、Task 和 Future 有什么区别？

假设 `query_order()` 是一个协程函数。下面这三种对象都能放在 `await` 后面，但它们各自负责的事情不同。

- **协程对象**描述接下来要执行的操作。直接 `await query_order()`，查询逻辑就在当前任务里执行。
- **Task（任务）** 负责驱动协程执行。用 `task = asyncio.create_task(query_order())` 创建任务后，查询就可以和当前任务并发执行了。等需要查询结果时，再 `await task`。
- **Future** 代表一个将来才能拿到的结果。比如，异步库发起一次读取操作，先返回一个 Future，等数据到了再调用 `set_result()` 填入结果，等待它的任务就可以恢复执行了。

`asyncio.Task` 继承自 [`asyncio.Future`](https://docs.python.org/zh-cn/3.14/library/asyncio-future.html#asyncio.Future)。普通 Future 的结果通常由别的代码设置。Task 的结果取决于协程返回了什么，执行过程中抛出的异常也会记录在 Task 上。

![Task 驱动查询协程，协程等待 Future 时挂起。异步库填入结果，事件循环再调度 Task，协程拿到订单](./images/python-concurrency-questions/task-future.svg)

用过 Java [`Future`](../java/concurrent/completablefuture-intro.md#future-介绍) 的朋友要注意，调用 `get()` 可能会阻塞当前线程。换成 `asyncio.Future`，结果还没准备好就调用 `result()` 会直接抛出 `InvalidStateError`。想等结果，用 `await`。

**两个地方都要用这笔订单的信息，可以把同一个协程对象 `await` 两次吗？**

不可以。假设 `coro = query_order()`，第一次 `await coro` 已经成功，再次 `await coro` 会抛出 `RuntimeError: cannot reuse already awaited coroutine`。换成 Task，结果就不一样了。

| 等两次         | 第二次的结果   | 查询次数 |
| -------------- | -------------- | -------- |
| 同一个协程对象 | 报错           | 1 次     |
| 同一个 Task    | 拿到上次的结果 | 1 次     |
| 每次新建协程   | 拿到新结果     | 2 次     |

所以，想复用第一次的查询结果，可以两次都写 `await task`。写两次 `await query_order()`，每次都会创建新的协程对象。

### 连续写三个 await，三个请求会并发执行吗？

看下面这段代码。假设商品详情页要分别查询商品信息、价格和库存，三个接口相互独立，耗时分别为 100、200 和 300 毫秒。这里用 `asyncio.sleep()` 模拟等待响应的过程。

```python
import asyncio

async def query(name, delay):
    await asyncio.sleep(delay)
    return name

async def main():
    product = await query("商品", 0.1)
    price = await query("价格", 0.2)
    stock = await query("库存", 0.3)
    print(product, price, stock)

asyncio.run(main())
```

三个查询一共要花多长时间？**大约 600 毫秒。** 查商品时，当前任务确实挂起了，事件循环也有机会执行其他任务。可负责查价格和库存的协程对象还没创建呢！

三个查询互不依赖，就可以把它们一起交给 `asyncio.gather()`，等结果都回来再组装商品详情。把上面的 `main()` 换成下面这样就行。

```python
async def main():
    product, price, stock = await asyncio.gather(
        query("商品", 0.1),
        query("价格", 0.2),
        query("库存", 0.3),
    )
    print(product, price, stock)
```

![三次独立查询，依次等待约需 600 毫秒，一起发出约需 300 毫秒](./images/python-concurrency-questions/await-scheduling.svg)

**要是先用 `create_task()` 创建三个任务，接下来再分三行 `await` 呢？**

同样只需要 300 毫秒左右。等第一个任务的时候，另外两个任务也有机会执行。可见，判断几个请求能不能并发执行，得看**等待第一个结果时，其他请求有没有机会发出去**。

当然，如果查价格必须用到商品接口返回的规格 ID，这两个请求就有先后顺序。库存只需要商品 ID 的话，仍然可以先把库存查询任务创建好。

### 多个任务的完成顺序和返回结果的顺序一样吗？

把上面传给 `gather()` 的三个查询换个顺序，先传最慢的库存，再传价格，最后传商品。虽然商品最早查完，`gather()` 成功返回的列表仍然是 `["库存", "价格", "商品"]`。

**`gather()` 按传入顺序保存结果。** 比如，批量查询 100 个订单的物流信息，拿到结果列表后，可以按下标和原来的订单号一一对应。

**想查完一个就展示一个，怎么做呢？**

可以用 `asyncio.as_completed()`，按完成顺序逐个取结果。为了知道查到的是哪笔订单，可以让每个查询一起返回订单号和物流信息。

![as_completed 依次取到商品、价格和库存，gather 等齐后按传入顺序返回库存、价格和商品](./images/python-concurrency-questions/gather-order.svg)

再换个需求，同一份数据在两个机房都有副本，谁先查到就用谁的。把两个查询任务交给 `asyncio.wait()`，设置 `return_when=asyncio.FIRST_COMPLETED`，就能在有任务完成时拿到两个集合，已完成的任务在 `done` 里，剩下的在 `pending` 里。从 `done` 里取一个结果就行了吧？

这里还有个坑。**先完成的可能是先报错的。** 比如，机房 A 10 毫秒就返回了连接错误，机房 B 50 毫秒能返回数据。拿到 A 的错误就取消 B，原本能查到的数据也拿不到了。

而且，等调用方恢复执行时，`done` 里可能已经有多个任务，集合也不保证完成顺序。先检查这一批任务里有没有成功的。都失败了，`pending` 里还有任务，就接着等。拿到可用的结果后，记得取消不再需要的查询，等它们退出并处理异常。

### gather 中一个任务失败了，其他任务会停止吗？

默认情况下，**`gather()` 会把最先抛出的异常传给调用方，其他任务还会继续运行**。

还拿查商品和库存举例。两个请求一起发出去，100 毫秒后，商品查询解析响应失败，抛出 `ValueError`。这时候，等 `gather()` 的那段代码就能捕获异常了。只要事件循环还在运行，没人取消库存查询，它仍然可以在第 300 毫秒拿到结果。

**为什么在脚本里测试，商品查询一报错，库存查询也被取消了？**

看看 `main()` 是不是跟着结束了。用 `asyncio.run(main())` 跑同一个脚本，只改一处，看看库存查询的结果有什么不同。

| 商品查询在第 100 毫秒报错后         | 库存查询会怎样                               |
| ----------------------------------- | -------------------------------------------- |
| `main()` 捕获异常，继续等待库存任务 | 第 300 毫秒拿到结果                          |
| 异常传出 `main()`，主协程退出       | `asyncio.run()` 收尾时取消还没完成的库存任务 |

还有个容易写错的地方。等你捕获了 `ValueError`，再对这次 [`gather()`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.gather) 返回的对象调用 `cancel()`，已经晚了。它已经结束，取消请求传不到仍在运行的库存查询任务。

**100 个订单里有 2 个查询失败，其他 98 个结果还想要，怎么办？**

可以设置 `return_exceptions=True`。等所有查询结束后，成功的位置放查询结果，失败的位置放异常对象。按订单号找出失败的那两笔，只对适合重试的错误做有限次重试。用完重试次数还没查到，就把这两笔标成查询失败，别用空列表代替。对用户来说，“暂时没查到物流信息”和“订单还没有物流记录”是两回事。

### 有了 gather，为什么还需要 TaskGroup？

假设商品详情页一定要拿到商品信息才能展示。商品查询一旦失败，能不能就取消库存查询，等相关资源都释放了，再把异常交给调用方？

Python 3.11 引入的[任务组（TaskGroup）](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#task-groups)就适合这种场景。用 `async with asyncio.TaskGroup() as group` 创建任务组，通过 `group.create_task()` 把两个查询都加进去。退出 `async with` 之前，任务组会等组内任务全部结束。

假设商品查询还是在第 100 毫秒抛出 `ValueError`。这时 `TaskGroup` 会请求取消还没完成的库存查询。假设库存查询响应取消后需要 50 毫秒清理资源，两种写法的区别就很明显了。

![商品查询失败后，默认 gather 立即抛出异常，TaskGroup 等待库存查询清理完再抛出异常组](./images/python-concurrency-questions/group-failure.svg)

这时，调用方大约在第 150 毫秒收到异常。细心的朋友可能注意到了，图里抛出的是 `ExceptionGroup`，怎么变成异常组了？

因为在一个任务报错的时候，另一个任务可能也报错了，甚至清理资源时还可能再抛出异常。`TaskGroup` 会把这些普通异常收集起来，一起抛给调用方。即使这里只收到了一个 `ValueError`，它也在异常组里。想单独处理其中的 `ValueError`，可以用 `except* ValueError`。

**组里有一个任务被取消，其他任务也都会被取消吗？**

单个子任务以 `CancelledError` 结束，不会触发上面那套处理。触发其他任务被取消的是 `ValueError` 这类非取消异常。另外，任务组只负责管理通过它创建的任务。在 `async with` 里面直接用 `asyncio.create_task()` 启动的任务，也不会自动加入这个组。

## 并发安全与并发控制

### asyncio 通常在一个线程里执行，为什么还需要加锁？

假设两个人同时抢最后一张优惠券，剩余数量保存在当前进程的一个变量里。领券要先判断有没有剩余，再调用一个异步接口校验用户资格，校验通过后才扣减数量。

1. 任务 A 看到还剩 1 张，发起资格校验，挂起等待结果。
2. 任务 B 也看到还剩 1 张，同样去校验资格。
3. 两个人都有资格。A 恢复执行，扣掉 1 张，余量变成 0。B 恢复执行，又扣掉 1 张，余量变成了 -1。

整个过程只用了一个线程。问题出在**判断有余量和实际扣减之间，另一个任务有机会修改余量**。

![任务 A 和 B 在挂起前都读到还剩 1 张券，恢复后先后扣减，余量从 1 变成 0，又变成负 1](./images/python-concurrency-questions/coupon-race.svg)

如果资格校验跟余量无关，可以先查资格，等结果回来后，再把判断余量和扣减放在一起。对于同一事件循环上的这些任务，普通的同步代码连续执行，中间没有挂起点，其他任务就没机会插进来。要是这几步之间确实需要挂起，可以让所有操作这份数据的任务共用一把 [`asyncio.Lock`](https://docs.python.org/zh-cn/3.14/library/asyncio-sync.html#asyncio.Lock)，通过 `async with lock` 保护这段代码。

持有锁的时候能不能 `await`？可以。但如果拿着锁去调用一个耗时 2 秒的接口，其他等这把锁的任务也得跟着等。能放到锁外面的操作，尽量放到外面。

**这里能用 `threading.Lock` 吗？**

假设任务 A 拿到 `threading.Lock` 后挂起，任务 B 在同一线程上调用阻塞式的 `acquire()` 等这把锁。线程被 B 卡住了，A 怎么恢复执行、释放锁呢？换成 `asyncio.Lock`，B 等锁时挂起的是任务，事件循环还能调度 A。

**服务开了 4 个工作进程，这把锁还能防止多发优惠券吗？**

不能。每个进程都有自己的锁。假设余量存在数据库里，可以把判断和扣减放在一条 SQL 里，更新条件带上优惠券 ID 和 `remaining > 0`，执行 `remaining = remaining - 1`。检查实际更新的行数，只有扣减成功才能继续发券。扣减和写入领券记录还要放在同一个事务里，避免只扣了数量却没发出券。

### ⭐️ 一次要发送 1000 个请求，如何限制最多同时执行 10 个？

可以用 [`asyncio.Semaphore`](https://docs.python.org/zh-cn/3.14/library/asyncio-sync.html#asyncio.Semaphore)（信号量）。创建信号量时给它 10 个名额。每个任务发请求之前先拿一个名额，请求结束后再归还。名额用完了，后面的任务就挂起等待。

假设要批量查 1000 笔订单的物流，下面用 `asyncio.sleep()` 模拟一次异步查询。

```python
import asyncio

async def main():
    sem = asyncio.Semaphore(10)

    async def query(order_id):
        async with sem:
            await asyncio.sleep(0.01)
            return order_id

    results = await asyncio.gather(*(query(i) for i in range(1000)))
    print(len(results))

asyncio.run(main())
```

这里有两个地方值得注意。

第一，**1000 个任务要共用同一个信号量**。如果把 `sem = asyncio.Semaphore(10)` 移到 `query()` 里面，每个任务都能拿到 10 个名额，还有谁需要排队呢？

第二，`async with sem` 要包住真正占用资源的那段操作。进入代码块时获取名额，离开时归还名额。即使中间抛出异常，或者任务响应取消后退出代码块，名额也会归还。假如只把 `create_task()` 放到里面，任务一创建好就归还名额，限制的就只是创建任务这一步了。

**上面打印出了 1000，就说明并发控制生效了吗？**

把信号量删掉，照样能打印出 1000。可以在进入查询时给一个计数器加 1，记下它的最大值，在 `finally` 里减 1。让一批查询同时等着返回，看看第 11 个能不能进来。要是调用的是开头那个同步 SDK，计数器放在哪儿就更有讲究了。

### 限制最多 10 个并发，就能保证每秒最多请求 10 次吗？

不能。**并发数限制的是同一时刻有多少个请求在执行，请求速率限制的是一段时间内能发出多少个请求。**

假设 10 个名额一直有人用，忽略其他开销。下游返回得越快，名额就能越早给下一个请求用。长期平均下来，差别有多大？

| 每次调用耗时 | 单个名额每秒完成 | 合计每秒完成 |
| ------------ | ---------------- | ------------ |
| 10 毫秒      | 100 次           | 1000 次      |
| 5 秒         | 0.2 次           | 2 次         |

如果下游要求每秒最多发起 10 次请求，还要按对方的计数规则限制请求速率。比如，对方按最近 1 秒的请求数统计，可以用滑动窗口来控制。失败后重试也会发出新的请求，得一起算进去。

**每个工作进程都有一个 `Semaphore(10)`，整个服务能同时发出去多少个请求？**

假设每个进程只有一个事件循环，进程里的所有请求共用一个 `Semaphore(10)`。开 4 个进程，同时调用同一个下游的请求就可能有 40 个。假如对方给的是整个账号共用的额度，就得在多个进程和实例之间分配额度，或者交给统一的网关来控制。

再看看前面的例子。信号量建在 `main()` 里面，只管这一批订单。要是把这个写法原样搬进接口，每次请求都会新建一个信号量。哪怕只有一个进程，两批订单一起查，也可能有 20 个查询同时执行。想让它们共用 10 个名额，可以在应用启动时创建信号量，后续请求复用它。

![同一事件循环里，两批订单各建一个信号量最多可同时查 20 笔，共用一个信号量时合计最多查 10 笔](./images/python-concurrency-questions/semaphore-scope.svg)

调用大模型接口时还可能碰到每分钟请求数（RPM）和每分钟 Token 数（TPM）的限制，具体可以看[大模型 API 调用中的限流和重试](../ai/llm-basis/llm-api-engineering.md)。

### 已经用 Semaphore 限制了并发，为什么内存还会不断增长？

把上面查 1000 笔订单的例子改成给 10 万篇文档生成摘要。每个任务都带着一篇文档的正文，一次性把所有协程交给 `gather()`。即使同时只有 10 个任务能调用接口，剩下的任务也已经创建出来了。**等名额的任务也占内存，它们引用的文档内容同样占内存。**

可以换成一个生产者、一个有容量上限的 [`asyncio.Queue`](https://docs.python.org/zh-cn/3.14/library/asyncio-queue.html#asyncio.Queue) 和固定数量的消费者。

- 生产者逐条读文档 ID，通过 `await queue.put(doc_id)` 放进队列。假设 `maxsize=100`，队列里已经有 100 个 ID，生产者就停在这里，等队列腾出位置。
- 启动 10 个消费任务，每个任务通过 `await queue.get()` 取出一个 ID，读取正文、生成摘要、保存结果，处理完再取下一个。

![队列已满时 put 等待，get 取走文档 1 的 ID 后腾出一个位置，生产者恢复后放入 101](https://oss.javaguide.cn/github/javaguide/python/queue-put-get.webp)

这样，下游处理得慢，队列很快就会装满，生产者读取下一批数据的速度也会跟着降下来。这就是**背压**。

**如果把 10 万次 `queue.put()` 分别包装成 Task，再一起提交呢？**

那就又绕回去了。队列里确实只有 100 个 ID，可队列外面还有一大批任务等着往里放数据。类似地，提前把全部正文读进一个列表，或者把所有摘要攒在内存里最后一次写入，队列容量再小也解决不了这部分内存占用。

批处理可以等队列腾出位置，在线接口还得考虑用户能等多久。队列满了，等到约定的时间还没排进去，就该拒绝这次请求或者提示稍后再试，避免越来越多的请求堆在入口。

## 超时、取消与任务泄漏

### ⭐️ asyncio 怎么设置超时？超时后任务一定会立即结束吗？

假设查一次物流最多愿意等 1 秒，可以写成 `await asyncio.wait_for(query_logistics(), timeout=1)`。

**过了 1 秒，调用方一定能收到 `TimeoutError` 吗？**

不一定。到时间了，[`wait_for()`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.wait_for) 会请求取消正在等待的查询，接下来还得等查询处理这次取消。假设查询在 `finally` 里关闭连接又花了 200 毫秒，调用方拿到 `TimeoutError` 时，就已经过去 1.2 秒左右了。要是事件循环本身被同步代码阻塞了，连发出取消请求的时间都可能推迟。

![等待物流 1 秒后请求取消，finally 关闭连接又用了 200 毫秒，调用方约 1.2 秒后收到 TimeoutError](./images/python-concurrency-questions/wait-for-cleanup.svg)

**查订单和查物流加起来只能等 1 秒，怎么办？**

可以用 Python 3.11 新增的 [`asyncio.timeout()`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.timeout)，把两次查询都放到 `async with asyncio.timeout(1)` 里面。`wait_for()` 限制的是等一次查询的时间，`timeout()` 可以给整段代码设置超时。

**为什么在 `async with` 里面捕获不到这次超时抛出的 `TimeoutError`？**

到时间后，`asyncio.timeout()` 会请求取消当前任务。代码块里收到的是 `CancelledError`，等退出上下文时，`asyncio.timeout()` 才会把这次超时引起的取消异常转换成 `TimeoutError`。想捕获它，得把 `try` 放在 `async with` 外面。

**只想看看 1 秒内哪些任务完成了，剩下的还要接着跑呢？**

用 `await asyncio.wait(tasks, timeout=1)` 就可以。等待超时后，它会返回 `done` 和 `pending` 两个集合，既不会因为这次等待超时抛出异常，也不会取消还没完成的任务。

### 接口总共只允许耗时 3 秒，调用多个下游时怎么设置超时？

假设用户打开订单详情页，接口先查订单，再拿快递单号查物流。给两个调用各设 3 秒超时，整个接口能在 3 秒内返回吗？

咱们算一下。查订单用了 500 毫秒，等物流接口的并发名额用了 800 毫秒，还打算给组装和返回结果留 200 毫秒。等到真正发出物流请求时，**能用来查物流的时间就只剩 1.5 秒了**。

![3 秒里查订单和排队已用 1.3 秒，预留 0.2 秒返回结果，查物流只剩 1.5 秒](./images/python-concurrency-questions/order-deadline.svg)

写过 Go 的朋友可能用过 [`context.WithDeadline`](../go/go-concurrency-questions.md)。这里也可以在请求刚进来时就定好截止时间，后面每一步都按这个时间算。

拿到当前事件循环 `loop = asyncio.get_running_loop()`，用 `deadline = loop.time() + 2.8` 算出查询的截止时间。再用 `async with asyncio.timeout_at(deadline)` 把查订单、等名额和查物流都包进去。这里的 [`loop.time()`](https://docs.python.org/zh-cn/3.14/library/asyncio-eventloop.html#asyncio.loop.time) 用的是事件循环的单调时钟，不能直接把 `time.time()` 返回的时间戳传给 `timeout_at()`。

**只给发出去的 HTTP 请求设超时，有什么问题？**

假如先进入 `async with sem`，再用 `asyncio.timeout(2.8)` 等物流接口返回，拿到名额才开始计时，排队的 800 毫秒就漏掉了。即使进入之后用的是前面算好的截止时间，排队这一步本身也没人管，光排队就可能超过 3 秒。排查接口为什么慢时，可以把等名额、等连接和真正发出请求后的耗时分开记录。

**物流请求失败了，还能重试吗？**

假设第一次调用已经花了 1.2 秒，剩下 300 毫秒。按重试策略要先等 500 毫秒，光等就来不及了。假如订单详情允许缺少物流信息，这时可以先返回订单，提示用户稍后再查物流。即使还有时间重试，也得把等待和重试都算进同一个截止时间里。

### 调用 Task.cancel() 就能停止一个协程吗？

`task.cancel()` 发出的是**取消请求**。正在运行的任务通常会在下次有机会恢复执行时收到 `asyncio.CancelledError`。如果协程一直在做计算，中间没有挂起，运行在同一个事件循环里的其他任务甚至没有机会调用它的 `cancel()`。

下面这个例子里，查询任务已经开始等结果了。这时候调用 `cancel()`，紧接着检查 `cancelled()`，会得到 `True` 吗？

```python
import asyncio

async def query(started):
    try:
        started.set()
        await asyncio.sleep(10)
    finally:
        print("释放连接")

async def main():
    started = asyncio.Event()
    task = asyncio.create_task(query(started))
    await started.wait()
    print(task.cancel(), task.cancelled())
    try:
        await task
    except asyncio.CancelledError:
        print(task.cancelled())

asyncio.run(main())
```

第一行打印 `True False`，接着打印“释放连接”，最后打印 `True`。这里用 `Event` 确保查询任务已经进入 `try` 代码块，避免它还没开始执行就被取消了。

第一次检查时，取消请求已经发出，查询任务还没来得及处理。执行到 `await task`，查询任务才有机会响应取消，执行 `finally` 里的清理逻辑。等它以 `CancelledError` 结束，`task.cancelled()` 才返回 `True`。

**假如查询任务自己捕获了 `CancelledError`，记完日志就 `return None`，会怎么样？**

对等待它的调用方来说，这次查询正常返回了 `None`，`task.cancelled()` 也是 `False`。假如是前面的 `wait_for()` 到了超时时间才发起取消，它也可能直接返回 `None`。调用方本来准备捕获 `TimeoutError` 提示用户重试，结果却把这次超时当成了“订单不存在”。

需要清理资源时，优先用 `try...finally` 或 `async with`。确实需要单独捕获 [`asyncio.CancelledError`](https://docs.python.org/zh-cn/3.14/library/asyncio-exceptions.html#asyncio.CancelledError) 做些处理，处理完通常要用 `raise` 继续抛出。顺带提一下，从 Python 3.8 开始，它直接继承自 `BaseException`，`except Exception` 捕获不到它。

### 父任务被取消了，它创建的其他任务也会被取消吗？

不一定。假设处理订单详情的任务 A 调用 `asyncio.create_task()` 创建了一个查物流的任务 B。用户取消请求，服务端也收到了通知，决定取消 A。这时候 B 会怎么样？

- **A 正在 `await B`**。取消请求会传给 B，B 有机会做清理，然后退出。
- **A 创建了 B，自己还在等别的结果**。单凭“B 是 A 创建的”这一点，B 不会跟着取消。等 A 退出了，B 可能还在查物流。
- **A 正在等待 `gather()`，B 是其中一个任务**。还没完成的 `gather()` 被取消，会向包括 B 在内的未完成任务发出取消请求。反过来，单独取消 B，不会连带取消其他查询。
- **A 通过 `TaskGroup` 管理 B**。A 在任务组内被取消，退出任务组时会请求取消组内还没完成的任务，等它们结束。

**如果两个请求共用一个查询任务，其中一个用户不等了，另一个用户还得用查询结果，怎么办？**

直接 `await` 同一个 Task 时，一个等待方被取消，取消请求可能传给共享任务，另一个等待方也会受影响。可以让各个等待方用 [`await asyncio.shield(task)`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.shield) 等结果。这样，等待方自己依然会收到 `CancelledError`，这次取消却不会传给共享任务。

![取消 A 时，A 直接等待的 B、通过 gather 等待的 B 和因 A 取消而退出的任务组中的 B 都会收到取消请求。独立运行或受 shield 保护的 B 可继续执行](./images/python-concurrency-questions/cancel-propagation.svg)

要是直接对共享任务调用 `task.cancel()`，`shield()` 就保护不了它了。负责创建共享任务的代码还得保存好任务引用，处理它的结果和异常，想好最后一个等待方也离开时，这个查询还有没有必要继续。

### ⭐️ 请求已经超时或者用户已经取消了，为什么后台任务还在运行？

回到文章开头那道题。A 的同步调用要跑 3 秒，协程只等 1 秒。信号量只有一个名额，B 最早什么时候能调用 SDK？

**第 1 秒刚过就可以。** 假设 B 愿意一直等到结果，B 的同步调用耗时 1 秒。咱们把信号量和两个工作线程放到一起看。

![协程 A 超时释放名额，线程 1 中的同步调用还在执行，两个同步调用重叠了 1 秒](./images/python-concurrency-questions/thread-timeout.svg)

第 0 秒，协程 A 进入 `async with sem`，拿到唯一的名额。假设用 `work = asyncio.to_thread(client.query, "A")` 创建协程，接着执行 `await asyncio.wait_for(work, 1)`。线程 1 开始查 A。

第 1 秒，协程 A 等待超时，退出 `async with`，归还名额。B 拿到名额，线程 2 开始查 B。可线程 1 里的同步方法早已开始执行，[取消等待并不能中断正在执行的同步调用](https://docs.python.org/zh-cn/3.14/library/concurrent.futures.html#concurrent.futures.Future.cancel)。所以，B 在第 2 秒都查完了，A 还要再跑 1 秒。

从头到尾，信号量都只发出去一个名额。问题在于，**协程占用名额的时间只有 1 秒，工作线程执行同步调用却用了 3 秒**。

**如果要求两个同步调用绝对不能重叠，怎么改？**

假设只有一个进程，可以在服务启动时给这个 SDK 建一个 `ThreadPoolExecutor(max_workers=1)`，所有请求都通过 `loop.run_in_executor()` 把调用提交到同一个线程池。A 的协程等了 1 秒就返回了，唯一的工作线程还在查 A。B 就算已经提交了，也得等到第 3 秒才能开始。

![共用一个工作线程时，B 在第 1 秒提交，排队 2 秒，第 3 秒等 A 执行完才开始调用 SDK](./images/python-concurrency-questions/thread-pool-single.svg)

如果 B 从第 1 秒提交后也只愿意等 1 秒呢？这时候 B 还在排队，超时后取消等待，排队的任务就有可能被取消，SDK 压根儿没收到 B 这次调用。A 和 B 的区别就在于，取消时工作线程有没有开始执行这次调用。

这时候还得给 SDK 本身设置连接、读取等超时，限制排队的请求数。否则，一个同步调用迟迟不返回，后面的请求就只能一直等。假如要求限制的是对方服务器上同时处理的请求数，还要看对方有没有提供取消、查询任务状态等能力。本地连接断了，对方可能还在处理。

**怎么排查到底是哪一步没停？**

假设用户点了“停止生成”，页面确实不再显示新内容了。可以拿同一个请求 ID 去对照几处日志。

1. 服务端有没有收到断开连接或者取消的通知？收到之后，有没有调用对应任务的 `cancel()`？
2. 协程有没有退出？可以在创建任务时用 `name` 标记它，在当前事件循环中用 [`asyncio.all_tasks()`](https://docs.python.org/zh-cn/3.14/library/asyncio-task.html#asyncio.all_tasks) 找出还没结束的任务，用 `task.print_stack()` 看它停在哪一行。
3. 同步 SDK 什么时候返回的？如果调用已经发到远端，对方有没有确认终止？涉及计费时，还得核对实际用量。

如果每次请求结束后，都留下一个没人再等、也永远等不到结果的任务，时间一长就会造成**任务泄漏**。要是日志里出现 [`Task exception was never retrieved`](https://docs.python.org/zh-cn/3.14/library/asyncio-dev.html#detect-never-retrieved-exceptions)，情况又不一样。这个任务已经异常结束了，只是一直没人读取它的异常。

开头这个例子里，负责等待 A 的协程已经结束了，线程 1 还在查 A。只看 `asyncio.all_tasks()`，看不到工作线程里正在执行的同步调用。

所以，要验证 AI 写的这段代码，我会把统计并发数的计数器放到**工作线程实际调用 SDK 的地方**，用 `threading.Lock` 保护计数器的更新。调用开始时加 1，返回或抛出异常时减 1。

再用开头那组数据测一次。原来的写法能看到峰值是 2，换成单线程的专用线程池，峰值才是 1。**要是只在 `async with sem` 里面统计，两次测出来的峰值都是 1。**
