---
title: AI 应用开发知识体系：大模型、Agent、RAG、MCP、Prompt 工程与系统设计
description: AI 应用开发面试与学习路线，面向后端开发者梳理大模型调用、Agent、RAG、Skills、MCP、Prompt 工程、向量数据库、评测和系统设计。
category: AI
tag:
  - AI
  - 大模型
  - AI 应用开发
  - 后端面试
icon: mdi:robot-outline
sitemap:
  changefreq: weekly
  priority: 1
head:
  - - meta
    - name: keywords
      content: AI应用开发,AI应用开发面试,AI工程师面试,大模型,大模型面试,LLM,LLM面试,Agent,Agent面试,RAG,RAG面试,MCP,Prompt工程,向量数据库,AI系统设计,AI编程面试
  - - meta
    - property: og:title
      content: AI 应用开发知识体系：大模型、Agent、RAG、MCP、Prompt 工程与系统设计
  - - meta
    - property: og:description
      content: 从大模型调用、Agent、RAG、MCP、Prompt 工程到评测和系统设计，梳理后端开发者进入 AI 应用开发需要补齐的关键知识。
---

<!-- @include: @small-advertisement.snippet.md -->

假如让你给一个现有的 Java 商城加个智能客服，用户问了下面三个问题。

- **“你们这儿买的耳机，拆封了还能退吗？”** 得查商城的退货规定。可以把相关条款查出来，交给大模型组织回答，这就用到了 [RAG](./rag/rag-basis.md)。
- **“我上周买的那副耳机签收几天了？”** 这得查用户自己的订单。你可以直接调用订单服务，也可以把查询接口封装成[工具](./llm-basis/structured-output-function-calling.md#function-calling-到底调用了什么)，供模型按需选择。
- **“那帮我申请退货吧。”** 这次要往数据库里写数据了。具体退哪笔订单、是否符合退货条件、有没有重复提交，都得由业务系统检查。

**做这样的智能客服，一定要用 Agent 吗？** 如果用户已经选好了订单，退货流程也很明确，用原来的业务代码就可以了。如果要根据查询结果决定接下来查物流、查支付记录，还是请用户补充信息，就可以考虑让 [Agent](./agent/agent-basis.md) 来做这部分判断。

![AIGuide 内容概览，大量配图](https://oss.javaguide.cn/github/aiguide/aiguide-overview.png)

本专栏同时收录在开源项目 [AIGuide](https://github.com/Snailclimb/AIGuide) 中，在线阅读地址为 <https://javaguide.cn/ai/>。

## 适合谁看

- 刚接触大模型，看到 LLM、RAG、MCP 等缩写容易弄混的同学，可以先看 [AI 核心概念总览](./ai-core-concepts.md)。
- 已经做过 Java 后端开发，想给项目接入大模型，可以从 [Spring AI 售后问答示例](./framework/spring-ai.md) 看起。
- 准备面试的同学，可以直接看 [AI 应用开发面试指南](./interview-questions/ai-interview-guide.md) 或 [Agent 项目面试怎么讲？](./interview-questions/agent-project-interview-guide.md)。

## 几个容易踩坑的地方

| 遇到的问题                               | 建议先检查什么？                                                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 模型返回的 JSON 少了个右括号             | [输出有没有被截断？](./llm-basis/llm-operation-mechanism.md#停止条件与截断风险)                                   |
| 知识库里明明有答案，客服却答错了         | [相关条款有没有出现在最终发给模型的请求里？](./system-design/ai-observability.md#rag-返回了错误答案-应该先看哪里) |
| 用户只点了一次退款，后台却收到了两次请求 | [两次调用是在哪一层发起的？用的是同一个幂等键吗？](./system-design/ai-observability.md#退款工具为什么执行了两次)  |
| Agent 改了好几遍代码，测试还是不通过     | [每次修改后，失败的用例和报错有变化吗？](./agent/loop-engineering.md#coding-agent-反复修不好-下一轮还要继续吗)    |

## 建议阅读顺序

1. 先看 [LLM 运行机制](./llm-basis/llm-operation-mechanism.md) 和 [大模型 API 调用](./llm-basis/llm-api-engineering.md)，弄清楚一次请求发了哪些内容，怎么拿到完整的回答。
2. 试着做一个能回答退货政策的客服。先看 [RAG 基础](./rag/rag-basis.md)，再看[文档怎么切分](./rag/rag-document-processing.md)、[检索结果怎么优化](./rag/rag-optimization.md)。
3. 给客服加上查订单的功能。了解 [Function Calling](./llm-basis/structured-output-function-calling.md) 之后，再看 [Agent](./agent/) 如何根据工具返回的结果决定下一步做什么。
4. 用[评测集](./llm-basis/llm-evaluation.md)比较修改前后的回答，结合 [AI 系统设计](./system-design/) 了解权限校验、限流、重试和故障排查。

如果你还在考虑怎么从后端开发转到 AI 应用开发，也可以看看 [Java/Go 开发者 AI 学习路线](../roadmap/java-to-ai-roadmap.md) 和 [后端开发者转型 AI Agent 学习建议](../roadmap/backend-to-ai-agent-roadmap.md)。

## 核心文章

### 面试与复习路线

- [Java/Go 开发者 AI 应用开发与 Agent 学习路线（2026 最新版）](../roadmap/java-to-ai-roadmap.md)：按大模型基础、LLM API、Prompt、RAG、Agent、工程化和项目实战拆解学习路径。
- [后端开发者转型 AI Agent 学习建议（2026 最新版）](../roadmap/backend-to-ai-agent-roadmap.md)：先判断是否适合转型，再看 Java AI 与 Python AI 怎么选、能投什么岗位、应该如何学习。
- [AI 核心概念总览](./ai-core-concepts.md)：按大模型基础、Agent、RAG 和系统设计查阅常用术语。
- [AI 应用开发面试题专题](./interview-questions/)：按大模型基础、AI Agent、RAG 和 AI 系统设计组织复习路线。
- [AI 应用开发面试指南](./interview-questions/ai-interview-guide.md)：以售后问答为例，看同一个项目可以引出哪些问题。
- [大模型基础面试题总结](./interview-questions/llm-interview-questions.md)：覆盖 Token、上下文窗口、采样参数、API 调用、结构化输出和评测体系。
- [AI Agent 面试题总结](./interview-questions/agent-interview-questions.md)：覆盖 Agent Loop、Memory、Prompt、Context、MCP、Skills、Harness Engineering 和工作流。
- [Agent 项目面试怎么讲？](./interview-questions/agent-project-interview-guide.md)：从系统架构、技术选型、效果证据讲到 Badcase 复盘，适合把真实项目整理成完整面试回答。
- [RAG 面试题总结](./interview-questions/rag-interview-questions.md)：覆盖 RAG 基础、向量数据库、文档处理、检索优化、GraphRAG、知识库更新和评测。
- [AI 系统设计面试题总结](./interview-questions/ai-system-design-interview-questions.md)：覆盖生产级 AI 应用架构、模型网关、可观测、评测、安全治理和实时语音 Agent。

### 大模型基础

- [大模型基础专题](./llm-basis/)：从模型运行机制、API 调用、结构化输出到 AI 应用评测，先把调用链路看明白。
- [LLM 运行机制：Token、上下文窗口与采样参数怎么影响输出](./llm-basis/llm-operation-mechanism.md)：学习估算 Token 用量，了解模型如何选出下一个 Token。
- [大模型 API 调用工程实践](./llm-basis/llm-api-engineering.md)：拆解 Prompt 组装、模型网关、流式响应、重试限流和结构化返回。
- [大模型结构化输出详解](./llm-basis/structured-output-function-calling.md)：讲清 JSON Schema、Function Calling、Tool Calling 与 MCP 的底层链路。
- [AI 应用评测体系](./llm-basis/llm-evaluation.md)：覆盖 Golden Set、LLM-as-Judge、RAG/Agent 指标、Trace 回放和线上灰度闭环。

### AI Agent

- [AI Agent 专题](./agent/)：从 Agent 基础概念、Memory、Prompt、Context 到 MCP、Skills 和 Harness Engineering。
- [AI Agent 核心概念](./agent/agent-basis.md)：理解 Agent 和传统编程、Workflow 的区别，以及 Agent Loop、Tools 注册等核心概念。
- [AI Agent 记忆系统](./agent/agent-memory.md)：深入理解短期记忆、长期记忆、记忆生命周期和生产级优化策略。
- [多 Agent 协作系统设计](./agent/multi-agent.md)：讲清什么时候需要多 Agent，以及任务拆分、状态共享、冲突处理和失败恢复如何落地。
- [大模型提示词工程](./agent/prompt-engineering.md)：掌握 Prompt 四要素、常见技巧和 Prompt 注入防护。
- [上下文工程](./agent/context-engineering.md)：理解静态规则编排、动态信息挂载、Token 预算降级和上下文持久化。
- [万字拆解 MCP 协议](./agent/mcp.md)：理解 MCP 的分层架构、核心能力和 MCP Server 生产实践。
- [万字详解 Agent Skills](./agent/skills.md)：理解 Skills 与 Prompt、MCP、Function Calling 的本质区别。
- [Harness Engineering：六层检查框架、上下文管理与工程实践](./agent/harness-engineering.md)：拆解 Model + Harness 的工程化架构和团队实践。
- [AI 工作流中的 Workflow、Graph 与 Loop](./agent/workflow-graph-loop.md)：理解 AI 工作流的节点、边、状态、安全边界和实现方式。
- [Loop Engineering 是什么？为什么说它是新瓶装旧酒？](./agent/loop-engineering.md)：说明代码 Agent 外层循环的触发、上下文、验证、状态和停止条件。

### RAG 检索增强生成

- [RAG 专题](./rag/)：围绕企业知识库问答，梳理文档处理、向量数据库、GraphRAG、检索优化和知识库更新。
- [RAG 基础概念](./rag/rag-basis.md)：理解 RAG 是什么、为什么需要它、核心优势和局限性。
- [RAG 文档处理与切分策略](./rag/rag-document-processing.md)：覆盖文档解析、清洗、结构化、Chunking 和多模态内容处理。
- [RAG 向量索引算法和向量数据库](./rag/rag-vector-store.md)：掌握 HNSW、IVFFLAT 等索引算法和向量数据库选型。
- [RAG 检索优化](./rag/rag-optimization.md)：覆盖 Chunk 策略、Hybrid Search、Query Rewrite、Rerank 和上下文压缩。
- [GraphRAG](./rag/graphrag.md)：理解实体、关系、社区发现、全局检索与局部检索。
- [RAG 知识库文档更新策略](./rag/rag-knowledge-update.md)：掌握增量更新、版本控制、去重和全量重建。
- [RAG 评测](./rag/rag-evaluation.md)：分别检查检索、生成和拒答质量，用固定样本比较版本。
- [Embedding 与 Reranker 选型](./rag/embedding-reranker.md)：筛选候选模型，分别设计对照并解读逐题结果。

### Java AI 框架

- [Java AI 框架专题](./framework/)：了解哪些工作可以交给框架，哪些需要业务代码自己处理。
- [Spring AI 应用实践](./framework/spring-ai.md)：以售后问答为例，说明 ChatClient、Advisor、会话记忆、检索和工具调用。

### AI 系统设计

- [AI 系统设计专题](./system-design/)：从架构、网关、安全、可观测性和实时语音几个方面了解 AI 应用的设计。
- [AI 应用系统设计](./system-design/ai-application-architecture.md)：以一次请求为例，介绍服务如何拆分，什么时候用同步、流式或异步接口。
- [LLM/Agent 安全实战](./system-design/llm-security.md)：覆盖直接与间接 Prompt Injection、工具越权、MCP 授权、敏感数据、代码沙箱、供应链和安全回归。
- [AI 可观测性与 Trace](./system-design/ai-observability.md)：还原模型、检索、工具和异步任务的执行过程。
- [大模型网关详解](./system-design/llm-gateway.md)：理解 LLM Gateway 的多模型路由、fallback、限流配额、成本归因、观测审计和缓存策略。
- [AI 语音技术详解](./system-design/ai-voice.md)：拆解 VAD、ASR、LLM、TTS、流式播放、打断处理和端云混合选型。

## 高频问题

- [为什么 Temperature 设为 0，回答也可能不一样？](./llm-basis/llm-operation-mechanism.md#temperature-的-冒险程度)
- [模型能返回 JSON，为什么还需要 JSON Schema？](./ai-core-concepts.md#结构化输出)
- [Agent 和 Workflow 有什么区别？](./interview-questions/agent-interview-questions.md#agent-基础)
- [Prompt Engineering 和 Context Engineering 有什么区别？](./interview-questions/agent-interview-questions.md#prompt-与-context-engineering)
- [MCP 和 Function Calling 有什么关系？](./agent/mcp.md#mcp、function-calling、agent-到底是什么关系)
- [RAG 答非所问，怎么判断问题出在哪一步？](./interview-questions/rag-interview-questions.md#rag-检索优化)
- [做 RAG 一定要单独部署向量数据库吗？](./interview-questions/rag-interview-questions.md#向量数据库与索引)
- [怎么判断改了 Prompt 之后，回答质量有没有提高？](./interview-questions/llm-interview-questions.md#ai-应用评测)
- [什么时候需要引入大模型网关？](./system-design/llm-gateway.md#你真的需要-llm-gateway-吗)

## 相关专题

- [AI 编程实战指南](../ai-coding/)
- [系统设计](../system-design/)
- [高可用系统知识体系](../high-availability/)
- [高性能系统知识体系](../high-performance/)
- [分布式系统知识体系](../distributed-system/)

<!-- @include: @article-footer.snippet.md -->
