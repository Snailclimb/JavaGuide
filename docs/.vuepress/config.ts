import { viteBundler } from "@vuepress/bundler-vite";
import { defineUserConfig } from "vuepress";
import { announcementInit } from "./announcement.js";
import { getArticleImageSize } from "./articleImageSizes.js";
import { articleProjects, guideBanners } from "./cguideBanner.js";
import theme from "./theme.js";

export default defineUserConfig({
  dest: "./dist",

  title: "JavaGuide",
  description:
    "JavaGuide 是一份免费开源的 Java面试指南与后端 + AI 全栈学习指南，系统覆盖 Java、Go、Python、计算机基础、数据库、分布式、高并发、系统设计、前端开发、AI 应用开发和 AI 编程，适合校招、社招、跳槽面试及全栈开发能力提升。",
  lang: "zh-CN",

  head: [
    // meta
    ["meta", { name: "robots", content: "all" }],
    ["meta", { name: "author", content: "Guide" }],
    // [
    //   "meta",
    //   {
    //     name: "keywords",
    //     content:
    //       "JavaGuide, 后端面试, 后端开发, Java面试, Java基础, 并发编程, JVM, 数据库, MySQL, Redis, Spring, 分布式, 高并发, 高性能, 高可用, 系统设计, 消息队列, 缓存, 计算机网络, Linux",
    //   },
    // ],
    // [
    //   "meta",
    //   {
    //     name: "description",
    //     content:
    //       "JavaGuide 是一份面向后端开发/后端面试的学习与复习指南，覆盖 Java、数据库/MySQL、Redis、分布式、高并发、高可用、系统设计等核心知识。",
    //   },
    // ],
    ["meta", { name: "apple-mobile-web-app-capable", content: "yes" }],
    ["script", {}, announcementInit],
    // 添加百度统计 - 异步加载避免阻塞渲染
    [
      "script",
      { defer: true },
      `var _hmt = _hmt || [];
        (function() {
          var hm = document.createElement("script");
          hm.src = "https://hm.baidu.com/hm.js?5dd2e8c97962d57b7b8fea1737c01743";
          hm.async = true;
          var s = document.getElementsByTagName("script")[0]; 
          s.parentNode.insertBefore(hm, s);
        })();`,
    ],
  ],

  bundler: viteBundler({
    viteOptions: {
      css: {
        preprocessorOptions: {
          scss: {
            silenceDeprecations: ["if-function"],
          },
        },
      },
    },
  }),

  theme,

  extendsMarkdown(md) {
    md.core.ruler.before("block", "cguide-migration-notice", (state) => {
      const { filePathRelative: page, frontmatter } = state.env;
      if (state.inlineMode || !page) return;

      // 保留历史链接和原文，但不再通过文章列表、星标或站点地图推荐旧页。
      if (page === "about-the-author/zhishixingqiu-two-years.md") {
        state.env.frontmatter = {
          ...frontmatter,
          article: false,
          star: false,
          sitemap: false,
        };
        // 仅在渲染时替换两处活动内容，保留下一个标题和“如何加入”的原锚点。
        const content = state.src.replace(
          /^目前星球正在做活动，.*(?:\r?\n(?!#).*)*/gm,
          "<CGuideMigrationNotice links-only />\n",
        );
        state.src = `<script setup>
import CGuideMigrationNotice from "@source/.vuepress/components/CGuideMigrationNotice.vue";
</script>

<CGuideMigrationNotice />

${content}`;
      }
    });

    md.core.ruler.after("block", "cguide-banner", (state) => {
      const { filePathRelative: page, frontmatter } = state.env;
      if (state.inlineMode || !page) return;

      const layout = guideBanners[page];
      const project = articleProjects[page];
      if (
        (!layout && !project) ||
        frontmatter?.cguideBanner === false ||
        frontmatter?.home ||
        /<CGuide(?:Banner|BookCard|Projects)\b/.test(state.src)
      )
        return;

      // 用解析后的一级章节定位导语末尾，避免误匹配代码块中的 Markdown 示例。
      const position = project
        ? 0
        : state.tokens.findIndex(
            (token) =>
              token.type === "heading_open" &&
              token.tag === "h2" &&
              token.level === 0,
          );
      if (position < 0) return;

      const banner = new state.Token("html_block", "", 0);
      banner.block = true;
      banner.content = project
        ? `<CGuideBanner compact project-id="${project}" />\n`
        : layout === "compact"
          ? "<CGuideBanner compact />\n"
          : "<CGuideBanner />\n";
      state.tokens.splice(position, 0, banner);
    });

    // 在打包前按原始路径识别配图，兼容内联为 data URI 的 SVG。
    const image = md.renderer.rules.image!;
    md.renderer.rules.image = (tokens, index, options, env, renderer) => {
      const token = tokens[index];
      const page = env?.filePathRelative ?? "";
      const src = token.attrGet("src") ?? "";
      if (
        /^go\/[^/]+\.md$/.test(page) &&
        /^\.\/images\/[a-z0-9-]+\.svg$/.test(src)
      ) {
        token.attrJoin("class", "go-diagram");
      }

      if (!token.attrGet("width") && !token.attrGet("height")) {
        const size = getArticleImageSize(page, src);
        if (size) {
          const [width, height, preview] = size;
          token.attrJoin("class", "article-figure");
          if (preview === "scroll") {
            token.attrJoin("class", "scrollable-figure");
          }
          token.attrSet("width", String(width));
          token.attrSet("height", String(height));
        }
      }
      return image(tokens, index, options, env, renderer);
    };
  },

  pagePatterns: [
    "**/*.md",
    "!**/*.snippet.md",
    "!**/TODO.md",
    "!.vuepress",
    "!node_modules",
  ],

  shouldPrefetch: false,
  shouldPreload: false,
});
