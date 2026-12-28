import { arraySidebar } from "vuepress-theme-hope";
import { ICONS } from "./constants.js";

export const aboutTheAuthor = arraySidebar([
  {
    text: "个人经历",
    icon: ICONS.EXPERIENCE,
    collapsible: false,
    children: [
      "internet-addiction-teenager",
      "my-college-life",
      "javaguide-100k-star",
      "my-first-year-at-work",
      {
        text: "毕业后在外企的两年",
        link: "my-first-two-years-after-graduation",
      },
      { text: "从 OPC 到远程工作", link: "from-solo-work-to-remote-work" },
    ],
  },
  {
    text: "杂谈",
    icon: ICONS.CHAT,
    collapsible: false,
    children: [
      "writing-technology-blog-six-years",
      "deprecated-java-technologies",
      "my-article-was-stolen-and-made-into-video-and-it-became-popular",
      "dog-that-copies-other-people-essay",
    ],
  },
  {
    text: "项目与会员",
    icon: ICONS.PROJECT,
    collapsible: false,
    children: [
      { text: "AI Coding Guide（AI 编程实战指南）", link: "ai-coding-guide" },
      { text: "CGuide 介绍与会员权益", link: "cguide" },
      { text: "知识星球介绍（历史版）", link: "zhishixingqiu-two-years" },
    ],
  },
]);
