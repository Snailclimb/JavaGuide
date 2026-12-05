---
title: mattpocock/skills 里，我最推荐的 4 个 AI 编程 Skill
description: 结合知识库面试、SDK 升级和订单导出的例子，讲清 grilling、research、diagnosing-bugs 和 code-review 的用法，并说明什么时候该用其他 Skill，以及如何按需安装。
category: AI 编程实战
redirectFrom:
  - /ai-coding/practices/mattpocock-skills-picks.html
tag:
  - AI 编程
  - Skills
  - Codex
  - Claude Code
head:
  - - meta
    - name: keywords
      content: AI编程,Agent Skills,mattpocock skills,grill-me,grilling,grill-with-docs,to-spec,to-tickets,research,tdd,diagnosing-bugs,code-review
---

你好，我是小 G。

群里有朋友问过，`grill-me`、Trellis 和 Superpowers，该用哪个？之前做 Spring AI 智能面试平台，我手里就有这么个需求：让用户拿自己上传的资料练面试。项目里已经有一套能跑的面试流程，我只想先把几个拿不准的问题聊清楚，这时候单独用一个 `grilling` 就挺合适。

![群友讨论 grill-me、Trellis 和 Superpowers 各自适合什么任务](https://oss.javaguide.cn/temp/xgai/mattpocock/skill-selection-discussion.png)

[Matt Pocock 的仓库](https://github.com/mattpocock/skills)里，我最推荐四个 Skill。开工前拿不准该怎么做，我会选 `grilling`。碰到 SDK 版本差异，可以让 `research` 去查。遇到故障或者准备合并代码时，`diagnosing-bugs` 帮你把故障跑出来，`code-review` 帮你对着原始需求审改动。

## `grilling` 动手写代码前，先把需求聊清楚

当时做[知识库面试](https://javaguide.cn/zhuanlan/interview-guide.html)，我最纠结的是要不要支持多个知识库。结果 `grilling` 问的第一个问题就比我往前走了一步：用户选了知识库之后，这场面试是完全根据资料出题，还是照常面 Java、系统设计，只在出题时参考一下资料？

我选了完全按用户资料出题。项目里已有题库生成、难度、追问和评分规则，可以继续用。如果选的是“Java 面试时参考一下资料”，接下来就得讨论通用题和资料题各占多少、两边说法冲突时按什么评分。那已经是另一个需求了。

这才轮到我一开始纠结的单库和多库。现有请求参数、会话字段和题库筛选用的都是一个 `knowledgeBaseId`。允许多选，前端加几个勾选框倒是容易，后端还要合并召回结果、去重、逐库校验权限。首期我选了单库，原来的接口和数据结构都可以接着用。

还有一个决定是从哪儿进。知识库已经有独立页面，平时练 Java 的用户则习惯去“模拟面试中心”。最后我保留了两个入口，底下共用 `InterviewSession`。用户从自己熟悉的地方进，作答和异步评估也不用再养一套。

![用 grilling 逐个确认知识库面试的产品取舍](https://oss.javaguide.cn/github/javaguide/ai/skills/grilling-springai-interview-platform-case.png)

回头看这段对话，请求里有几个知识库 ID，Agent 自己翻代码就能知道。首期愿不愿意为多知识库多写一套合并和权限逻辑，这才值得来问我。

如果你现在用 `/grill-me` 发起访谈，可能一轮就收到两三个问题。它调用的 `grilling` 会把能独立决定的事放在同一轮，每个问题都附上建议，等你答完再往下问。比如，“这场面试按什么资料出题”和“用户从哪个页面进”可以一起聊。至于“通用题和资料题各占多少”，得先知道你要不要混合出题。我当时选了纯知识库面试，这个比例就没必要问了。

有些问题得先看项目才问得准。按现在的规则，Agent 会把查接口、找字段这类活儿交给一个带独立上下文的子 Agent。等需要你定的事都聊完，还要由你确认双方理解一致，它才开工。[grilling 的访谈规则](https://github.com/mattpocock/skills/blob/72188b29f453b07d5759c56e303e1542cb1cea92/skills/productivity/grilling/SKILL.md)

## `research` 拿不准的技术细节，查官方文档和源码

假设要升级项目里的一个 SDK，Agent 说：“新版支持流式响应，原来的处理逻辑可以保留。”我还会追问一句：旧代码监听的那个结束事件，新版还会发吗？如果改了事件名，页面可能一直显示“生成中”。光看文档首页那句“支持流式响应”，可判断不了这段代码要不要改。

这种问题我会交给 `research`，顺便把版本和要查的行为说清楚：

> 对照项目正在用的版本和准备升级的版本，查一下正常结束和中途断开各会收到什么事件。结论旁边附上对应版本的官方文档或源码，没查到的地方也标出来。

`research` 会让后台 Agent 去翻一手资料，把每条结论和对应的出处写进同一份 Markdown。项目平时在哪儿放调研笔记，它就优先放在哪儿。等改到事件处理代码时，直接打开那份记录就能核对，不用回聊天记录里找链接。这个用法需要工具支持后台 Agent。如果我只想知道一个方法接收几个参数，点开对应版本的 API 文档就够了。

## `diagnosing-bugs` 先把 Bug 复现出来，再查是哪儿出了问题

拿订单导出举个例子。用户反馈“大多数时候都能导，偶尔会超时”，Agent 翻了翻代码，怀疑是 SQL 慢。我会先问它：能不能给我一条跑得出这次超时的请求？要是改之前没跑出问题，改完导出成功一次，我怎么知道是修好了，还是这次刚好没碰上？

![从复现 Bug 到修复后重跑原始场景](https://oss.javaguide.cn/temp/xgai/mattpocock/bug-reproduction-feedback-loop.webp)

我会先让它把租户、日期范围和测试数据固定下来，用同一条请求连续导出，记下每次耗时和超时次数。只检查 HTTP 状态码还不够，接口可能很快就返回了任务 ID，用户等的是后台那份 CSV。脚本得一直测到文件可下载，才能抓到用户说的那个慢。

偶发问题不一定每次都能跑出来。先看看什么条件会提高复现率，再一次去掉一个参数，留下最小的一组输入。比如怀疑是查询慢，就分别量一下查数据和写 CSV 的耗时。要是换一份更大的结果集，查库耗时几乎没变，时间全花在写文件上，那就有理由先查文件生成。

有了能抓住故障的测试入口，先用最小输入写出一条失败的回归测试，再改实现。最后还要用最初那组数据重跑，看看用户碰到的超时还在不在。如果几次都复现不了，就把试过的输入和缺的日志说清楚。[diagnosing-bugs 的复现和验证步骤](https://github.com/mattpocock/skills/blob/main/skills/engineering/diagnosing-bugs/SKILL.md)

## `code-review` 审代码时，也对照原始需求看看有没有漏做

还是订单导出。假设 Issue 里写了两条要求：只能导出当前租户的订单，每次最多查 31 天。现在 Agent 拿两条测试给我看，查 31 天能拿到 CSV，查 32 天会被拒绝。日期限制测到了，可要是 A 租户能把 B 的订单也导出来呢？

我会把原始 Issue 和比较基点（比如 `main`）一起交给 `code-review`。它从当前分支和 `main` 的共同祖先算起，连工作区里还没加入 Git 的新文件也会看。比如租户隔离的测试刚写好，还没执行 `git add`，也在这次审查范围里。

两个子 Agent 各自拿着一份干净的上下文看这些改动。负责 **Standards** 的去读 `CONTRIBUTING.md` 和仓库的编码约定，检查实现有没有违反明文规则。负责 **Spec** 的拿原始需求逐条对，看看“只导当前租户”有没有落到查询和测试上，也会找出改动里顺手多做的东西。

![同一份 Diff 如何按仓库规范和原始需求分开审查](https://oss.javaguide.cn/temp/xgai/mattpocock/code-review-two-tracks.webp)

我希望在审查结果里看到这样的意见：“现有测试只准备了 A 租户的数据。即使把查询里的租户条件删掉，这条测试也能过。”这样我就知道该补什么：准备 A、B 两家的订单，用 A 的账号导出，打开 CSV 看里面到底有谁的数据。如果提交信息里有关联的 Issue，Skill 会顺着引用去找。确实没有规格可以核对，就跳过 Spec，只报告规范审查的结果。

## 其他 Skill，按需装

### 需求聊完，还要留给谁看？

还是开头那个面试项目。“知识库面试”在团队里有了明确含义，以后每次做需求都用得上。这种情况可以直接从 `/grill-with-docs` 开始。它一边访谈，一边通过 `domain-modeling` 把商量好的叫法记进 `GLOSSARY.md`。碰到以后光看代码很难想明白的决定，再用一份 ADR（架构决策记录）留下当时的取舍。

如果只是今天聊到一半，明天想换个会话接着做，用 `/handoff` 就够了。告诉它“下个会话要改面试创建接口”，它会把单库、双入口、共用 `InterviewSession` 这些决定和相关文件整理到系统临时目录，给你一个文档路径。新会话从这里接着干。

也有些需求，大家光靠聊还是拿不准。比如审批单被驳回，改完金额再提交，之前的审批意见应该显示在哪儿？我会用 `prototype` 做个能点的页面，把驳回、修改和重提走一遍，再把选好的交互写进 Issue。

### 订单导出这件事，怎么拆到能开工？

租户权限、日期范围和 CSV 列都聊定了，就让 `/to-spec` 把结论写进项目用的任务系统。它根据已有讨论整理规格，所以像“最多导出 31 天”这种影响验收的约定，得提前聊清楚。工作量大到要分几次交付，再用 `/to-tickets` 拆卡。我会先验第一张卡：用 A 租户的账号导出，打开 CSV，里面应该只有 A 的订单。跑通这条路，再加日期筛选。

手里只有一张日期筛选卡，直接交给 `/implement` 就行。它会用 `tdd` 从约好的入口测。比如先发一条查 32 天的请求，看旧实现照样返回 CSV，测试因此失败。补完校验，再验证恰好 31 天仍能正常导出。如果要一口气做完整份规格，而且有几张卡互不依赖，才值得用 `/implement-spec`。它会让子 Agent 在各自的 Git worktree 里做，最后合到同一条集成分支上审查。

### 每加一列 CSV，都得改三个地方怎么办？

我会先翻前几次加字段的提交，看看接口、后台任务和文件生成是不是总在一起改。遇到这种牵一发动全身的问题，可以用 `/improve-codebase-architecture`。它会把值得重构的地方整理成 HTML 报告，你挑一处，再跟它讨论哪些规则适合放进同一个模块、改完从哪儿测。

## 怎么安装，第一次勾哪几个？

想自己挑 Skill，或者想把访谈规则改成适合团队的问法，可以在项目根目录运行：

```bash
npx skills@latest add mattpocock/skills
```

安装器会让你选目标 Agent 和 Skill。想先试需求访谈，可以勾 `grill-me` 和它调用的 `grilling`。同时勾上 `setup-matt-pocock-skills`，后面就能配置项目。用这种方式装的是可编辑文件，之后手动运行 `npx skills@latest update` 更新。上游新加的 Skill 要重新运行 `add` 才能选到。

如果希望插件自动更新，Codex 和 Claude Code 也有现成的安装命令。同一个 Agent 选一种安装方式就够了。Codex 在终端运行：

```bash
codex plugin marketplace add mattpocock/skills
codex plugin add mattpocock-skills@mattpocock
```

Claude Code 在终端运行：

```bash
claude plugin install mattpocock-skills@claude-plugins-official
```

装好后，在目标仓库的 Agent 会话里运行一次 `/setup-matt-pocock-skills`，选好任务系统、任务标签和文档目录。以后 `/to-spec` 知道规格往哪儿写，`code-review` 也知道去哪儿找原始 Issue。装了插件又记不住这么多名字，还可以用 `/ask-matt` 把手头的任务说一遍，让它推荐合适的入口。[上游安装说明](https://github.com/mattpocock/skills#installation-30-second-setup)

第一次用，我更建议拿一个你手头真没想清楚的需求试。它要是问你“项目用的是什么数据库”，这事该让它自己查。它要是问你“一场面试可以选两个知识库吗？多选的话，两份资料里重复的题怎么算？”，这个问题就值得你停下来答了。
