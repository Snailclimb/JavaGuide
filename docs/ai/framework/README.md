---
title: AI 应用框架专题
description: Java 和 Python 开发者如何选择 AI 应用框架？从模型调用、知识库问答到 Agent 和工作流，了解 Spring AI、LangChain4j、LangChain、LangGraph 等框架的核心概念与工作原理。
category: AI
---

Spring AI、LangChain4j 和 LangChain 都支持工具调用。同样给模型提供一个查单工具，为什么有的接口只返回一条工具调用请求，有的却已经查完订单，连回答都生成了？

这个专题从 Java 和 Python 开发者常用的接口讲起，顺着一次请求，看看框架怎样组织消息、检索资料、执行工具，以及任务中断后如何继续。

## 阅读顺序

刚接触 AI 应用开发，建议先读 [AI 应用框架核心概念与选型](./ai-framework-selection.md)，弄清楚模型 SDK、应用框架、Agent 和工作流各自解决什么问题。已经在用其中一个框架，也可以直接选读相应的文章。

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

有几个问题，把不同框架的执行过程放在一起看更容易理解。

- **查一次订单，模型调用两次，知识库要查几次？** 对照 [Spring AI 的 Advisor 顺序](./spring-ai.md#为什么用户只问了一次-向量库却查了两次)和 [LangChain4j 的检索增强](./langchain4j.md#工具执行完-还要再检索一次吗)，看看检索发生在工具循环的哪一步。
- **同样返回一个字典，为什么有时多了一条消息，有时更新了状态字段？** 对照 [LangChain 的工具返回值](./langchain.md#工具返回的字典会自动写入-agent-的状态吗)和 [LangGraph 的节点返回值](./langgraph.md#node-要把整个-state-返回吗)。
- **同一批工具里只有一个要审批，其他工具执行了吗？** 对照 [Spring AI Alibaba 的工具节点](./spring-ai-alibaba.md#只拦了提交申请-为什么连发票都没查)和 [OpenAI Agents SDK 的函数工具](./openai-agents-sdk.md#同一轮还有一个工具不用审批-它执行了吗)。

### 按问题查找文章

- [模型 SDK 和 AI 应用框架有什么区别？](./ai-framework-selection.md#模型-sdk-和-ai-应用框架有什么区别)
- [Spring AI 把检索移到工具循环外，为什么会影响会话记忆？](./spring-ai.md#把检索移到工具循环外-旧规定怎么也跟着回来了)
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
