---
title: 耗时一年，我的AI编程实战指南开源了！
category: 走近作者
tag:
  - AI 编程
  - AI Coding Guide
---

你好，我是小 G。

最近一年，我在公众号上陆陆续续发了 **100 篇左右**的 AI 编程相关文章，其中有 **6 篇阅读量超过了 10 万**。

![JavaGuide 公众号的 AI 编程实战与技术快报合集](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-wechat.webp)

公众号合集里显示的是“阅读 100 万+”。具体有多少呢？

我把这些文章都截了图，丢给 WorkBuddy 帮忙估算了一下，**总阅读量大概在 390 万到 400 万之间**。

也因为这些文章，先后有两家出版社找到我，想让我写一本 AI 编程相关的书。

说实话，我觉得 AI 编程这块儿，尤其是各种工具的使用技巧，还真不太适合出书。

就拿我自己的文章来说吧，都是这一年写的。光是最近这一个月，我就回过头去改了不少，有些干脆从头写了一遍。

照这个速度，估计我最后一章还没写完，第一章就得重写了。再算上审稿、排版、印刷的时间，**搞不好书还没出版，里面的内容就过时了。。。**

![聊起 AI 编程工具的更新速度和出书周期](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-publishing.webp)

所以，我还是干起了自己的老本行，做了个网站！

我把这一年用 Claude Code、Codex 等 AI 编程工具做项目的经验和一些实用技巧，重新整理成了这份 **AI Coding Guide（AI 编程实战指南）**。

这次在网站的阅读体验上也花了不少心思，上线之后收到的反馈还挺不错的。

在线阅读：[**https://ai.javaguide.cn/**](https://ai.javaguide.cn/)

![AI 编程实战指南首页，右边是常用命令速查](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-home.webp)

这份指南写给平时需要和代码打交道的朋友，做后端、前端、客户端、测试、运维的同学都可以看。

## 怎么读

我个人建议大家先看 **AI 编程技巧** 这部分。

首页的“精选文章”里有 **《Claude Code 使用指南》**、**《Codex 使用指南》** 和 **《DeepSeek Harness 使用指南》**，平时用哪个就先看哪个。还有其他常见的 Coding Agent 工具，基本都有总结。

拿 Codex 来说，之前分享的使用技巧散在好几篇公众号文章里，想回头找一句提示词，有时候还得挨篇翻。这次干脆放到一起，系统地梳理了一遍。

刚上手的朋友，可以跟着前半部分登录失败的例子，看看第一条消息怎么发，怎么让 Codex 排查问题。

已经用了一段时间的，可以直接从 `AGENTS.md` 和 `config.toml` 看起，后面还讲了 MCP、Skills、子 Agent 和定时任务的用法。

**我自己平时用的很多提示词也放在里面了，大家稍微改改就能用。**

平时用 IDEA 开发的朋友，可以在网站上搜一下 `codex`，有一篇专门讲怎么在 IntelliJ IDEA 里用 Claude Code 和 Codex。

![搜索 Codex，第一条结果是使用指南](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-search.webp)

## 为什么把 AI 编程单独做成一个网站？

之前，AI 应用开发和 AI 编程这两块内容，我都放在了 JavaGuide 里。

不少读者朋友建议我把 AI 编程单独拎出来，这样 JavaGuide 的内容结构也更清晰一些。

我觉得挺有道理。AI 编程的受众更广一些，哪怕你们公司一个 AI 项目都没做，也不影响你平时用 AI 写代码、排查 Bug、优化 SQL。

现在，AI 应用开发这部分内容依然留在 JavaGuide。点顶部导航栏的 **“AI 编程”**，就能直接跳到新网站。

![JavaGuide 顶部的 AI 应用开发和 AI 编程入口](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-navbar.webp)

网站支持**全文搜索**，连代码里的方法名都能搜到。比如我之前用 Qoder 重构退款逻辑的那篇文章，直接搜 `applyRefund` 就能找到。

收藏和阅读历史也可以单独搜。文章没看完，下次用同一个浏览器打开网站，还能接着上次的进度看。

顺带提一句，网站用的技术栈是 **Astro + Starlight + Vue 3 + Tailwind CSS**。

## AI Coding Guide 包含哪些内容

### AI 编程技巧

![AI 编程技巧里的常用工具和文章分类](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-tools.webp)

除了分享 Claude Code、Codex、DeepSeek Harness 等工具的用法，我还专门写了几篇文章，聊了聊下面这些问题。

- `CLAUDE.md` 和 `AGENTS.md` 到底该写些什么？项目大了之后怎么拆？
- 有哪些好用的 AI 编程 Skills？装多了有没有影响？
- 怎么让 AI 帮忙做 Code Review，重点检查哪些地方？
- Vibe Coding 和 Spec Coding 怎么用到自己的项目里？

Claude Code 的常用命令，我也单独整理了一份速查表，忘了直接到首页查就行。

用 DeepSeek Harness 的朋友，可以看看下面这篇。从怎么查找历史会话，到有哪些好用的插件，再到插件的实现原理，都有详细介绍。

![DeepSeek Harness 使用指南左侧的文章列表和右侧的本文目录](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-deepseek.webp)

### AI 编程原理

用 Claude Code 的时候，大家有没有想过这几个问题？

- 项目里的 `CLAUDE.md` 是什么时候读进去的？
- 装了几十个 Skills，每次对话都要把它们全部发给大模型吗？
- 上下文满了，之前聊过的内容是怎么压缩的？

这部分目前有 **Claude Code 和 Pi 两个系列**。

![Pi 整体架构篇里的模型和 Harness 分工](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-pi.webp)

对 Coding Agent 底层实现感兴趣的朋友，推荐看看 **Pi 源码解析系列**。

这个系列是我一位老朋友的投稿。这位朋友在字节和阿里前后工作了 5 年，最近刚把整个系列写完。

你在终端里敲下一行字，按下回车，接下来发生了什么？跟着文章里的源码和流程图，就能看到 Pi 是怎么一步步读文件、改代码、跑测试的。

**整个系列免费开放阅读！**

### AI 编程实战

经常看我公众号的朋友对这部分应该比较熟悉。用 AI 优化深分页查询、重构老项目、排查 Redis 故障、诊断 JVM 问题，这些实战过程我都放在了这里。

当然，也有一些比较好玩的。比如前段时间，我给 Codex 发了张照片，让它用 Blender 把我的书桌给还原了，连地上那个快递袋都给我做进去了。。。

![AI 编程实战栏目和 Codex 操作 Blender 的案例](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-blender.webp)

手头没有现成项目的朋友，可以跟着做个 **CSV 订单分析工作台**。需求、提示词和两份测试数据都放在文章里了。

动手练习：[**https://ai.javaguide.cn/projects/step-5/**](https://ai.javaguide.cn/projects/step-5/)

## 最后说两句

之前在公众号看过这些文章的朋友，建议再看看网站上的版本。说不定你收藏的那篇文章，我已经改过好几处了。

如果发现哪些内容过时了，或者有什么好的建议，欢迎在评论区告诉我。

做成网站就有这个好处，我这边改完，你再点开原来的地址就能看到了。

**不用等我出第二版了。**

在线阅读：**https://ai.javaguide.cn/**

![AI Coding Guide 网站全览，首页、工具教程、全文搜索和编程原理图解](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-ai-coding-guide-overview.webp)
