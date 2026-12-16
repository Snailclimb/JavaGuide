---
title: Java AI 框架专题
description: 从 Spring AI 的一次业务请求出发，理解模型交互、检索、会话记忆、工具调用与应用职责，连接 Java 后端与 AI 应用设计。
category: AI
---

假设你已经有一个 `OrderService`，现在要让用户用自然语言查询自己的订单。是直接在 Controller 里调用 `orderService`，还是给查询方法加上 `@Tool`，让模型决定什么时候查？

如果页面上已经选好了订单，每次都要查，直接调用就可以了。如果是一个通用客服窗口，用户有时问退货政策，有时查订单进度，就可以考虑把查订单的方法作为工具提供给模型。两种写法都要检查当前用户能否查看这笔订单。

## 阅读顺序

1. [大模型 API 调用工程实践](../llm-basis/llm-api-engineering.md)：理解请求、流式返回和错误处理。
2. [Spring AI 应用实践：从知识库问答到工具调用](./spring-ai.md)：以售后助手为例，理解 ChatClient、Advisor、Memory、RAG 与工具调用。
3. [AI 应用系统设计](../system-design/ai-application-architecture.md)：把业务权限、任务状态和跨服务协作接入整体链路。

## 常见问题

- [调用 `ChatClient.call()` 就会发出请求吗？](./spring-ai.md#spring-ai-在这次请求里负责什么)
- [Advisor 的执行顺序为什么会影响检索结果？](./spring-ai.md#advisor-顺序为什么会影响结果)
- [ChatMemory 能当完整聊天记录吗？](./spring-ai.md#chatmemory-能当完整聊天记录吗)
- [流式输出时，工具调用会不会阻塞？](./spring-ai.md#流式回答和任务完成有什么区别)

工作流选型与 Spring AI Alibaba Graph 的示例见 [Workflow、Graph 与 Loop](../agent/workflow-graph-loop.md)。该项目与 Spring AI 的 API、版本应分别核对。
