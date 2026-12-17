import type { SidebarGroupOptions } from "vuepress-theme-hope";

export const go = {
  text: "Go",
  icon: "mdi:language-go",
  collapsible: true,
  prefix: "/go/",
  children: [
    { text: "Go 后端面试指南", link: "" },
    { text: "Go 基础常见面试题", link: "go-basic-questions" },
    { text: "Go 并发编程常见面试题", link: "go-concurrency-questions" },
    { text: "Go 运行时常见面试题", link: "go-runtime-questions" },
    { text: "Go 后端开发常见面试题", link: "go-backend-questions" },
  ],
} satisfies SidebarGroupOptions;
