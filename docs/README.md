---
home: true
icon: "mdi:home-outline"
title: JavaGuide（Java面试指南 & 后端 + AI 全栈开发）
description: JavaGuide 是一份免费开源的 Java面试指南与后端 + AI 全栈学习指南，系统覆盖 Java、Go、Python、计算机基础、数据库、分布式、高并发、系统设计、前端开发、AI 应用开发和 AI 编程，适合校招、社招、跳槽面试及全栈开发能力提升。
heroImage: /logo.svg
heroText: JavaGuide
tagline: 从 Java 面试到后端 + AI 全栈开发，覆盖 Java、Go、Python、计算机基础、数据库、分布式、高并发、系统设计、AI 应用开发和 AI 编程。
sitemap:
  changefreq: weekly
  priority: 0.9
head:
  - - meta
    - name: keywords
      content: JavaGuide,Java面试,Java面试指南,Java八股文,后端面试,后端开发,Go面试,Python面试,全栈开发,计算机基础,数据库面试,MySQL面试,Redis面试,分布式,高并发,高性能,高可用,系统设计,消息队列,缓存,计算机网络,Linux,AI面试,AI应用开发,AI编程,AI Agent开发,Agent,RAG,MCP,LLM
  - - meta
    - property: og:image
      content: https://javaguide.cn/logo.png
actions:
  - text: 开始阅读
    link: /home.md
    type: primary
  - text: 知识星球
    link: /about-the-author/zhishixingqiu-two-years.md
    type: default
footer: |-
  <a href="https://beian.miit.gov.cn/" target="_blank">鄂ICP备2020015769号-1</a> | 主题: <a href="https://theme-hope.vuejs.press/" target="_blank">VuePress Theme Hope</a>
---

<!-- markdownlint-disable MD033 -->

## 核心入口

