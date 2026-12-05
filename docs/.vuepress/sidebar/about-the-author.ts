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
      "feelings-after-one-month-of-induction-training",
      "feelings-of-half-a-year-from-graduation-to-entry",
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
      "zhishixingqiu-two-years",
    ],
  },
]);
