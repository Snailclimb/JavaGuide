import agentInvest from "../../images/projects/cguide/agent-invest.webp";
import backendSystemDesign from "../../images/projects/cguide/backend-system-design.webp";
import dshPicks from "../../images/projects/cguide/dsh-picks.webp";
import interviewGuide from "../../images/projects/cguide/interview-guide.webp";
import javaRpc from "../../images/projects/cguide/java-rpc-framework.webp";

const githubSource = (repo: string) => ({
  text: "GitHub 源码",
  link: `https://github.com/Snailclimb/${repo}`,
});

export const projects = [
  {
    id: "agent-invest",
    title: "多 Agent 股票分析",
    description:
      "让多个 Agent 并行写报告，看看其中一个超时后，其他任务怎么继续。",
    topics: "Java · 多模型协作 · 超时处理",
    cover: agentInvest,
    color: "#9f4862",
    tutorial: "用 Java 让多个 Agent 分工查资料、写报告，练习处理并行任务超时。",
    secondary: githubSource("agent-invest"),
  },
  {
    id: "dsh-picks",
    title: "AI 全栈开发",
    description: "用 AI 开发插件推荐网站，接入 GitHub 登录，再部署到腾讯云。",
    topics: "Codex · 自动化测试 · 云部署",
    cover: dshPicks,
    color: "#55559d",
    tutorial: "用 Codex 和 Antigravity 做一个插件推荐站，从画原型到部署上线。",
    secondary: githubSource("xg-dsh-picks"),
  },
  {
    id: "interview-guide",
    title: "AI 模拟面试 2.0",
    description: "让 AI 根据简历追问项目细节，再用你的复习笔记生成专项面试题。",
    topics: "简历追问 · 语音面试 · RAG",
    cover: interviewGuide,
    color: "#26756c",
    tutorial: "从解析简历开始，带你用 Spring AI 实现语音面试和知识库问答。",
    secondary: githubSource("interview-guide"),
  },
  {
    id: "java-rpc-framework",
    article: "handwritten-rpc-framework",
    title: "手写 Java RPC 框架",
    edition: "AI Agent 增强版",
    description: "用 Netty 实现远程调用，让 AI 助手通过你写的 RPC 框架查订单。",
    topics: "Netty · 服务发现 · Spring AI",
    cover: javaRpc,
    color: "#246297",
    tutorial: "从一次远程调用开始，用 Java 实现服务发现、请求匹配和超时处理。",
    secondary: githubSource("guide-rpc-framework"),
  },
];

// 面试专栏有独立的阅读入口，不加入首页和 Banner 的实战项目列表。
export const books = [
  ...projects,
  {
    id: "backend-system-design",
    title: "后端面试系统设计",
    cover: backendSystemDesign,
    color: "#355763",
    tutorial:
      "从短链、秒杀和骑手抢单入手，练习拆解需求、比较方案和回答面试追问。",
    secondary: {
      text: "免费试读",
      link: "https://cguide.cn/articles/short-link-system/",
    },
  },
];