- **后端面试主线**：[后端面试指南](./home.md)（⭐网站核心）：系统整理 Java 面试八股文和后端高频面试题，覆盖 Java 基础、集合、并发、JVM、Spring、MySQL、Redis、分布式、高并发、高可用和系统设计。
- **Go 后端**：[Go 面试指南](./go/)从切片和 map 讲到并发编程与运行时，再结合 Gin 下单接口，练习排查请求超时、事务和连接池问题。
- **[Python 后端面试指南](./python/)** 整理了 65 道面试题，从字典的浅拷贝讲到 asyncio 的超时与取消、CPython 的内存管理，再结合 FastAPI 的文件下载接口排查数据库连接池耗尽的问题。
- **计算机基础**：[计算机基础面试指南](./cs-basics/)：系统梳理计算机网络、操作系统、数据结构与算法等后端面试底层基础，适合补齐基础短板。
- **[全栈开发实战](./full-stack/)** 从“Vue 和 React 怎么选”讲起，再结合用户列表、订单导出等例子，介绍怎么检查 AI 写的页面、排查联调和部署问题。
- **AI 应用开发**：[AI 应用开发面试指南](./ai/)（⭐新增）：面向后端开发者梳理大模型基础、Prompt、Agent、RAG、MCP、LLM API 工程和 AI 系统设计等高频知识；如果想系统学习，可以配合 [AI 应用开发与 Agent 学习路线（2026 最新版）](./roadmap/java-to-ai-roadmap.md) 和 [后端转 AI Agent 学习建议（2026 最新版）](./roadmap/backend-to-ai-agent-roadmap.md)。
- **AI 编程实战**：[AI 编程实践指南](./ai-coding/)（⭐新增）：聚焦 Claude Code、Codex、AI IDE、CLI Agent、上下文管理和 AI 辅助开发工作流，帮助你把 AI 真正用进日常编码。
- **学习路线**：[学习路线合集（2026 最新版）](./roadmap/)：整理 Java 后端、AI 应用开发、AI Agent 和全栈开发等方向的系统学习建议。
- **延伸资料**：
  - [《Java 面试指北》](https://javaguide.cn/zhuanlan/java-mian-shi-zhi-bei.html)：四年打磨，和 JavaGuide 开源版的内容互补，带你从零开始系统准备后端面试！
  - [《后端面试高频系统设计&场景题》](https://javaguide.cn/zhuanlan/back-end-interview-high-frequency-system-design-and-scenario-questions.html)：30+ 道高频系统设计和场景面试，助你应对当下中大厂面试趋势。

## 我的其他项目和产品

<div class="home-projects">

### 开源项目

- [<img src="./images/projects/interview-guide.svg" width="42" height="42" alt="" /> InterviewGuide](https://github.com/Snailclimb/interview-guide) AI 智能面试辅助平台实战项目。[配套教程](https://javaguide.cn/zhuanlan/interview-guide.html)
- [<img src="./images/projects/aiguide.svg" width="42" height="42" alt="" /> AIGuide](https://github.com/Snailclimb/AIGuide) AI 应用开发、AI 编程实战与面试指南。
- [<img src="./images/projects/xg-tech-diagrams.svg" width="42" height="42" alt="" /> xg-tech-diagrams](https://github.com/Snailclimb/xg-tech-diagrams) 为技术文章生成插画、draw.io 流程图和 SVG。[配图风格库](https://draw.javaguide.cn/)
- [<img src="./images/projects/xg-dev-skills.svg" width="42" height="42" alt="" /> xg-dev-skills](https://github.com/Snailclimb/xg-dev-skills) AI 编程开发 Skills，帮你查 Bug、评审代码、设计方案。

### 实用工具

- [<img src="./images/projects/dshnav.png" width="42" height="42" alt="" /> DeepSeek Harness 插件导航](https://dshnav.com/) 按用途查找插件，对比运行环境和安装条件。
- [<img class="focus-logo" src="./images/projects/xg-focus.svg" width="42" height="42" alt="" /> XG Focus](https://github.com/Snailclimb/xg-focus) Mac 番茄钟，定时提醒你休息、放松眼睛。

</div>

想了解我的故事，欢迎来逛逛[小 G 的宇宙](https://me.javaguide.cn/)。

## 关于 JavaGuide

JavaGuide 最初是一份 Java 面试指南，后来逐步加入了 Go 和 Python 后端面试题、全栈开发实战、AI 应用开发和 AI 编程等内容。

截至 2026 年 12 月 17 日，JavaGuide 自 2018 年开源以来已有 **666 位贡献者** 参与维护，累计提交 **6,417 次**。[GitHub 仓库](https://github.com/Snailclimb/JavaGuide)已有 **46,058 个 Fork**，仍有 [19 个 Issue](https://github.com/Snailclimb/JavaGuide/issues) 和 [4 个 PR](https://github.com/Snailclimb/JavaGuide/pulls) 处于开放状态。

网站内容覆盖：

- **后端面试**：Java、Go、Python、计算机基础、MySQL、Redis、分布式、高并发、系统设计等核心知识。
- **全栈开发**：用 TypeScript、Vue 和 React 写页面，联调后端接口，测试和部署应用。
- **AI 应用开发**：大模型（LLM）基础、Agent 智能体、RAG 检索增强生成、MCP 协议等前沿技术。
- **AI 编程**：用 Claude Code、Codex 等工具读代码、排查问题和编写测试。

真心希望能够把这个项目做好，真正能够帮助到有需要的朋友！

如果觉得 JavaGuide 的内容对你有帮助的话，还请点个免费的 Star（绝不强制点 Star，觉得内容不错有收获再点赞就好），这是对我最大的鼓励，感谢各位一路同行，共勉！传送门：[GitHub](https://github.com/Snailclimb/JavaGuide) | [Gitee](https://gitee.com/SnailClimb/JavaGuide)。

- [项目介绍](./javaguide/intro.md)（JavaGuide 的诞生）
- [贡献指南](./javaguide/contribution-guideline.md)（期待你的贡献，奖励丰富）
- [常见问题](./javaguide/faq.md)（统一回复大家的一些疑问）

## PDF 版本 & 微信联系

- 如果你更喜欢 **PDF**（比如通勤/离线阅读/打印学习），扫描下方二维码，后台回复“**PDF**”即可获取最新版（持续更新，详细介绍见：**[2026 最新后端面试 PDF 资料](./interview-preparation/pdf-interview-javaguide.md)**）。
- 如果你想加我的微信，可以扫描下方二维码，后台回复“**微信**”。我会在朋友圈分享一些优质技术内容、学习资料和项目更新。

<img src="https://oss.javaguide.cn/github/javaguide/gongzhonghao-javaguide.png" alt="JavaGuide 公众号" style="zoom: 43%; display: block; margin: 0 auto;" />
