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

群里有朋友问过，`grill-me`、Trellis 和 Superpowers，该用哪个？我做 AI 模拟面试 2.0 时，就单独用过 `grilling`。当时我想让用户拿自己上传的资料练面试，开工前有几个产品取舍得先聊清楚。

![群友讨论 grill-me、Trellis 和 Superpowers 各自适合什么任务](https://oss.javaguide.cn/github/javaguide/ai/skills/skill-selection-discussion.png)

[Matt Pocock 的仓库](https://github.com/mattpocock/skills) 里，我最推荐下面四个 Skill。第一次用，可以把仓库地址发给 Agent，让它帮你装好，再从表里挑一件手头正要做的事试试。

| Skill             | 解决什么问题                   | 什么时候用                             |
| ----------------- | ------------------------------ | -------------------------------------- |
| `grilling`        | 聊清楚需求里要拍板的事         | 开工前，还拿不准功能该怎么做           |
| `research`        | 从官方文档或源码里核实技术细节 | 升级 SDK，拿不准新旧版本的行为是否一致 |
| `diagnosing-bugs` | 复现故障、定位原因、验证修复   | 收到“偶尔会超时”这样的反馈             |
| `code-review`     | 对照仓库规范和原始需求审改动   | 合并前，想确认验收条件有没有漏掉       |

## 用 `/grill-me` 敲定开工前要做的取舍

`/grill-me` 调用的是 `grilling`。能从代码里查清楚的事，Agent 会自己去查。遇到需要你拍板的地方，再带着建议来问。

只想把需求聊清楚，用 `/grill-me` 就够了。在项目仓库里，Matt 更推荐用 `/grill-with-docs`，聊的过程中还能把商定的业务术语和重要的设计取舍记下来。

文中统一用 `/grill-me` 这样的简写。在 Codex CLI 里，输入 `$` 就能选择 Skill。如果你在 Claude Code 里装的是插件，命令要带上插件名，比如 `/mattpocock-skills:grill-me`。

在项目仓库里打开 Agent 对话，告诉它你想做什么、还有哪些事没想好。

> /grill-me 我想让用户拿上传的资料练面试，还没定一场面试能选几个知识库。请先看现有面试接口，再问我需要拍板的问题。

直接在同一个对话里回答。互不影响的问题可以一轮答完，后一个问题取决于前一个答案时，就分开聊。最后看 Agent 复述的需求，确认它理解的出题范围和你选的一致。

![grilling 把模糊想法拆成逐轮决策树追问，确认取舍并展开下层分支后落成需求定稿](https://oss.javaguide.cn/projects/shared/grilling-decision-tree.webp)

我当时做[知识库面试](https://javaguide.cn/zhuanlan/interview-guide.html)，最纠结的是单库还是多库。`grilling` 先问了我另一件事：整场都按用户资料出题，还是照常面 Java、系统设计，只在出题时参考资料？我选了前者。这样就不用再定通用题和资料题各占多少，已有的难度、追问和评分规则也都能接着用。

再看单库还是多库，就有代码可对照了。现有请求参数、会话字段和题库筛选都用一个 `knowledgeBaseId`。多选意味着要合并召回结果、去重、逐库校验权限，所以首期我选了单库。入口倒是保留了两个，用户从知识库页面或模拟面试中心都能进，底下共用 `InterviewSession`。

![用 grilling 逐个确认知识库面试的产品取舍](https://oss.javaguide.cn/github/javaguide/ai/skills/grilling-springai-interview-platform-case.png)

## 用 `research` 核对 SDK 升级后的流式事件

假设你要升级一个支持流式响应的 SDK，旧代码监听的结束事件，新版还会发吗？事件名一旦变了，用户可能已经读完答案，页面却一直显示“生成中”。

`research` 会让一个子 Agent 在后台查阅对应版本的官方文档和源码。你可以接着做手头的事，等它查完，项目里就多了一份 Markdown 笔记，每条结论都附有出处。

在项目的 Agent 对话里写明 SDK 名称和准备升级的版本。让 `research` 从依赖文件确认当前版本，再带着具体问题去查。下面的方括号换成项目里的实际值。

> 用 research 查一下 [SDK 名称] 从项目当前版本升级到 [目标版本] 后，正常结束和中途断开各会收到什么事件。把两个版本对应的官方文档或源码链接写进调研笔记，查不到的单独标出来，完成后给我文件路径。

![research 对照两个 SDK 版本的流式事件并记录出处](https://oss.javaguide.cn/github/javaguide/ai/skills/mattpocock-research-sdk-events.webp)

打开 Markdown 笔记，从“正常结束”那一项点进新版文档，看看 SDK 发的事件和页面监听的是不是同一个。再看“中途断开”：连接断了，页面还能收到这个事件吗？如果收不到，就得再查查页面靠什么退出“生成中”。

## 用 `diagnosing-bugs` 复现订单导出超时

`diagnosing-bugs` 帮你找到能复现故障的输入，再用同一组输入验证修复。假设用户说“大多数时候都能导，偶尔会超时”。这时就算改了 SQL，再导一次也成功了，怎么知道是改动起了作用，还是这次刚好没碰上超时？

在项目的 Agent 对话里贴上脱敏后的导出请求，交代租户、日期范围和测试数据。先让它把故障跑出来。

> 用 diagnosing-bugs 排查这次订单导出超时。用同一组测试数据重复导出，从提交请求一直计时到 CSV 能下载。先把复现命令、每次耗时和超时次数贴回来。如果没复现，列出试过的输入和还缺的日志。

![从复现 Bug 到修复后重跑原始场景](https://oss.javaguide.cn/github/javaguide/ai/skills/bug-reproduction-feedback-loop.webp)

拿到命令后先跑一遍。**看脚本在哪里停表。** 接口返回任务 ID 时，后台可能还在写 CSV。如果脚本收到 ID 就结束，它测到的只是提交任务用了多久。

如果跑十次才超时一次，可以先在测试环境里适当增加并发量，看看能不能提高复现概率。等问题容易复现了，再让 Agent 每次去掉一个输入条件，重复测试，找出仍能触发超时的最小请求。

我觉得 Matt 在这里有个挺实用的设计。Agent 得先列出 3～5 个可能的原因，按可能性排序。**每个猜测都得说清楚怎么验证，什么结果能排除它。** 这样就不容易一看到慢 SQL 就急着改。

比如，时间究竟花在了查库还是写 CSV 上？可以把两段耗时分开量。结果集变大时，查库耗时几乎没变，写文件却明显变慢，就有理由先查文件生成。

找到能复现问题的测试入口，就先写回归测试，看到测试失败再改实现。要是只有跑完整个导出流程才会超时，单独测写 CSV 的方法就漏掉了这个问题。找不到合适的测试入口，也要把原因记下来。

修完以后，拿**最初用户报错的那组数据**重跑原来的命令。保持并发量和执行次数一致，再对比修复前后的耗时和超时次数。

## 用 `code-review` 对照原始 Issue 查漏掉的验收条件

假设订单只能按当前租户导出，每次最多查 31 天。查 31 天能拿到 CSV，查 32 天会被拒绝，这两条测试都过了，租户隔离还是可能漏测。

有原始 Issue 或需求文档时，`code-review` 会让两个子 Agent **并行审查同一份改动**。它们的上下文相互独立，一个检查代码是否符合项目规范，另一个对照原始需求，看看有没有漏做、做错或者多做的功能。

在待审分支打开 Agent 对话，贴上 Issue 链接或原文，再给出要合入的分支。比如目标分支是 `main`，可以这样写：

> 用 code-review 审当前分支，目标分支是 main。原始需求是“只能导出当前租户的订单，每次最多查 31 天”。请对照仓库规范和这两条验收条件审改动，把发现的问题、对应的文件位置和漏测的情况贴回来。

**没提交的改动也会一起审。** `code-review` 会找出当前分支和 `main` 的共同祖先，拿它跟当前工作区做比较。哪怕你刚把 `limit` 改成 40，还没执行 `git add`，这次审查也能看到。还没跟踪、也没被 Git 忽略的新文件，Git 会单独列出来。

![Git 比较共同祖先和工作区的代码，另列未被忽略的新文件](https://oss.javaguide.cn/github/javaguide/ai/coding/review-worktree.svg)

两个子 Agent 的审查结果会分开列。

**Standards** 这部分会对照 `CONTRIBUTING.md` 等文件里的约定。Matt 还从《重构》里挑了 12 种代码坏味道，比如重复代码、依恋情结、霰弹式修改。即使项目没写编码规范，Agent 也会检查这些问题。

代码坏味道只是提醒，值不值得改还得看具体情况。项目有明确约定的，以项目约定为准。Linter 等工具已经检查的规则，Agent 会跳过。

**Spec** 这部分对照的是原始需求。Agent 会优先找提交信息里关联的 Issue，再看你指定的文档，最后到仓库里找相关的需求文档。都没找到，它会问你去哪儿找。等你确认没有原始需求，才会跳过这部分审查。

![同一份 Diff 如何按仓库规范和原始需求分开审查](https://oss.javaguide.cn/github/javaguide/ai/skills/code-review-two-tracks.webp)

比如审查意见说“测试库里全是 A 租户的订单，去掉租户筛选，测试照样能过”。你可以准备 A、B 两家的订单，用 A 的账号导出，再打开 CSV 检查订单归属。用 A 的账号导出来的 CSV 里，哪怕只有一笔 B 的订单，也说明“只能导出当前租户的订单”这条没做到。

## 其他 Skill 按任务选

![mattpocock/skills 在需求对齐、交付拆解、验证排障和架构改进中的用法](https://oss.javaguide.cn/github/javaguide/ai/skills/mattpocock-skills-overview.webp)

### 用 `/grill-with-docs` 记下项目术语和设计取舍

`/grill-with-docs` 会在聊需求时把商定的术语记进 `GLOSSARY.md`，把值得留给后来人的取舍写成架构决策记录（ADR）。比如团队经常提“知识库面试”，可以在项目对话里用它发起访谈。聊完翻开术语表，看看同事能不能从定义里读出题目取自哪份资料。

### 用 `prototype` 做一个能点的原型

`prototype` 可以把还拿不准的交互做成能点的页面，让你走一遍再决定怎么实现。比如审批单被驳回，改完金额再提交，之前的审批意见该显示在哪儿？把这段操作交给 Agent，请它用 `prototype` 做个原型。试过驳回、修改和重提，再把选好的交互写进 Issue。

### 用 `/to-spec` 把讨论结果写成规格

`/to-spec` 会把当前对话里已经谈妥的需求整理成规格，写进项目的任务系统。写规格之前，它会先看现有代码，跟你确认从哪个接口测试这个功能。

![to-spec 根据需求和现有代码提出测试入口，和开发者确认后再写规格](https://oss.javaguide.cn/github/javaguide/ai/skills/to-spec-test-seams.webp)

在聊定订单导出范围的那次对话里运行它，打开生成的规格，核对“只能导出当前租户的订单”和“最多查 31 天”有没有写进去。

### 用 `/to-tickets` 把规格拆成可验收的任务卡

`/to-tickets` 会先列出每张任务卡能交付什么、要等哪些任务完成。你可以让它合并或拆分任务，调整依赖关系。等你确认后，它才会把任务卡写进项目的任务系统。

把订单导出规格交给它，先看第一张卡能不能单独验收。比如用 A 租户的账号导出，打开 CSV 核对里面只有 A 的订单。跑通这条路，再加日期筛选。

### 用 `/implement` 完成一张任务卡

`/implement` 会按任务卡上的验收条件实现功能。跑完全量测试后，Agent 先把改动提交到当前分支，再用 `code-review` 审查本次会话的所有提交。如果有问题要修，Agent 会把修复的改动单独提交。

![implement 开发时反复做类型检查、单跑相关测试，完成后跑全量测试并提交，再审查本次会话的所有提交，按需追加修复](https://oss.javaguide.cn/github/javaguide/ai/skills/implement-test-commit-review.webp)

把日期筛选的任务卡交给它，写清允许导出的天数，再看它提交的改动和测试是否覆盖了 31 天和 32 天两种情况。

### 用 `tdd` 从一条失败测试开始写实现

写测试前，`tdd` 会先跟你确认从哪个公开接口测，说明每个测试入口能验证什么、可能漏掉什么。确认后，每轮只验证一个行为。先写一条测试，确认它在旧代码上会失败，再写刚好能让它通过的代码。

![对比批量写测试和逐个验证行为，后者等 A 的测试通过后才写 B 的测试](https://oss.javaguide.cn/github/javaguide/ai/skills/tdd-one-behavior-at-a-time.webp)

比如导出最多允许 31 天，可以让 Agent 用 `tdd` 加这条限制。旧接口收到 32 天的请求还返回 CSV 时，测试应该失败。补上校验后，再用恰好 31 天的请求测一次，确保允许的日期范围也能正常导出。

### 用 `/implement-spec` 并行完成整份规格

如果已经用 `/to-tickets` 拆好了任务卡，理清了它们之间的依赖关系，就可以把整份规格交给 `/implement-spec`。

每张卡由一个子 Agent 在独立的 Git worktree 里实现。没有前置任务的卡可以并行做。每合入一张卡的改动，Agent 就会看看还有哪些卡可以开工。所有改动合到同一条集成分支后，再用 `code-review` 统一审查。

### 用 `/handoff` 把进度交给新会话

`/handoff` 会把当前会话里已经定下来的事、相关文件和下一步工作写成交接文档。准备换会话时，在原对话里说明下次要从哪里接手：

> /handoff 下次从面试创建接口接着做。把单库、双入口和共用 InterviewSession 的决定记下来，附上相关文件的路径。

交接文档默认保存在系统临时目录里。新会话能访问这个目录的话，直接把文档路径发过去就行。换台机器或者交给同事接着做，记得把文件也带过去。

### 用 `/improve-codebase-architecture` 找值得重构的模块

`/improve-codebase-architecture` 会检查代码库，把值得调整的模块和接口整理成一份 HTML 报告。比如每次给订单导出加一列，接口、后台任务和文件生成都得跟着改，就可以在仓库里运行这个命令。如果报告里提到导出字段，就挑这一项接着问：列定义放在哪儿，下次加一列才不用跟着改三个地方？改完以后，怎么测才能知道 CSV 里确实多了这一列，值也填对了？

## 让 Agent 帮你安装 Skill，再配置项目

在目标项目里打开 Codex 或 Claude Code，把 GitHub 仓库地址发给它，就可以让它按 README 帮你安装。直接复制这句就行：

> 帮我安装 <https://github.com/mattpocock/skills> 里的 Skills。按 README 选适合当前 Agent 的安装方式，装好后告诉我怎么在这个项目里用 `/grill-me`。

如果想自己装，同一个 Agent 选一种方式就够了。想自己挑 Skill、改访谈规则，就用 `npx skills`。希望插件自动更新，就选插件安装。

![按需安装与插件安装的区别以及共同的项目配置步骤](https://oss.javaguide.cn/github/javaguide/ai/skills/mattpocock-skills-install-options.webp)

### 用 `npx skills` 挑选和修改 Skill

在终端进入项目根目录，运行以下命令。

```bash
npx skills@latest add mattpocock/skills
```

安装器会让你选目标 Agent 和 Skill。想先试需求访谈，可以勾 `grill-me` 和它调用的 `grilling`。同时勾上 `setup-matt-pocock-skills`，后面就能配置项目。

装到本地的是可编辑文件，比如你可以把访谈规则改成适合团队的问法。要更新已经安装的 Skill，在项目根目录运行以下命令。上游新增的 Skill 需要重新运行上面的 `add` 命令勾选。

```bash
npx skills@latest update
```

### 用 Codex 或 Claude Code 插件自动更新

使用 Codex 时，在终端依次运行这两条命令。

```bash
codex plugin marketplace add mattpocock/skills
codex plugin add mattpocock-skills@mattpocock
```

使用 Claude Code 时，在终端运行这条命令。

```bash
claude plugin install mattpocock-skills@claude-plugins-official
```

### 用 `/setup-matt-pocock-skills` 配置当前仓库

在目标仓库的 Agent 会话里运行一次 `/setup-matt-pocock-skills`。它会先检查项目现有的配置，再跟你确认平时用什么管理需求和任务，比如 GitHub Issues、GitLab Issues 或本地 Markdown 文件。装了 `triage`，它还会问你要不要沿用默认的任务标签。

默认情况下，业务术语记在仓库根目录的 `GLOSSARY.md` 里，架构决策记录放在 `docs/adr/` 下。如果项目里有多个独立的业务领域，它还会问你要不要分开存放。

你确认后，它会把配置写进仓库根目录的 `CLAUDE.md` 或 `AGENTS.md`，详细说明放在 `docs/agents/` 下。以后 `/to-spec` 就知道规格往哪儿写，`code-review` 也知道去哪儿找原始 Issue。

第一次装好插件，如果拿不准该用哪个 Skill，可以直接在项目对话里问：

> /ask-matt 我准备升级项目里的 SDK，想核对流式响应的结束事件有没有变。该用哪个 Skill，要给它哪些版本信息？

安装和首次配置的完整步骤可以看 [上游安装说明](https://github.com/mattpocock/skills#installation-30-second-setup)。

## 总结

回到群里那个问题，我当时为什么单独用了 `grilling`？因为做知识库面试时，我连“一场面试按什么资料出题”都还没定，却已经在琢磨接口要不要支持多个知识库了。先把出题范围聊清楚，再看现有的 `knowledgeBaseId`，首期做单库就有了依据。

所以有人问我这套 Skill 先试哪个，我会先问一句：你现在手头哪件事拿不准？需求有分歧，就从 `/grill-me` 开始；如果卡在升级 SDK 后到底会收到哪个事件，把两个版本交给 `research` 更合适。
