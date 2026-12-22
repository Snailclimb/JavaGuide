---
title: 大模型基础专题：运行机制、API 调用、结构化输出与评测
description: 大模型基础面试与学习路线，涵盖 LLM 运行机制、API 调用工程实践、结构化输出、Function Calling、Tool Calling 和 AI 应用评测。
category: AI
tag:
  - 大模型
  - LLM
  - AI 应用开发
sidebar: false
---

<!-- @include: @small-advertisement.snippet.md -->

假设你给一个工单系统加了自动分类的功能。用户反馈“钱已经扣了，订单还显示待支付”，模型返回了 `{"category":"payment"}`。

这段 JSON 能正常解析，Java 程序就一定能用吗？假设你的 `Category` 枚举里定义了 `PAYMENT`，直接调用 `Category.valueOf("payment")` 就会抛出 `IllegalArgumentException`。

即使改成了 `PAYMENT`，还有个问题。**模型要是把物流问题也归到了支付类，程序能发现吗？** 字段校验查不出这种错误，需要拿一批已经分好类的工单来验证。

## 适合谁看

刚接触大模型的同学可以按下面的顺序阅读。如果你已经调通过 API，想把模型返回的结果用到业务代码中，可以直接看第三篇。

<!-- markdownlint-configure-file {"MD033":{"allowed_elements":["span"]}} -->
<!-- 保留旧版小节的锚点，兼容已分享的链接。 -->

<span id="学习重点"></span>
<span id="核心文章"></span>

## 建议阅读顺序

1. [LLM 运行机制](./llm-operation-mechanism.md)讲的是模型怎么生成回答。看完可以自己算算，一次请求还能放下多少条历史消息。
2. [大模型 API 调用工程实践](./llm-api-engineering.md)介绍如何接收流式响应、处理超时和限流，以及哪些请求可以重试。
3. [大模型结构化输出详解](./structured-output-function-calling.md)以工单分类和订单查询为例，介绍 JSON Schema、结构化输出和工具调用。
4. [AI 应用评测体系](./llm-evaluation.md)介绍如何构建评测集、比较两个版本的回答，并找出改动后反而答错的问题。
5. [大模型怎么选？](./llm-model-selection.md)介绍如何比较模型的回答质量、响应速度和成本，以及为什么用户提问的比例变了，选型结论也会变。

## 高频问题

- [上下文窗口足够大，模型为什么还会漏掉关键信息？](./llm-operation-mechanism.md#上下文溢出的真实表现)
- [流式输出能缩短整次请求的耗时吗？](./llm-api-engineering.md#同步返回和流式返回有什么区别)
- [什么时候用结构化输出，什么时候用工具调用？](./structured-output-function-calling.md#什么时候该用-structured-outputs-什么时候该上工具)
- [Function Calling、MCP 和普通 HTTP 接口有什么关系？](./structured-output-function-calling.md#function-calling、mcp-tool、http-api、agent-skill-是什么关系)
- [怎么评测结构化输出的结果？](./llm-evaluation.md#结构化输出怎么评测)

## 相关专题

- [AI 应用开发知识体系](../)
- [AI Agent 专题](../agent/)
- [RAG 专题](../rag/)
- [AI 应用开发面试题专题](../interview-questions/)

<!-- @include: @article-footer.snippet.md -->
