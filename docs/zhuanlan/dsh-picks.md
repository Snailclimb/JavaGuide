---
title: AI 全栈开发实战 | 用 Codex 和 Antigravity 从零上线一个网站
description: 以开源的 DeepSeek Harness 插件推荐站为例，用 AI 做原型、调试手机页面、接入登录与收藏、测试草稿冲突，再把 Next.js 和 PostgreSQL 项目部署到腾讯云。
category: CGuide
head:
  - - meta
    - name: keywords
      content: AI全栈开发实战,AI编程,Codex,Antigravity,Next.js,TypeScript,PostgreSQL,自动化测试,腾讯云部署
---

<!-- markdownlint-disable-next-line MD033 -->
<CGuideBookCard book-id="dsh-picks" />

不少朋友已经试过让 AI 帮自己写一个网站，在本地跑起来并不难。可要把网站上线给别人用，还得考虑手机上的排版、用户登录、数据存储、自动化测试和服务器部署。一个人做这么多事情，哪些可以交给 AI，哪些需要自己把关？

我一直做后端，前端是我的短板。这次我用 **Codex 和反重力（Antigravity）**，花了三天时间，从零开发并上线了 [DeepSeek Harness 插件推荐网站](https://dshnav.com/)。除了大家能看到的插件目录，我还接入了 GitHub 和微信登录，做了独立的管理后台，写了定时采集插件数据的任务。

[《AI 全栈开发实战》](https://cguide.cn/books/dsh-picks/)就按我当时的开发顺序，从第一版原型讲到怎么部署到腾讯云、上线后怎么维护。[项目源码](https://github.com/Snailclimb/xg-dsh-picks)已经开源，做项目时用到的提示词和配套实验也整理好了，大家可以跟着动手试试。

## 跟着项目能学到什么？

- **把一个想法做成能用的网站。** 和 AI 一起确定第一版做哪些功能，画出原型，再逐步接入登录、收藏、评论和后台审核。
- **让不同的 AI 配合开发。** Codex 写接口，Antigravity 里的 Gemini 做页面。联调时，对照接口返回的数据检查浏览器里显示的内容。
- **检验 AI 写的代码和测试。** 在本地复现手机排版错乱、草稿被覆盖等问题，补上能发现这些问题的自动化测试。
- **自己发布和维护网站。** 配置 GitHub Actions 自动检查代码，核对服务器上运行的版本，再把日常收录插件时反复要做的事写成 [Agent Skills](../ai/agent/skills.md)。

## 教程概览

这套教程目前有 **3 万多字（含代码）**，配有 **40 多张技术图解和项目截图**。我还把跟 AI 讨论需求、改页面、查 Bug、审代码时用的 **52 段提示词** 放进了对应的讲解里，可以直接复制。

我从每篇教程里各挑了一张图，按开发顺序放在一起。前面几张讲怎么和 AI 定需求、做页面、对接前后端，后面几张讲怎么隔离测试环境、检查部署方案，以及把日常收录插件的步骤写成 Skill。

![AI 全栈开发教程的六张图解，涵盖需求梳理、页面设计、前后端协作、测试隔离、部署上线和日常维护](https://oss.javaguide.cn/projects/mark-dsh-picks/tutorial-overview.webp)

拿第四张图里的测试环境来说。两名编辑同时打开一份插件草稿，先后点了保存。要是第二个人把第一个人的修改覆盖了，现有的自动化测试能发现吗？

项目里确实有一条[检查草稿冲突的测试](https://github.com/Snailclimb/xg-dsh-picks/blob/011622c694db46ce67807e9fc7797b80c68686e1/scripts/catalog/catalog.test.ts#L425-L433)，可它测的是两个人同时**创建草稿**。两个人修改的是**同一份已有草稿**，还得再补一个用例。

你可以在临时数据库里复现这次冲突，再故意改错一行代码，对照新旧用例的结果。实验脚本和测试数据都放在文末的配套实验包里。

## 内容安排

[查看 CGuide 完整教程目录](https://cguide.cn/books/dsh-picks/#book-toc)

### 需求分析与首版原型

做一个插件推荐网站，第一版就要接数据库、做登录吗？我们会让 AI 反过来提问，一起确定哪些插件值得收录、读者怎么找到它们、点开详情后需要看到什么。先用 3 条插件资料做出能搜索、看详情和在本机收藏的原型。

### 页面设计与手机适配

把喜欢的参考图发给 AI 时，怎么告诉它哪些地方值得借鉴？我们会把配色、字号和卡片排版写进 `DESIGN.md`，再用它指导 AI 做首页和详情页。

手机屏幕同样是 390 像素宽，放两张插件卡片时排得好好的，放三张却挤成了两列。我们会打开浏览器的开发者工具，找出到底是哪条 CSS 生效了。

### 账号、数据库与管理后台

电脑上收藏了一个插件，换到手机上怎么才能看到？从本机收藏迁移到账号收藏时，我们要处理登录、导入和去重。做管理后台时，先让管理员能登录、查看候选插件，再逐步加上审核、编辑草稿和处理举报的功能。

### 自动化测试

同一次提交，本地有 22 项测试没过，GitHub Actions 上的两个任务怎么都是绿的？我们会对照两边执行的命令，看这次改动到底有没有测到。

### 部署到腾讯云

我先让 Codex 拟一份部署方案，再请 Antigravity 独立检查。发布到一半断开连接怎么办？数据库迁移后还能退回旧版吗？

发布前，按验收过的提交号准备部署和[回滚方案](../full-stack/frontend-backend-deployment.md)。上线后，再核对网站和后台任务跑的是不是刚发布的版本。

### 用 Agent Skills 维护网站

两个插件名字一样，怎么判断收录的是哪一个？同一个仓库里又可能放了好几个插件。我们会把核对仓库地址和安装子目录的步骤写成查重 Skill，换个新对话，拿已知结果的样例考考它。之后再让 AI 帮忙筛选候选插件、核对作者文档、撰写介绍。

## 项目展示

### 插件目录

在[网站首页](https://dshnav.com/)搜一下“文献”，就能找到相关插件。点进详情页，可以查看安装条件、使用说明和作者仓库。

![插件推荐网站首页的搜索框、任务分类和精选插件](https://oss.javaguide.cn/projects/mark-dsh-picks/01-live-homepage-desktop.png)

### 管理后台

新发现的插件可以先放进候选列表，由编辑核对资料、补充介绍，再决定是否收录。下图用的是本地测试数据，筛选“待审”后，可以逐个打开候选插件审核。

![管理后台筛选出的两条待审插件](https://oss.javaguide.cn/projects/mark-dsh-picks/03-admin-candidate-review.png)

## 技术架构与技术选型

网站的页面和接口放在同一个 **Next.js** 项目里，前端用 React 和 Tailwind CSS。页面和接口共用 TypeScript 类型定义。让 AI 改了接口字段后，跑一次类型检查，就能找出还在用旧字段的页面。

- **插件目录**可以直接读取仓库里的 JSON 样例。接入 PostgreSQL 后，网站可以读取后台已发布的目录版本，收录新插件时不用重新构建网站。
- **账号和社区**用 Better Auth 管理前台会话，通过 Drizzle ORM 把收藏、评分和评论写入 PostgreSQL。管理后台有独立的账号和登录流程。
- **定时采集**用 pg-boss 给任务排队。后台定期更新 GitHub 仓库的 Star 数和 npm 下载量，读者打开详情页时就不用等外部接口返回了。任务和业务数据共用 PostgreSQL，部署时少维护一套服务。

## 适合谁学

如果你写过一点代码，想用 AI 独立做个网站，或者和我一样主要做后端，想把前端和部署也一起做了，可以从首版原型开始。不熟悉 DeepSeek Harness 也没关系，拿自己常用的开发工具做个推荐站，同样能用上这套做法。

已经在用 AI 做项目的朋友，可以直接挑一个自己遇到过的问题，跟着配套实验查一次 Bug，或者试试让另一个 AI 审查发布方案。

## 学习建议与配套资料

### 本地体验

装好 Node.js 24 后，运行下面几条命令就能启动网站。[开源仓库](https://github.com/Snailclimb/xg-dsh-picks)自带 3 条插件样例，浏览目录、看详情和对比插件都不用装数据库。

```bash
git clone https://github.com/Snailclimb/xg-dsh-picks.git
cd xg-dsh-picks
npm ci
npm run dev
```

打开 <http://127.0.0.1:3213>，搜一下 `dsh-zotero`，看看详情页列出了哪些本地服务要求。再把它和 `BrowserSkill` 放进对比栏，看看两个插件的运行条件有什么不同。

### 配套实验

我把实验脚本、测试数据和查重 Skill 放进了同一个[配套实验包](https://oss.javaguide.cn/projects/mark-dsh-picks/labs-4299eb754b16/dsh-labs.zip)，可以先[在线查看运行说明](https://oss.javaguide.cn/projects/mark-dsh-picks/labs-4299eb754b16/dsh-labs/README.md)。教程里用来拆需求、设计测试和审查代码的 Skill 在 [xg-dev-skills](https://github.com/Snailclimb/xg-dev-skills) 里。

只想练习写 Skill，用 Codex 打开实验包里的 `06-sample` 就能开始。想复现前面两个人改草稿的实验，需要用 Git 完整克隆项目，保留提交历史，把 `xg-dsh-picks` 和解压后的 `dsh-labs` 放在同一级目录。

装好 Node.js 24 和 Docker，在项目根目录执行下面的命令。

```bash
bash ../dsh-labs/run.sh 04
```

脚本会在临时副本里跑 6 次测试。**预期结果是前四次通过，最后两次报错。** 最后两次用的是故意改错的代码，新增的用例应该能发现草稿被覆盖的问题。做浏览器自动化实验还需要在本机安装 Chrome。

[查看《AI 全栈开发实战》完整教程](https://cguide.cn/books/dsh-picks/#book-toc) · [了解 JavaGuide 会员权益](../about-the-author/cguide.md)
