---
title: AI Agent 专题：Agent Loop、Memory、Prompt、Context、MCP 与 Skills
description: AI Agent 面试与学习路线，涵盖 Agent Loop、Memory、Prompt Engineering、Context Engineering、MCP、Agent Skills、Harness Engineering 和 AI 工作流。
category: AI
tag:
  - AI Agent
  - 大模型
  - AI 应用开发
sidebar: false
---

<!-- @include: @small-advertisement.snippet.md -->

“帮我看看今天早上 `user-service` 的接口为什么这么慢。”

假如你来排查，看到慢 SQL 告警，可能会去查执行计划。假如同一时段频繁发生 Full GC，你大概率会先翻一下 GC 日志。**接下来查什么，得看上一步查到了什么。**

我们也可以让大模型来做这个判断。程序负责查监控、读日志，把结果交给模型，模型再决定下一步怎么查。这就是下面要介绍的 **Agent Loop**。

<!-- markdownlint-configure-file {"MD033":{"allowed_elements":["span"]}} -->
<!-- 保留旧版小节的锚点，兼容已分享的链接。 -->

<span id="适合谁看"></span>

## 建议阅读顺序

第一次接触 Agent，建议先读 [AI Agent 核心概念](./agent-basis.md)，再看 [结构化输出与 Function Calling](../llm-basis/structured-output-function-calling.md) 里的 Java 示例。

拿第一篇里的慢 SQL 查询工具举个例子。**模型返回了 `query_slow_sql` 和一组参数，这时查过慢 SQL 日志了吗？** 还没有。应用程序拿到参数并校验通过之后，才会调用对应的查询工具。

## 核心文章

接下来可以根据自己碰到的问题选读。

| 你遇到的问题                                         | 推荐阅读                                            |
| ---------------------------------------------------- | --------------------------------------------------- |
| 怎么让模型帮忙检查 Java 代码里的循环查库问题？       | [提示词工程](./prompt-engineering.md)               |
| 日志有上万行，要全部发给模型吗？                     | [上下文工程](./context-engineering.md)              |
| 换个会话，怎么让 Agent 记得项目已经升级到 Java 21？  | [Agent 记忆系统](./agent-memory.md)                 |
| 想让 IDE 和自建 Agent 共用一个查询工具，怎么接入？   | [MCP 协议](./mcp.md)                                |
| 每次排查都要粘贴一遍团队的检查清单吗？               | [Agent Skills](./skills.md)                         |
| 排查过程可以灵活调整，审批、通知的顺序怎么固定下来？ | [Workflow、Graph 与 Loop](./workflow-graph-loop.md) |
| 让几个 Agent 分头排查，其中一个超时了怎么办？        | [多 Agent 协作系统设计](./multi-agent.md)           |
| 模型说测试通过了，怎么确认测试真的跑过？             | [Harness Engineering](./harness-engineering.md)     |
| 测试没通过，要不要再让 Agent 改一轮？                | [Loop Engineering](./loop-engineering.md)           |

## 学习重点

这几篇文章里多次提到了 Loop。大家可以结合下面的例子，看看每次重复执行的是哪一部分。

| 层次                  | 负责什么                                                          | 对应文章                                                                |
| --------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 内层 Agent Loop       | 一次任务中反复推理、调用工具、读取结果，直到完成或触发停止条件。  | [Agent 核心概念](./agent-basis.md#什么是-agent-loop)                    |
| 工作流图上的回边      | 按状态和条件返回先前节点，让局部流程继续迭代。                    | [Workflow、Graph 与 Loop](./workflow-graph-loop.md#loop-graph-上的回溯) |
| 外层 Loop Engineering | 把已有循环接到 CI、定时任务和停止条件上，决定何时启动下一轮任务。 | [Loop Engineering](./loop-engineering.md)                               |

<span id="总结"></span>

## 高频问题

- [用工作流也能做条件判断，什么时候需要 Agent？](./agent-basis.md#什么时候用-agent-什么时候用-workflow)
- [长期记忆和 RAG 都可以用向量数据库，有什么区别？](./agent-memory.md#长期记忆和-rag-有什么区别)
- [压缩上下文之后，怎么检查关键信息有没有丢？](./context-engineering.md#上下文压缩后-怎么检查有没有丢信息)
- [有了 Function Calling，为什么还需要 MCP？](./mcp.md#mcp、function-calling、agent-到底是什么关系)
- [怎样评测 Agent 有没有完成任务？](../llm-basis/llm-evaluation.md#agent-应用怎么评测)

更多问题可以参考 [Agent 常见面试题](../interview-questions/agent-interview-questions.md)。

## 相关专题

- [AI 应用开发知识体系](../)
- [大模型基础专题](../llm-basis/)
- [RAG 专题](../rag/)
- [AI 应用开发面试题专题](../interview-questions/)
- [Agent 项目面试怎么讲？](../interview-questions/agent-project-interview-guide.md)

<!-- @include: @article-footer.snippet.md -->
