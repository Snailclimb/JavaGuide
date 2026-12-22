import { arraySidebar } from "vuepress-theme-hope";
import { ICONS } from "./constants.js";

export const ai = arraySidebar([
  {
    text: "入门总览",
    icon: ICONS.BASIC,
    children: [{ text: "⭐️AI 核心概念总览", link: "ai-core-concepts" }],
  },
  {
    text: "面试题",
    icon: ICONS.INTERVIEW,
    prefix: "interview-questions/",
    children: [
      { text: "⭐️AI 应用开发面试指南", link: "ai-interview-guide" },
      { text: "大模型基础面试题总结", link: "llm-interview-questions" },
      { text: "AI Agent 面试题总结", link: "agent-interview-questions" },
      { text: "Agent 项目面试实战", link: "agent-project-interview-guide" },
      { text: "RAG 面试题总结", link: "rag-interview-questions" },
      {
        text: "AI 系统设计面试题总结",
        link: "ai-system-design-interview-questions",
      },
    ],
  },
  {
    text: "大模型基础",
    icon: ICONS.MACHINE_LEARNING,
    prefix: "llm-basis/",
    children: [
      { text: "万字拆解 LLM 运行机制", link: "llm-operation-mechanism" },
      { text: "大模型 API 调用工程实践", link: "llm-api-engineering" },
      {
        text: "大模型结构化输出详解",
        link: "structured-output-function-calling",
      },
      { text: "AI 应用评测体系", link: "llm-evaluation" },
      { text: "大模型怎么选？", link: "llm-model-selection" },
    ],
  },
  {
    text: "AI Agent",
    icon: ICONS.CHAT,
    prefix: "agent/",
    children: [
      { text: "⭐️AI Agent 核心概念详解", link: "agent-basis" },
      { text: "⭐️AI Agent 记忆系统详解", link: "agent-memory" },
      { text: "多 Agent 协作系统设计", link: "multi-agent" },
      { text: "提示词工程实战指南", link: "prompt-engineering" },
      { text: "上下文工程实战指南", link: "context-engineering" },
      { text: "万字详解 Agent Skills", link: "skills" },
      { text: "万字拆解 MCP 协议", link: "mcp" },
      { text: "Harness Engineering 详解", link: "harness-engineering" },
      { text: "AI 工作流详解", link: "workflow-graph-loop" },
      { text: "Loop Engineering 详解", link: "loop-engineering" },
    ],
  },
  {
    text: "RAG",
    icon: ICONS.SEARCH,
    prefix: "rag/",
    children: [
      { text: "⭐️RAG 基础概念详解", link: "rag-basis" },
      {
        text: "RAG 文档处理与切分策略",
        link: "rag-document-processing",
      },
      {
        text: "⭐️RAG 向量索引算法和向量数据库",
        link: "rag-vector-store",
      },
      {
        text: "RAG 知识库文档更新策略",
        link: "rag-knowledge-update",
      },
      { text: "GraphRAG 详解", link: "graphrag" },
      { text: "RAG 检索优化", link: "rag-optimization" },
      { text: "RAG 评测与线上可观测性", link: "rag-evaluation" },
      { text: "Embedding 与 Reranker 选型", link: "embedding-reranker" },
    ],
  },
  {
    text: "Java AI 框架",
    icon: ICONS.DESIGN,
    prefix: "framework/",
    children: [
      { text: "Java AI 框架专题", link: "" },
      { text: "Spring AI 应用实践", link: "spring-ai" },
    ],
  },
  {
    text: "AI 系统设计",
    icon: ICONS.DESIGN,
    prefix: "system-design/",
    children: [
      {
        text: "AI 应用系统设计",
        link: "ai-application-architecture",
      },
      { text: "LLM/Agent 安全实战", link: "llm-security" },
      { text: "大模型网关详解", link: "llm-gateway" },
      { text: "AI 可观测性与 Trace", link: "ai-observability" },
      { text: "AI 语音技术详解", link: "ai-voice" },
    ],
  },
]);
