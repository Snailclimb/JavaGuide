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

群里有朋友问过，`grill-me`、Trellis 和 Superpowers，该用哪个？我做 Spring AI 智能面试平台时，就单独用过 `grilling`。当时模拟面试已经能跑了，我想让用户拿自己上传的资料练面试，有几件事得先想清楚。

![群友讨论 grill-me、Trellis 和 Superpowers 各自适合什么任务](https://oss.javaguide.cn/temp/xgai/mattpocock/skill-selection-discussion.png)

[Matt Pocock 的仓库](https://github.com/mattpocock/skills) 里，我最推荐这四个 Skill。选哪个，看你手头卡在哪一步。

| Skill             | 解决什么问题                   | 什么时候用                             |
| ----------------- | ------------------------------ | -------------------------------------- |
| `grilling`        | 聊清楚需求里要拍板的事         | 开工前，还拿不准功能该怎么做           |
| `research`        | 从官方文档或源码里核实技术细节 | 升级 SDK，拿不准新旧版本的行为是否一致 |
| `diagnosing-bugs` | 复现故障、定位原因、验证修复   | 收到“偶尔会超时”这样的反馈             |
| `code-review`     | 对照仓库规范和原始需求审改动   | 合并前，想确认验收条件有没有漏掉       |

## `grilling`：动手写代码前，先把需求聊清楚

当时做 [知识库面试](https://javaguide.cn/zhuanlan/interview-guide.html)，我最纠结的是要不要支持多个知识库。结果 `grilling` 先问了我另一件事。用户选好知识库以后，是整场都围绕他的资料出题，还是照常面 Java、系统设计，出题时顺便参考一下资料？

我选了完全按用户资料出题。项目里已有题库生成、难度、追问和评分规则，可以继续用。如果选的是“Java 面试时参考一下资料”，接下来就得讨论通用题和资料题各占多少、两边说法冲突时按什么评分。那已经是另一个需求了。

这才轮到我一开始纠结的单库和多库。现有请求参数、会话字段和题库筛选用的都是一个 `knowledgeBaseId`。允许多选，前端加几个勾选框倒是容易，后端还要合并召回结果、去重、逐库校验权限。首期我选了单库，原来的接口和数据结构都可以接着用。

那用户从哪儿开始这场面试呢？知识库已经有独立页面，平时练 Java 的用户则习惯去“模拟面试中心”。最后我保留了两个入口，底下共用 `InterviewSession`。用户从自己熟悉的地方进，作答和异步评估也不用再养一套。

![用 grilling 逐个确认知识库面试的产品取舍](https://oss.javaguide.cn/github/javaguide/ai/skills/grilling-springai-interview-platform-case.png)

- **Agent 翻代码就能查清的**，是现有接口能传几个知识库 ID、哪些查询用到了这个字段。
- **得我来拍板的**，是首期值不值得为了多选去改查询和权限校验。

如果你现在用 `/grill-me` 发起访谈，可能一轮就收到两三个问题。它调用的 `grilling` 会把能独立决定的事放在同一轮，每个问题都附上建议，等你答完再往下问。

比如，“这场面试按什么资料出题”和“用户从哪个页面进”可以一起聊。至于“通用题和资料题各占多少”，得先知道你要不要混合出题。我当时选了纯知识库面试，这个比例就没必要问了。

碰到要翻代码的问题，按现在的规则，`grilling` 会让子 Agent 在独立的上下文里查接口、找字段。该查的查完，该问的问完，还得等你确认它理解对了，才开始动手。

访谈怎么分轮、什么时候去查代码，可以看 [grilling 的访谈规则](https://github.com/mattpocock/skills/blob/72188b29f453b07d5759c56e303e1542cb1cea92/skills/productivity/grilling/SKILL.md)。

## `research`：拿不准的技术细节，查官方文档和源码

假设要升级项目里的一个 SDK，Agent 说：“新版支持流式响应，原来的处理逻辑可以保留。”我还会追问一句：旧代码监听的那个结束事件，新版还会发吗？如果改了事件名，页面可能一直显示“生成中”。光看文档首页那句“支持流式响应”，可判断不了这段代码要不要改。

这种问题我会交给 `research`，顺便把版本和要查的行为说清楚：

> 对照项目正在用的版本和准备升级的版本，查一下正常结束和中途断开各会收到什么事件。结论旁边附上对应版本的官方文档或源码，没查到的地方也标出来。

如果手头的工具支持后台 Agent，`research` 就能把查资料这件事交出去，我可以接着改别的代码。查完会留下一份 Markdown，优先放在项目原来存调研笔记的目录里，每条结论都附上出处。等改到流式响应这块，打开笔记就能找到对应版本的事件定义。要是只想知道一个方法接收几个参数，我自己点开 API 文档就行。

## `diagnosing-bugs`：先把 Bug 复现出来，再查是哪儿出了问题

拿订单导出举个例子。用户反馈“大多数时候都能导，偶尔会超时”，Agent 翻了翻代码，怀疑是 SQL 慢。我会先问它：能不能给我一条跑得出这次超时的请求？要是改之前没跑出问题，改完导出成功一次，我怎么知道是修好了，还是这次刚好没碰上？

![从复现 Bug 到修复后重跑原始场景](https://oss.javaguide.cn/temp/xgai/mattpocock/bug-reproduction-feedback-loop.webp)

1. **固定输入，量端到端耗时。** 我会先让它固定租户、日期范围和测试数据，用同一条请求连续导出，记下每次耗时和超时次数。接口可能很快就返回任务 ID，可这时候用户能下载 CSV 了吗？脚本得从提交请求一直计时到文件能下载。只看 HTTP 状态码，后台生成文件花了多久就漏掉了。

2. **把输入减到刚好能复现。** 找到一组容易超时的输入后，每次去掉一个参数，再跑同一条请求。去掉以后照样超时，这个参数就可以从复现脚本里拿掉。

3. **分开量查数据和写 CSV 的耗时。** 要是换一份更大的结果集，查库耗时几乎没变，时间全花在写文件上，那就有理由先查文件生成。

4. **先写回归测试，修完再跑原始数据。** 用最小输入写一条能抓住超时的测试，看到它失败，再改实现。等测试通过，还要用最初那组数据重跑，看看用户碰到的超时还在不在。

如果一开始试了几次都复现不了，就把试过的输入和缺的日志说清楚。具体做法可以对照 [diagnosing-bugs 的复现和验证步骤](https://github.com/mattpocock/skills/blob/main/skills/engineering/diagnosing-bugs/SKILL.md)。

## `code-review`：审代码时，也对照原始需求看看有没有漏做

还是订单导出。假设 Issue 里写了两条要求：只能导出当前租户的订单，每次最多查 31 天。现在 Agent 拿两条测试给我看，查 31 天能拿到 CSV，查 32 天会被拒绝。日期限制测到了，可要是 A 租户能把 B 的订单也导出来呢？

我会把原始 Issue 和比较基点（比如 `main`）一起交给 `code-review`。它从当前分支和 `main` 的共同祖先算起，检查这次改了哪些代码。刚写的租户隔离测试还没执行 `git add`？这种新文件它也会看。

两个子 Agent 在各自的上下文里审同一份改动。一个负责 **Standards**，翻 `CONTRIBUTING.md` 和仓库的编码约定，看代码有没有违反哪条规则。另一个负责 **Spec**，拿 Issue 逐条核对。比如用户只能导出自己租户的订单，查询里加了这个条件吗？测试能抓住漏加条件的情况吗？如果代码里顺手做了需求没提的事，它也会指出来。

![同一份 Diff 如何按仓库规范和原始需求分开审查](https://oss.javaguide.cn/temp/xgai/mattpocock/code-review-two-tracks.webp)

我希望在审查结果里看到这样的意见：“现有测试只准备了 A 租户的数据。即使把查询里的租户条件删掉，这条测试也能过。”这样我就知道该补什么：准备 A、B 两家的订单，用 A 的账号导出，打开 CSV 看里面到底有谁的数据。

提交信息里写了 Issue 编号的话，`code-review` 会自己去找原始需求。项目确实没有规格可对照，它就跳过 Spec，只给出规范审查的结果。

## 其他 Skill，按需装

| 阶段       | 这个阶段用得上的 Skill                                                                |
| ---------- | ------------------------------------------------------------------------------------- |
| 需求与原型 | 用 `grill-with-docs` 记下术语和决策，交互拿不准时用 `prototype` 做个原型              |
| 规格与拆卡 | 用 `to-spec` 写规格，需要分几次交付时用 `to-tickets` 拆卡                             |
| 实现与测试 | `implement` 按单张卡调用 `tdd` 实现，整份规格里有独立任务时用 `implement-spec` 并行做 |
| 交接与重构 | 换会话时用 `handoff` 留说明，想找值得重构的地方就用 `improve-codebase-architecture`   |

### `grill-with-docs`：聊需求时记下术语和决策

还是开头那个面试项目。“知识库面试”在团队里有了明确含义，以后每次做需求都用得上。这种情况可以直接从 `/grill-with-docs` 开始。它一边访谈，一边通过 `domain-modeling` 把商量好的叫法记进 `GLOSSARY.md`。碰到以后光看代码很难想明白的决定，再用一份 ADR（架构决策记录）留下当时的取舍。

### `prototype`：用原型验证想法

有些需求，大家光靠聊还是拿不准。比如审批单被驳回，改完金额再提交，之前的审批意见应该显示在哪儿？我会用 `prototype` 做个能点的页面，把驳回、修改和重提走一遍，再把选好的交互写进 Issue。

### `to-spec`：把需求写成规格

租户权限、日期范围和 CSV 列都聊定了，就让 `/to-spec` 把结论写进项目用的任务系统。它根据已有讨论整理规格，所以像“最多导出 31 天”这种影响验收的约定，得提前聊清楚。

### `to-tickets`：把需求拆成可验收的小任务

工作量大到要分几次交付，再用 `/to-tickets` 拆卡。我会先验第一张卡：用 A 租户的账号导出，打开 CSV，里面应该只有 A 的订单。跑通这条路，再加日期筛选。

### `implement`：按任务卡实现功能

手里只有一张日期筛选卡，直接交给 `/implement` 就行。把导出接口和卡上的验收条件给它，它会调用 `tdd` 来实现，提交前再审一遍改动。

### `tdd`：先写失败测试，再写实现

拿日期筛选来说，先写一条测试：查 32 天应该被拒绝。旧接口照样返回 CSV，这条测试就该失败。补上校验，再拿恰好 31 天试一次，别把允许导出的订单也拦了。

### `implement-spec`：并行完成规格里的独立任务

如果要一口气做完整份规格，而且有几张卡互不依赖，才值得用 `/implement-spec`。它会让子 Agent 在各自的 Git worktree 里做，最后合到同一条集成分支上审查。

### `handoff`：给下个会话留份交接说明

如果只是今天聊到一半，明天想换个会话接着做，用 `/handoff` 就够了。告诉它“下个会话要改面试创建接口”，它会写一份交接说明，把单库、双入口、共用 `InterviewSession` 这些决定记下来，附上相关文件的路径。说明放在系统临时目录里，把它的路径发给下个会话就行。

### `improve-codebase-architecture`：找出值得重构的地方

我会先翻前几次加字段的提交，看看接口、后台任务和文件生成是不是总在一起改。遇到这种牵一发动全身的问题，可以用 `/improve-codebase-architecture`。它会把几处可选的改法整理成 HTML 报告。比如你挑了导出字段，就接着讨论：列的定义适合放在哪个模块？下次再加一列，从哪儿测能知道导出的文件是对的？

## 怎么安装，第一次勾哪几个？

同一个 Agent 选一种安装方式就够了。想自己挑 Skill、改访谈规则，就用 `npx skills`。希望插件自动更新，就选插件安装。

### 方式一：用 `npx skills` 按需安装，可在本地修改

在项目根目录运行下面的命令：

```bash
npx skills@latest add mattpocock/skills
```

安装器会让你选目标 Agent 和 Skill。想先试需求访谈，可以勾 `grill-me` 和它调用的 `grilling`。同时勾上 `setup-matt-pocock-skills`，后面就能配置项目。

装到本地的是可编辑文件，比如你可以把访谈规则改成适合团队的问法。更新时手动运行 `npx skills@latest update`。上游新加的 Skill 要重新运行 `add` 才能选到。

### 方式二：安装 Codex 或 Claude Code 插件，自动更新

用 Codex 的话，在终端运行：

```bash
codex plugin marketplace add mattpocock/skills
codex plugin add mattpocock-skills@mattpocock
```

用 Claude Code 的话，在终端运行：

```bash
claude plugin install mattpocock-skills@claude-plugins-official
```

### 装好后，配置项目

在目标仓库的 Agent 会话里运行一次 `/setup-matt-pocock-skills`，选好任务系统、任务标签和文档目录。以后 `/to-spec` 知道规格往哪儿写，`code-review` 也知道去哪儿找原始 Issue。装了插件又记不住这么多名字，还可以用 `/ask-matt` 把手头的任务说一遍，让它推荐合适的入口。

安装和首次配置的完整步骤可以看 [上游安装说明](https://github.com/mattpocock/skills#installation-30-second-setup)。

## 总结

回头看，面试平台那次用 `grilling`，我觉得最值的是它问的第一个问题。我本来在琢磨一场面试能选几个知识库，它先问我，用户上传的资料是用来出题，还是给 Java 面试当参考？这件事一定下来，后面的选择就好做了。首期只按资料出题，一个 `knowledgeBaseId` 够用，原来的作答和评分也能接着用。

你第一次试，也可以挑手头一件拿不准的事。比如审订单导出，把 Issue 和改动一起交给 `code-review`，看看它能不能指出：就算 31 天和 32 天的测试都过了，只要测试库里全是 A 的订单，漏写租户条件照样能过。这样的意见我愿意留着，下次审 PR 用得上。
