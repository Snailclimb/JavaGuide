---
title: AI 应用框架专题
description: Java 和 Python 开发者如何选择 AI 应用框架？从模型调用、知识库问答到 Agent 和工作流，了解 Spring AI、LangChain4j、LangChain、LangGraph 等框架的核心概念与工作原理。
category: AI
---

Java 和 Python 生态里有不少 AI 应用框架。Spring AI、LangChain4j 和 LangChain 都支持模型调用、会话记忆和工具调用，写起代码来却有不少差别。

这个专题主要介绍这些框架的核心概念和工作原理。除了比较同一类功能在 Java 和 Python 里怎么实现，还会讲到哪些场景适合直接用模型 SDK，什么时候值得引入 Agent 和工作流。

## 阅读顺序

刚接触 AI 应用开发，可以先读 [AI 应用框架核心概念与选型](./ai-framework-selection.md)，了解模型 SDK、应用框架、Agent 和工作流分别解决什么问题。每篇文章都可以独立阅读，也可以按开发语言和手头要解决的问题选读。

### Java 开发者从哪篇开始？

- [Spring AI](./spring-ai.md) 适合熟悉 Spring Boot 的同学。先看 `ChatClient` 如何组织一次模型请求，再看 Advisor 如何接入会话记忆、检索和工具调用。
- [LangChain4j](./langchain4j.md) 从一个 Java 接口讲起，看看 AI Services 如何通过动态代理把方法参数变成消息，再把模型回复转换成方法的返回值。
- [Spring AI Alibaba](./spring-ai-alibaba.md) 介绍 Agent 和图编排的分工。需要多个 Agent 并行处理任务、合并结果或中途等待用户确认，可以重点看这篇。
- [AgentScope Java](./agentscope-java.md) 介绍 `ReActAgent` 的执行过程，解释同一个 Agent 如何服务多个会话，以及程序怎样跟踪和中断其中一次调用。

### Python 开发者从哪篇开始？

- [LangChain](./langchain.md) 介绍提示词模板、模型和输出解析器如何组合成 Chain，以及 Agent 如何根据工具结果决定下一步做什么。
- [LangGraph](./langgraph.md) 适合想自己控制任务执行过程的同学。重点看节点如何读写状态、并行结果怎么合并，以及任务失败后从哪里继续。
- [LlamaIndex](./llamaindex.md) 从文档加载和索引构建讲到检索、答案合成和原文引用。主要做知识库问答，可以先读这篇。
- [OpenAI Agents SDK](./openai-agents-sdk.md) 讲解 `Runner` 的执行循环、Agent 之间的任务移交，以及如何在审批后恢复运行。

## 常见问题

- [模型 SDK 和 AI 应用框架有什么区别？](./ai-framework-selection.md#模型-sdk-和-ai-应用框架有什么区别)
- [Spring AI 的 Advisor 顺序为什么会影响检索结果？](./spring-ai.md#advisor-顺序为什么会影响结果)
- [LangChain4j 的接口没有实现类，方法由谁执行？](./langchain4j.md#没有写实现类-接口的方法是谁执行的)
- [Spring AI Alibaba 的两个 Agent 都执行了，为什么少了一份答复？](./spring-ai-alibaba.md#两个-agent-都执行了-为什么少了一份答复)
- [AgentScope Java 怎么中断指定的那次调用？](./agentscope-java.md#怎样找到要停止的那次调用)
- [用 LangChain 给模型绑定了工具，函数就会执行吗？](./langchain.md#模型返回了工具名-函数就执行了吗)
- [LlamaIndex 只检索了两个节点，为什么回答里有三条引用？](./llamaindex.md#只检索了两个节点-怎么会有三条引用)
- [Agent 之间移交任务和把另一个 Agent 当作工具有什么区别？](./openai-agents-sdk.md#handoff-和把-agent-当作工具有什么区别)
- [LangGraph 怎么保存进度、暂停和恢复任务？](./langgraph.md#langgraph-怎么保存进度、暂停和恢复任务)

## 相关专题

- [大模型 API 调用工程实践](../llm-basis/llm-api-engineering.md)
- [AI Agent 核心概念](../agent/agent-basis.md)
- [AI 工作流中的 Workflow、Graph 与 Loop](../agent/workflow-graph-loop.md)
- [AI 应用系统设计](../system-design/ai-application-architecture.md)
