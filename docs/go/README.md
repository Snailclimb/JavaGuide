---
title: Go 后端面试指南
description: 按语言基础、并发编程、运行时和后端开发整理 Go 面试题，结合切片、goroutine 泄漏、GMP 调度和 Gin 下单接口等例子，帮助你练习面试追问。
category: Go
---

假设你写了一个下单接口，测试时关掉了接单开关，接口也按预期返回了 503。面试官接着问，**数据库里有没有可能多出一笔订单？你会怎么验证？**

如果你已经用 Go 做过项目，可以直接看[这道 Gin 中间件面试题](./go-backend-questions.md#gin-框架)。刚开始复习的朋友，建议按下面的顺序读。遇到代码先猜结果，再想想换一组输入，或者让两个请求同时执行，结果还一样吗？

## 建议阅读顺序

1. [语言基础](./go-basic-questions.md) 先看切片、map、接口和错误处理。给切片追加一个元素后，除了检查返回值，也打印一下原切片，看看它有没有变。
2. [并发编程](./go-concurrency-questions.md) 两个 goroutine 同时查询商品价格，拿到第一份结果就返回。另一个 goroutine 还在往 channel 里发数据，它能退出吗？
3. [运行时](./go-runtime-questions.md) 用批量下载回单的例子理解 GMP 调度。设置了 `GOMAXPROCS(4)`，同时发出的下载请求就不会超过 4 个吗？
4. [后端开发](./go-backend-questions.md) 回到开头的下单接口，看看 Gin 中间件怎么中止请求，再复习 HTTP 超时、数据库事务、连接池和 pprof 排查。

## 结合项目复习

选一个自己写过的接口，沿着请求经过的组件往下问。

- **客户端取消请求后，服务端还在做什么？** 对照 [Context 与 goroutine 泄漏](./go-concurrency-questions.md#context-与-goroutine-泄漏)，检查取消信号能不能传到正在执行的任务。
- **请求超时后，客户端重试会不会重复下单？** 结合[数据库操作](./go-backend-questions.md#数据库操作)和[接口幂等](../high-availability/idempotency.md)，想想数据库已经提交、响应却没送达时该怎么处理。
- **服务占用的内存一直在涨，先看什么？** 从[性能排查与服务发布](./go-backend-questions.md#性能排查与服务发布)了解怎么采集数据，再读[内存占用与 GC 调优](./go-runtime-questions.md#内存占用与-gc-调优)。
