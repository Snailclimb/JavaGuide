---
title: RAG 专题：文档处理、向量数据库、GraphRAG、检索优化与知识库更新
description: RAG 面试与检索增强生成学习路线，涵盖文档处理、向量数据库、GraphRAG、检索优化、知识库更新和 RAG 评测。
category: AI
tag:
  - RAG
  - 向量数据库
  - AI 应用开发
sidebar: false
---

<!-- @include: @small-advertisement.snippet.md -->

假设你给公司做了一个知识库问答系统。用户问“申请年假要提前多久？”，系统答“提前 3 个工作日”，还附上了《员工手册》的链接。

点开一看，手册上明明写的是“提前 2 个工作日”。是知识库里还留着旧版手册，还是大模型看到了新规定却答错了？这个问题就涉及 RAG（检索增强生成）中的检索、更新和生成几个环节。

## 适合谁看

- 正在学习或落地 RAG 知识库问答的开发者。
- 做过“文档切块 + 向量检索”Demo，但对召回质量、文档更新、一致性和评测不熟的工程师。
- 准备 RAG、向量数据库、GraphRAG、企业知识库相关面试题的同学。

## 学习重点

学习 RAG 时，建议大家找一份自己熟悉的文档，带着下面三个问题动手试一下。

1. **资料怎么存？** 把一张表格拆成两块，第二块还能看出每一列的含义吗？
2. **资料怎么查？** 搜“钱什么时候退回来”，能找到“退款到账时间”这一节吗？
3. **答案怎么验证？** 手册更新后，同样的问题再问一遍，引用的还是旧版本吗？

## 建议阅读顺序

初次接触 RAG，建议先看基础概念、文档处理和向量检索三篇，了解一次问答的完整过程。能返回答案之后，先用几道题分别评测检索和生成的效果，再根据结果决定怎么优化。

如果正在准备面试，可以直接看 [RAG 常见面试题](../interview-questions/rag-interview-questions.md)，遇到不熟悉的问题再回来查。

## 核心文章

1. [RAG 基础概念](./rag-basis.md)讲解检索和生成的工作原理，并通过二维向量演示相似度的计算过程。
2. [RAG 文档处理与切分策略](./rag-document-processing.md)介绍如何保留标题、表头和上下文。
3. [向量索引算法和向量数据库](./rag-vector-store.md)对比 HNSW 和 IVFFLAT，并给出 pgvector 的 SQL 示例。
4. [RAG 评测](./rag-evaluation.md)用一份产品手册说明如何计算 Hit@K、Evidence Recall@K 和 MRR@K。
5. [RAG 优化](./rag-optimization.md)介绍如何排查召回、重排、上下文和生成中的问题。
6. [Embedding 与 Reranker 怎么选？](./embedding-reranker.md)以线程池的拒绝策略为例，分别比较两类模型的效果。
7. [RAG 知识库文档更新策略](./rag-knowledge-update.md)介绍增量同步、版本切换、幂等和回滚。
8. [GraphRAG](./graphrag.md)介绍怎样根据实体和关系查找分散在多篇文档中的信息。

## 高频问题

- [为什么用了 RAG 还是会答错？该怎么排查？](./rag-optimization.md#一套可落地的排查路径)
- [Chunk 切大一些好还是切小一些好？](./rag-document-processing.md#如何选择合适的-chunking-策略)
- [向量检索和关键词检索分别适合什么场景？](./rag-optimization.md#hybrid-search-适合哪些查询)
- [什么时候值得引入重排模型？](./embedding-reranker.md#如何单独比较-reranker)
- [GraphRAG 和传统向量 RAG 有什么区别？](./graphrag.md#graphrag-和传统向量-rag-的区别)
- [文档修改后，如何避免同时查到新旧版本？](./rag-knowledge-update.md#修改文档)
- [检索命中率很高，就说明找到了回答问题需要的全部资料吗？](./rag-evaluation.md#检索质量怎么评)

## 相关专题

- [AI 应用开发知识体系](../)
- [大模型基础专题](../llm-basis/)
- [AI Agent 专题](../agent/)
- [AI 应用开发面试题专题](../interview-questions/)

<!-- @include: @article-footer.snippet.md -->
