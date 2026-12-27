---
title: Netty 常见面试题
cguideBanner: false
description: Netty 面试会问哪些问题？从 RPC 服务里心跳延迟、消息只收到一半两个例子，讲清 EventLoop 的线程模型和长度字段解码器的用法。
category: 框架
icon: "mdi:lan"
head:
  - - meta
    - name: keywords
      content: Netty,Netty面试题,Reactor模型,EventLoop,ChannelPipeline,TCP粘包半包,LengthFieldBasedFrameDecoder,Java面试指北
---

你用 Netty 写了一个 RPC 服务。客户端 A 发来一条查订单的请求，服务端查数据库花了 200 毫秒。客户端 B 只发了个心跳包，怎么也等了将近 200 毫秒才收到回复？

“数据库慢了呗。”可 B 的心跳压根儿不用查数据库，两个客户端走的还是不同的 TCP 连接。

如果你的简历上写了“基于 Netty 实现 RPC 框架”，我建议你把这个问题想清楚。面试官让你画一画 Netty 的线程模型，正好可以拿这个例子来讲。

## Netty 面试一般会问哪些问题？

- **线程模型**。Netty 是怎么用少量线程处理大量连接的？boss 和 worker 分别负责什么？
- **消息收发**。一条消息要经过哪些 Handler？编码器和解码器在 `ChannelPipeline` 中的顺序能换吗？
- **内存管理**。和 JDK 的 `ByteBuffer` 相比，`ByteBuf` 有哪些好用的地方？谁负责释放它？
- **异常处理**。客户端断网了，服务端怎么发现？调用 `writeAndFlush()` 成功，能说明对方处理完请求了吗？

## 一条连接上的慢查询，怎么影响了另一条连接？

先在两个请求的处理方法里打印一下连接 ID 和线程名。

```java
System.out.println(ctx.channel().id() + " " + Thread.currentThread().getName());
```

你可能会发现，两个连接的 ID 不一样，处理它们的线程却都叫 `nioEventLoopGroup-3-1`。

以 Netty 4.1 的 NIO 服务端为例。常见的做法是用 boss 组接收新连接，再把连接注册到 worker 组的某个 `NioEventLoop` 上。它通过 [Selector](../../java/io/io-model.md) 监听多条连接，哪条连接有数据可读，就去处理哪条。

这就是 Reactor 模型在 Netty 中的一种常见用法。**同一个 NioEventLoop 上，多条连接的 I/O 事件由同一个线程依次处理。** 如果在这个线程里同步查数据库，哪怕 B 的心跳包早就到了，也得等 A 的查询返回。

![A 和 B 共用一个 EventLoop，把 A 的耗时查询交给业务线程后，EventLoop 就能继续处理 B 的心跳](https://oss.javaguide.cn/projects/shared/netty-eventloop-blocking.webp)

可以把查订单的任务交给专门的业务线程池，查完再写回结果。这里有个容易忽略的细节。把任务提交给线程池之后，如果马上在原线程里调用 `Future.get()` 等结果，B 还是得等。

**同一条连接上先后发来两个请求，第二个先查完了怎么办？** 如果协议允许响应乱序，就给每次请求分配一个请求 ID，服务端原样带回来。比如请求 101 查订单，请求 102 查物流。哪怕物流信息先回来，客户端也能按编号找到等着它的那个 `CompletableFuture`，把查订单的请求留着继续等。

## 客户端连发两条消息，服务端怎么只读到了半条？

假设客户端依次发送 `hello` 和 `OK`。TCP 提供的是字节流，服务端一次读取可能只拿到 `he`，也可能一次就读到 `helloOK`。光看这串字符，你怎么知道该从哪儿切开？

收发双方得先约定消息的边界。可以约定每条消息占多少字节，用换行符标记结尾，也可以在正文前面写上长度。

![应用层可以用固定长度、分隔符或长度头来区分一条条消息](https://oss.javaguide.cn/github/javaguide/cs-basics/network/tcp-udp-byte-stream-tcp-message-boundary-solutions.png)

这里用图里最右边的办法。每条消息前加 4 个字节，按大端序记录正文的字节数。假设服务端分两次读到了下面这些数据。

```text
第一次   00 00 00 05  he
第二次   llo  00 00 00 02  OK
```

第一次读到长度 5，正文只有 2 个字节，先留着。第二次再取 3 个字节，第一条消息就凑齐了。剩下的字节又能解出一条长度为 2 的消息。

在 Netty 里，把下面这个解码器放在业务 Handler 前面就能做这件事。

```java
new LengthFieldBasedFrameDecoder(65536, 0, 4, 0, 4);
```

对照 [LengthFieldBasedFrameDecoder 的参数说明](https://netty.io/4.1/api/io/netty/handler/codec/LengthFieldBasedFrameDecoder.html)看一遍。一帧最多 65536 字节，长度字段从第 0 个字节开始，占 4 个字节。字段值正好是正文长度，无需调整。交给下一个 Handler 时，跳过开头的 4 个字节。

## 怎么准备 Netty 的面试追问？

把上面的协议改一下，长度字段把自己也算进去。`hello` 前面的 5 就变成了 9。**解码器的哪一个参数要跟着改？**

原来解码器会在长度值的基础上再加 4，算出整帧长度。读到 9，它会以为这一帧有 13 个字节，连下一条消息开头的 4 个字节也读走了。把第 4 个参数 `lengthAdjustment` 改成 `-4`，抵消多算的 4 个字节就行。

想确认自己改对了，可以用 `EmbeddedChannel` 做个小实验。把两个长度字段分别改成 9 和 6，仍然在 `he` 后面断开，分两次写入。第一次应该读不到完整的帧，第二次应该能依次读出 `hello` 和 `OK`。

## 更多 Netty 面试题

想看请求 ID 在客户端怎么用，可以接着读[手写 RPC 框架](../../zhuanlan/handwritten-rpc-framework.md)。如果你正在准备面试，我在[《Java 面试指北》](../../zhuanlan/java-mian-shi-zhi-bei.md)的 Netty 专题里还整理了 I/O 模型、零拷贝、心跳机制等常见问题。比如讲心跳时，可以再回头看看开头的例子。服务端一直没处理心跳，客户端怎么区分是网络断了，还是对方一时忙不过来？

![Netty 面试题预览](https://oss.javaguide.cn/javamianshizhibei/netty-questisons.png)

<!-- @include: @original-column.snippet.md -->
