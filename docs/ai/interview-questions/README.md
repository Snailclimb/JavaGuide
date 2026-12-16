---
title: AI 应用开发面试题专题
description: AI 应用开发面试题与复习路线，围绕大模型基础、AI Agent、RAG、AI 系统设计梳理常见追问，适合 AI 工程师和后端转 AI 岗位。
category: AI
tag:
  - AI
  - AI 面试
  - 后端面试
sidebar: false
---

<!-- @include: @small-advertisement.snippet.md -->

同样是“检索不到答案”，有可能是文档压根儿没入库，也有可能是正确的段落排在第 6 名，程序只取了前 5 名。面试时如果只说“我们加了重排”，面试官可能还会问你是怎么确定问题出在排序上的。

我建议大家复习的时候，先试着自己回答，再对照文中的例子，看看哪一步还没弄明白。

<!-- markdownlint-configure-file {"MD033":{"allowed_elements":["span"]}} -->
<!-- 保留旧版小节的锚点，兼容已分享的链接。 -->

<span id="适合谁看"></span>
<span id="学习重点"></span>

## 建议阅读顺序

如果还没想好从哪儿开始，可以先看 [AI 应用开发面试指南](./ai-interview-guide.md)。下面四篇按知识点整理了常见面试题，每组都有例题解答、相关问题和详细文章。

<span id="核心文章"></span>
<span id="高频问题"></span>

| 专题                                                               | 可以先试着回答这道题                                                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| [大模型基础面试题总结](./llm-interview-questions.md)               | [Temperature 设成 0 就能保证输出一致吗？](./llm-interview-questions.md#temperature-设成-0-就能保证输出一致吗)                      |
| [RAG 面试题总结](./rag-interview-questions.md)                     | [召回率低，加一个 Reranker 有用吗？](./rag-interview-questions.md#召回率低-加一个-reranker-有用吗)                                 |
| [AI Agent 面试题总结](./agent-interview-questions.md)              | [把所有聊天记录都存下来，Agent 就有记忆了吗？](./agent-interview-questions.md#把所有聊天记录都存下来-agent-就有记忆了吗)           |
| [AI 系统设计面试题总结](./ai-system-design-interview-questions.md) | [模型说工单已创建，数据库里却没有，怎么排查？](./ai-system-design-interview-questions.md#模型说工单已创建-数据库里却没有-怎么排查) |

## 项目面试怎么准备？

比如简历里写了“负责知识库检索优化”，你能找出一条优化前答错、优化后答对的问题吗？当时查到了哪些文档？哪一条是正确的？改完之后，它排到了第几名？其他问题的答案有没有变差？

如果项目还没上线，拿自己的测试集和运行记录来讲也可以。[Agent 项目面试怎么讲？](./agent-project-interview-guide.md) 以售后工单为例，介绍如何准备项目介绍、技术选型和故障复盘。

## 相关专题

- [AI 应用开发知识体系](../)
- [大模型基础专题](../llm-basis/)
- [AI Agent 专题](../agent/)
- [RAG 专题](../rag/)
- [AI 系统设计专题](../system-design/)

<!-- @include: @article-footer.snippet.md -->
