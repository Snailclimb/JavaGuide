---
title: 系统设计常见面试题总结
cguideBanner: false
description: 系统设计高频面试题解析，涵盖短链系统、秒杀系统、海量数据处理等场景题的设计思路与解决方案。
category: 系统设计
icon: "mdi:palette-swatch-outline"
head:
  - - meta
    - name: keywords
      content: 系统设计面试题,场景题,短链系统,秒杀系统,海量数据,限流,缓存,分布式锁,一致性
---

你可以先挑一道题，试着讲清楚第一版方案，再看看业务条件变了，哪些地方要跟着改。

- **短链系统**。短链过期了，印在海报上的二维码还在。这个短码能分给其他人吗？
- **多人抢单**。两个骑手同时抢一单，怎么保证只有一个人抢到？抢到的人没收到响应，又点了一次怎么办？
- **秒杀与超时关单**。订单刚刚关闭，支付成功的通知到了。这时应该发货还是退款？

想看看怎么回答，可以读一读[骑手抢单的例子](../zhuanlan/back-end-interview-high-frequency-system-design-and-scenario-questions.md)。从一条 SQL 开始，逐步处理并发更新和重复请求。
