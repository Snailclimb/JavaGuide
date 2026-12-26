import { arraySidebar } from "vuepress-theme-hope";
import { ICONS } from "./constants.js";

export const zhuanlan = arraySidebar([
  { text: "实战项目与面试专栏", link: "" },
  {
    text: "实战项目",
    icon: ICONS.PROJECT,
    collapsible: false,
    children: [
      { text: "多 Agent 股票分析", link: "agent-invest" },
      { text: "AI 全栈开发", link: "dsh-picks" },
      { text: "AI 模拟面试 2.0", link: "interview-guide" },
      {
        text: "手写 Java RPC 框架（AI Agent 增强版）",
        link: "handwritten-rpc-framework",
      },
    ],
  },
  {
    text: "面试专栏",
    icon: ICONS.INTERVIEW,
    collapsible: false,
    children: [
      {
        text: "后端面试系统设计",
        link: "back-end-interview-high-frequency-system-design-and-scenario-questions",
      },
    ],
  },
  {
    text: "原知识星球资料",
    icon: ICONS.BASIC,
    collapsible: false,
    children: [
      { text: "Java 面试指北", link: "java-mian-shi-zhi-bei" },
      { text: "Java 必读源码系列", link: "source-code-reading" },
    ],
  },
  { text: "CGuide 介绍与会员权益", link: "/about-the-author/cguide.html" },
]);
