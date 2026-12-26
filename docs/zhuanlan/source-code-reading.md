---
title: Java 必读源码系列 | Dubbo + Netty + Spring Boot 源码解析
description: 从一次远程调用、一次消息解码和一个 Bean 的注册入手，阅读 Dubbo 2.6.x、Netty 4.x 和 Spring Boot 2.1 源码。
category: 源码阅读
star: true
head:
  - - meta
    - name: keywords
      content: Java源码,源码解析,Dubbo源码,Netty源码,Spring Boot源码,框架源码,源码阅读
---

《Java 必读源码系列》是我在 JavaGuide 知识星球整理的源码阅读笔记。[CGuide 年度会员和永久会员](../about-the-author/cguide.md#如何开通-javaguide-会员)都可以加我微信领取完整版。我的微信在会员中心，添加时请备注“网站会员”。

已经在知识星球获得永久阅读权的同学，仍可通过原渠道阅读。加入过星球的同学还可以[领取 CGuide 老球友权益](../about-the-author/cguide.md#老球友如何领取权益)。

## 从哪里开始读？

第一次看框架源码，我建议先找一个能跑起来的例子。给自己提一个能用断点验证的问题，跟着一次调用走完，再回头看涉及的类各自负责什么。

- **Dubbo 2.6.x**。调用一个接口方法时，客户端怎么选出服务提供者？先看 [Dubbo 的服务引用与负载均衡](../distributed-system/rpc/dubbo.md)，再从代理对象跟到实际发出请求的位置。
- **Netty 4.x**。同一条连接连续发来两条消息，接收端一次只读到半条怎么办？可以结合[手写 RPC 框架](./handwritten-rpc-framework.md)，观察解码器什么时候会把消息交给下一个 Handler。
- **Spring Boot 2.1**。为什么自己定义了一个 Bean，框架就不再创建默认的那个？先看 [Spring Boot 自动装配原理](../system-design/framework/spring/spring-boot-auto-assembly-principles.md)，再比较添加自定义 Bean 前后的条件匹配结果。

## 内容概览

![《Java 必读源码系列》目录](https://oss.javaguide.cn/xingqiu/image-20220621091832348.png)

阅读时先核对依赖版本。比如跟着 Spring Boot 2.1 的笔记找自动配置入口，换到新版本时，配置文件的位置和加载过程都可能有变化。找不到同名类或方法时，先切回笔记对应的版本跑通示例，再对照自己项目里的实现。
