import { navbar } from "vuepress-theme-hope";
import { interactionArticle } from "./sidebar/full-stack.js";
import { languageLinks } from "./sidebar/languages.js";

export default navbar([
  { text: "后端开发", icon: "mdi:server", link: "/home.md" },
  {
    text: "编程语言",
    icon: "mdi:code-tags",
    children: languageLinks,
  },
  { text: "计算机基础", icon: "mdi:desktop-classic", link: "/cs-basics/" },
  {
    text: "全栈开发",
    icon: "mdi:layers-outline",
    link: "/full-stack/",
    activeMatch: `^(?:/full-stack/|${interactionArticle}\\.html$)`,
  },
  {
    text: "AI 专题",
    icon: "mdi:robot-outline",
    children: [
      { text: "AI 应用开发", icon: "mdi:robot-outline", link: "/ai/" },
      { text: "AI 编程", icon: "mdi:code-tags", link: "/ai-coding/" },
    ],
  },
  {
    text: "更多",
    icon: "mdi:dots-horizontal",
    children: [
      { text: "学习路线", icon: "mdi:map-outline", link: "/roadmap/" },
      { text: "开源项目", icon: "mdi:github", link: "/open-source-project/" },
      {
        text: "技术书籍",
        icon: "mdi:book-open-page-variant-outline",
        link: "/books/",
      },
      {
        text: "程序人生",
        icon: "mdi:code-tags",
        link: "/high-quality-technical-articles/",
      },
      {
        text: "面试突击",
        icon: "mdi:briefcase-outline",
        link: "https://interview.javaguide.cn/home.html",
      },
      {
        text: "更新历史",
        icon: "mdi:history",
        link: "/timeline/",
      },
    ],
  },
]);
