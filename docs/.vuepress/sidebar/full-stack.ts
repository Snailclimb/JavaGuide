import { arraySidebar } from "vuepress-theme-hope";
import { ICONS } from "./constants.js";

// 这篇文章归入全栈开发，保留原有的面试准备链接。
export const interactionArticle =
  "/interview-preparation/frontend-backend-interaction-interview-questions";

export const fullStack = arraySidebar([
  {
    text: "全栈开发",
    icon: ICONS.CODE,
    prefix: "/full-stack/",
    children: [
      { text: "全栈开发实战导读", link: "" },
      { text: "⭐前端技术栈怎么选？", link: "frontend-stack-selection" },
      {
        text: "读懂 JavaScript 和 TypeScript",
        link: "javascript-typescript-for-backend",
      },
      { text: "如何看懂 Vue 和 React 项目？", link: "vue-react-for-backend" },
      { text: "⭐前后端交互常见面试题", link: interactionArticle },
      { text: "接口如何保证向后兼容？", link: "spring-dto-compatibility" },
      { text: "⭐AI 生成的测试有效吗？", link: "ai-generated-tests" },
      {
        text: "前后端分离项目部署常见问题",
        link: "frontend-backend-deployment",
      },
      {
        text: "接口很快，为什么页面加载慢？",
        link: "frontend-backend-performance",
      },
    ],
  },
]);
