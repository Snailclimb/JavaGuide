---
title: 手写 RPC 框架教程：Netty + ZooKeeper + SPI + Agent 实战
description: 从一次远程调用理解动态代理、Netty、自定义协议、ZooKeeper 与 Nacos 服务发现，再用 Spring AI 订单助手验证同一连接上的并发查询、乱序响应与超时处理。
category: CGuide
star: 5
head:
  - - meta
    - name: keywords
      content: 手写RPC,RPC框架,RPC实战,Netty RPC,ZooKeeper,Nacos,Spring AI,Java RPC,自定义协议,RPC序列化,服务注册发现,一致性哈希,SPI机制,CompletableFuture,RPC面试项目
---

<!-- markdownlint-disable-next-line MD033 -->
<CGuideBookCard book-id="java-rpc-framework" />

同一条 Netty 连接上，客户端先发请求 A，再发请求 B。A 要查数据库，B 直接命中缓存，结果 B 先回来了。**客户端怎么知道这个结果该交给谁？**

在 [guide-rpc-framework](https://github.com/Snailclimb/guide-rpc-framework) 里，你可以让 A 停在业务方法里，等 B 返回后再放行 A。跑一遍[同连接并发测试](https://github.com/Snailclimb/guide-rpc-framework/blob/master/rpc-framework-simple/src/test/java/github/javaguide/remoting/transport/netty/server/NettySameConnectionConcurrencyTest.java)，就能看到两次调用各自的请求编号和结果。

## 项目介绍

这是一个用 Java 手写的 RPC 框架。项目保留了 Socket 和 Netty 两套实现。你可以先让一个 Java 进程调用另一个进程里的 `hello()` 方法，再用 Spring AI 让订单助手通过同一套框架查订单、物流和库存。

**项目代码免费开源**，可以从 [GitHub](https://github.com/Snailclimb/guide-rpc-framework) 或 [Gitee](https://gitee.com/SnailClimb/guide-rpc-framework) 下载。配套图文教程是 CGuide 上的[《Java RPC 框架实战（AI Agent 增强版）》](https://cguide.cn/books/java-rpc-framework/)。

第一次接触 RPC，可以先看 [RPC 远程过程调用详解](../distributed-system/rpc/rpc-intro.md)。

## 一次 RPC 调用经过了什么

![Guide RPC Framework 整体架构](https://oss.javaguide.cn/github/javaguide/distributed-system/rpc/guide-rpc-framework-architecture.webp)

以 `@RpcReference` 注入的服务接口为例，一次调用会经过这些环节：

```text
本地接口调用
    ↓
JDK 动态代理组装 RpcRequest
    ↓
通过 ZooKeeper 或 Nacos 发现服务
    ↓
按负载均衡策略选择服务实例
    ↓
建立或复用 Netty Channel
    ↓
序列化、压缩并按协议编码
    ↓
服务端拆帧、解码并执行目标方法
    ↓
响应按 requestId 完成对应 CompletableFuture
```

回到开头的问题。发送请求前，客户端会记下每个 `requestId` 对应的 `CompletableFuture`。B 的响应先到，客户端用响应里的编号找到 B 的 Future，填入结果。A 的 Future 继续等自己的响应。

为什么 B 能先返回？服务端按请求把业务方法交给有界线程池执行。只要还有空闲的工作线程，A 被阻塞时，另一个线程就可以处理 B。线程池和队列都满时，服务端会返回 `RESOURCE_EXHAUSTED`。

## 当前项目实现了哪些能力

| 模块         | 当前实现                                                                           |
| ------------ | ---------------------------------------------------------------------------------- |
| 网络通信     | Socket 与 Netty 两种传输实现，Netty 支持 Channel 复用和心跳检测                    |
| 通信协议     | 16 字节固定头部，包含魔数、版本、完整长度、消息类型、序列化与压缩编号、请求编号    |
| 消息边界     | 基于长度字段拆帧，并限制帧及解压后消息体最大为 8 MiB                               |
| 序列化与压缩 | 支持 Hessian、Kryo、Protostuff 和 Gzip，默认序列化方式为 Hessian                   |
| 服务注册发现 | 默认用 ZooKeeper 临时节点和 CuratorCache 维护地址，也可以切换到 Nacos              |
| 负载均衡     | 默认使用一致性哈希，消费端设置 `rpc.loadbalance=random` 可切换到随机策略           |
| 请求响应关联 | 使用 `requestId -> CompletableFuture` 管理并发请求，处理超时、取消、断连和关闭清理 |
| 调用方式     | 提供同步代理和返回 `CompletableFuture` 的异步镜像接口                              |
| 扩展机制     | 自定义命名 SPI，覆盖序列化、压缩、负载均衡、注册中心、服务发现和传输层             |
| Spring 集成  | 使用 `@RpcScan`、`@RpcService`、`@RpcReference` 完成扫描、服务发布与代理注入       |
| 错误处理     | 使用 0～16 的稳定状态码区分参数错误、超时、资源耗尽、服务不可用和内部错误          |
| 服务端调度   | 业务线程池并发处理请求，Netty I/O 线程负责网络读写和心跳                           |
| 自动化测试   | 覆盖编解码、同连接并发、过载拒绝、超时、断连和服务发现等场景                       |

## Spring AI 订单助手

运行 [Spring AI 订单助手示例](https://github.com/Snailclimb/guide-rpc-framework/blob/master/example-spring-ai/README.md)，问一句“订单 10001 到哪儿了？同款还有货吗？”。默认示例用 Mock 模型和模拟订单数据，不需要 API Key 或外部注册中心。客户端和服务端之间会在本机建立真实的 Netty 连接。

1. 助手先调用 `query_order` 查订单，拿到运单号和商品编号。
2. 编排器检查工具参数，再通过同一条连接并行查询物流和库存。
3. 如果物流查询超时，助手仍能告诉你库存有 42 件，物流状态显示为未知。

再试试示例里的越权查单场景。服务端拒绝查单后，物流和库存工具的调用次数都应该是 0。这里的订单归属校验由示例业务实现。要把 RPC 框架用到生产环境，还要单独考虑调用方身份认证、传输加密和重试的幂等性。

## 配套教程内容安排

| 章节                 | 动手做什么                                                        |
| -------------------- | ----------------------------------------------------------------- |
| 项目与 RPC 原理      | 用本地调用和远程调用对照，划分代理、传输和服务发现的职责          |
| 通信、代理与服务发现 | 先写 Socket 版本，换成 Netty，再加上序列化、动态代理和 ZooKeeper  |
| 框架源码、扩展与测试 | 跟踪一次异步响应，切换 SPI 实现，用测试复现超时和断连             |
| AI Agent 与 RPC 实战 | 把 Java 方法注册为 Spring AI 工具，对比 Mock 和真实模型的调用顺序 |
| 项目经历与面试题     | 从自己做过的改动里选一个，结合源码和测试结果准备追问              |

[查看 CGuide 完整教程目录](https://cguide.cn/books/java-rpc-framework/#book-toc)

## 简历写法与面试准备

如果简历上只写“支持并发调用”，面试官很可能追问，多个请求是各用一条连接，还是复用同一条连接？怎么证明它们真的并发执行了？

可以参考项目的[服务端调度实验记录](https://github.com/Snailclimb/guide-rpc-framework/blob/master/rpc-framework-simple/CONCURRENCY_AND_CONTEXT.md)。先核对 A 和 B 的 Channel ID，确认它们复用了同一条连接。再比较两个业务方法进入和退出的顺序，检查 B 有没有在 A 结束之前执行完。最后核对各自收到的结果。

如果你只复现了这个实验，简历里就写验证了什么。自己改过线程池配置、补过过载测试，再具体写出改动和观察到的结果。

## 学完后应该能回答哪些问题

- RPC 与 HTTP 调用有什么区别，为什么这个项目选择自定义二进制协议？
- 16 字节协议头分别保存什么，长度字段怎样解决粘包、半包？
- 为什么既要限制网络帧的长度，也要限制解压后的消息体大小？
- 多个并发请求复用一条 Channel 时，响应怎样找到对应的 `CompletableFuture`？
- 请求超时从哪个时间点开始计算，为什么要覆盖排队和服务发现？
- 自定义 SPI 与 JDK `ServiceLoader`、Dubbo SPI 分别有什么差异？
- ZooKeeper 临时节点、CuratorCache 和会话恢复各自解决什么问题？
- 一致性哈希为什么需要虚拟节点，服务实例变化时哪些请求会重新映射？
- 服务端为什么要把业务执行移出 Netty I/O 线程，同一 Channel 上的方法能否并行？
- 这个框架距离生产可用还缺哪些能力，应该先补哪一项？

如果这些问题只能背结论，建议回到对应章节对照代码再走一遍。

## 建议学习顺序

1. 准备 JDK 25 和 Maven 3.9 或更高版本。按照 [README 的快速开始](https://github.com/Snailclimb/guide-rpc-framework#快速开始)启动 ZooKeeper 或 Nacos，跑通服务端和客户端。
2. 把客户端引用的服务分组从 `test1` 改成 `missing`，观察为什么代理能注入，调用时却找不到服务。改回原分组后再试一次。
3. 在项目根目录执行 `mvn verify`，对照并发测试跟一次请求。试着补一个超时用例，检查等待中的 Future 有没有清理。
4. 运行订单助手。可以用 `mvn verify -Pai-examples` 把 Spring AI 示例一起纳入测试，默认无需真实模型密钥。

## 配套教程在哪里阅读？

[《Java RPC 框架实战（AI Agent 增强版）》](https://cguide.cn/books/java-rpc-framework/)可在 [JavaGuide 会员](../about-the-author/cguide.md)有效期内阅读全文。加入过知识星球的同学可以[申请本专栏的永久阅读权](../about-the-author/cguide.md#老球友如何领取权益)。
