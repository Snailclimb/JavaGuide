import type { SidebarGroupOptions } from "vuepress-theme-hope";

export const python = {
  text: "Python",
  icon: "mdi:language-python",
  collapsible: true,
  prefix: "/python/",
  children: [
    { text: "Python 后端面试指南", link: "" },
    { text: "Python 基础常见面试题", link: "python-basic-questions" },
    { text: "Python 并发编程常见面试题", link: "python-concurrency-questions" },
    { text: "Python 运行时常见面试题", link: "python-runtime-questions" },
    { text: "Python 后端开发常见面试题", link: "python-backend-questions" },
  ],
} satisfies SidebarGroupOptions;
