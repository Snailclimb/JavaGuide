---
title: AI 编程 Skills 选型清单：需求澄清、TDD、代码审查与 UI 设计
description: 按任务场景整理 AI 编程 Skills 选型清单，覆盖需求澄清、TDD、代码审查、UI 设计、React 性能优化、PostgreSQL、Claude API 与 Skill 开发，并说明哪些工具适合按需安装。
category: AI 编程实战
head:
  - - meta
    - name: keywords
      content: AI编程,Skills,Superpowers,mattpocock,grilling,Claude Code,Cursor,代码审查,TDD,UI设计,React,Next.js,PostgreSQL,Claude API,Skill开发
---

你好，我是小 G。最近有朋友问我：“你平时常用的有哪些 Skills？能不能给兄弟们分享一波？”

那当然可以啊！Skill 刚出来那会儿我就开始用了，后来也在公司内部定制过不少 Skill，同事朋友用了都说不错。

按理说，列份清单应该挺简单的。可真开始整理，我发现能入选的 Skill 其实并不多。而且，在整理 Skill 的过程中我再次感叹 AI 时代技术发展的太快了！有点顶不住啊！

Skill 刚出来那会，模型能力还没那么强。项目还没读明白就动手，代码写完不补测试，聊久了又忘掉前面的要求，这些情况都很常见。

于是我们把开发步骤一条条塞进 Skill：先澄清需求，再拆计划，测试要先写，改完还得审查。规则越细，心里越踏实。

可模型变强得太快了。

现在把同样的任务交给 Codex 或 Claude Code，大多数时候它们会自己读项目、查调用链、改文件、补测试、跑验证。以前需要在 `SKILL.md` 里反复叮嘱的事情，很多已经成了基础动作。

这时候还把 Skills 一股脑装满，就像给一个已经会干活的人塞了一摞操作手册。小改动也要写计划、走审查、跑完整验证，最后时间全花在流程上，多少有点折腾。

所以这份清单会收得比较克制。我现在愿意留下的，通常能补上模型猜不到的项目约定，或者自带专业流程、脚本、模板和参考资料。只会提醒“先读代码、再修改、最后跑测试”的 Skill，我基本不会再推荐了。

之前的[万字详解 Agent Skills](https://javaguide.cn/ai/agent/skills.html)讲过 Skill 和 Prompt、MCP 的区别；如果你想知道我为什么开始删减 Skills，可以接着看最新写的这篇 [强模型时代，AI 编程 Skills 还有必要装吗？](https://ai.javaguide.cn/tools/skill-selection-and-pruning/)。

## xg-dev-skills

xg-dev-skills 是我给 AI 编程助手整理的一组中文开发 Skill，可以按任务选用，让助手澄清需求、修改 Java 代码、排查故障、评审 PR 或检查 Web 功能能否上线。

其中，`xg-review-code` 支持两种常见的评审任务。准备合并 PR 时，可以让它检查这次改动会不会破坏已有行为。已经收到评审意见时，也可以把评论交给它，让它逐条对照代码，说明问题在什么条件下会发生。

`xg-diagnose-bug` 则从已经出现的故障入手。比如分页导出偶尔少一条记录，可以给它一份会出错的数据，让它查清记录在哪一步丢失，再用同一份数据验证修复。

在项目根目录运行下面的命令，可以只给 Codex 安装代码评审 Skill。

```bash
npx skills add https://github.com/Snailclimb/xg-dev-skills --agent codex --skill xg-review-code
```

项目地址：<https://github.com/Snailclimb/xg-dev-skills>

## Superpowers

Superpowers 是一套面向编程 Agent 的开发工作流，能把功能需求拆成经过确认的设计和实现任务，再按测试驱动开发（TDD）的方式逐项实现、审查和验证。

开工前，Agent 会先和你讨论要解决的问题，把设计分段发给你确认。设计定下来后，它才会拆任务，并在每项任务里写清要改哪些文件、怎么验证结果。

实现时，Agent 会先写一个能暴露问题的测试，看到测试失败后再补实现。如果采用子 Agent 分工，每项任务完成后还会分两次审查，先核对是否满足需求，再检查代码质量。

在 Claude Code 中可以从官方插件市场安装。

```text
/plugin install superpowers@claude-plugins-official
```

![在 Claude Code 中选择 Superpowers 的安装范围](https://oss.javaguide.cn/github/javaguide/ai/superpowers/superpowers-download.png)

项目地址：<https://github.com/obra/superpowers>

## mattpocock/skills

mattpocock/skills 是一组可以按需搭配的工程 Skill，让 Agent 在需求讨论、故障诊断、测试或代码审查中帮你完成具体的一步。

需求里有含糊的术语时，可以用 `grill-with-docs`。它会围绕方案逐项追问，把谈清楚的业务术语写进 `GLOSSARY.md`，把需要解释取舍的决定记进架构决策记录（ADR），供后续开发查阅。

`diagnosing-bugs` 关注的是怎么证明一个 Bug 已经修好。它会先找出能观察到故障的验证方式，再缩小复现范围、检验原因，最后把复现用例留下来做回归测试。

运行下面的命令可以选择要安装的 Skill。使用工程类 Skill 时，一并选中 `setup-matt-pocock-skills`，再在目标仓库运行一次 `/setup-matt-pocock-skills`，配置任务跟踪工具和文档位置。

```bash
npx skills@latest add mattpocock/skills
```

我单独写过这几个 Skill 的实际用法：[mattpocock/skills 里，我最推荐的 4 个 AI 编程 Skill](https://ai.javaguide.cn/tools/mattpocock-skills/)。

项目地址：<https://github.com/mattpocock/skills>

## ECC（原 Everything Claude Code）

ECC 是一套面向多种编程 Agent 的配置工具，把开发规则、专用 Agent、Skills 和自动执行的钩子放在一起，方便团队复用同一套工程约定。

它把通用规则和语言规则分开维护。比如团队同时维护 Java 服务和 TypeScript 前端，可以共用一套代码审查约定，再给两个项目分别加上各自的语言规则。

ECC 还提供跨会话保存和加载上下文的钩子。在支持这些钩子的客户端启用后，新会话可以接着上次保存的进度继续工作。

项目地址：<https://github.com/affaan-m/ECC>

## Doc Co-Authoring

Doc Co-Authoring 是 Anthropic 的协作文档写作 Skill，能把零散的背景材料整理成 PRD、技术方案或决策文档，并检查读者能否只凭文档理解方案。

起草时，Agent 会先问清楚文档给谁看、读者需要据此做什么，再和你逐节补内容。到了审稿阶段，它会让一个没参与前面讨论的 Claude 只看文档回答问题，借此找出只有作者自己才知道的前提。

比如写退款方案时，可以让这个“新读者”回答“退款请求重复到达时怎么处理”，看正文是否已经把这条规则写清楚。

在 Claude Code 中安装 Anthropic 的示例 Skill 包，即可使用 Doc Co-Authoring。

```text
/plugin marketplace add anthropics/skills
/plugin install example-skills@anthropic-agent-skills
```

项目地址：<https://github.com/anthropics/skills/tree/main/skills/doc-coauthoring>

## UI UX Pro Max

UI UX Pro Max 是一个设计系统生成 Skill，能按产品类型推荐配色、字体、布局和交互规范，让 Agent 在同一产品的多个页面上沿用一致的设计。

它自带可检索的设计资料和行业规则。比如为美容 SPA 做预约页时，Agent 可以一起查到适合这个行业的色板、字体搭配和应避免的视觉效果。

生成的规范可以保存到项目的 `MASTER.md`。如果仪表盘需要比其他页面更紧凑的间距，可以单独记录这个页面的例外，其余设计继续沿用全站规范。

![UI UX Pro Max](https://oss.javaguide.cn/github/javaguide/ai/harness/ui-ux-pro-max-skill.png)

检索脚本需要 Python 3。以 Codex 为例，在项目中运行下面的命令即可安装。使用 Cursor 时将 `codex` 换成 `cursor`。

```bash
npx ui-ux-pro-max-cli init --ai codex
```

项目地址：<https://github.com/nextlevelbuilder/ui-ux-pro-max-skill>

## frontend-design

frontend-design 是 Anthropic 的前端视觉设计 Skill，能根据产品内容和目标用户，为新界面或已有页面确定视觉方向，再落实到字体、配色和布局上。

它特别关注首屏要给读者看什么。比如做字体预览工具，可以把能输入文字、切换字重的样张直接放在首屏，让访客打开页面就能试用产品。

项目地址：<https://github.com/anthropics/skills/tree/main/skills/frontend-design>

## Taste Skill

Taste Skill 是一个制作和改版企业官网的前端 Skill，能按业务类型选择布局和素材，并在浏览器里检查页面在不同屏幕宽度下的实际效果。

它会根据访客想了解的内容来安排首屏。比如咖啡店可以用门店实景展示环境，开发者工具则可以用产品界面展示一次请求的追踪过程。

页面写完后，配套脚本会用浏览器按桌面、平板和手机宽度渲染页面，检查文字对比度、栏目对齐和慢速网络下的图片加载情况。运行脚本需要 Node.js 22 或更高版本，以及 Chrome、Edge 或 Chromium。

```bash
npx skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend
```

项目地址：<https://github.com/Leonxlnx/taste-skill>

## Vercel React Best Practices

Vercel React Best Practices 是 Vercel 工程团队整理的 React 和 Next.js 性能优化 Skill，能在写组件或审查代码时找出请求串行、客户端包过大和组件重复渲染等问题。

规则按影响程度排列，还给出了修改前后的代码，方便判断该先改哪里。比如页面依次等待用户资料和通知列表时，如果两次请求互不依赖，Agent 可以把它们改为并行发起，省去第二次请求等待第一次完成的时间。

```bash
npx skills add https://github.com/vercel-labs/agent-skills --skill vercel-react-best-practices
```

项目地址：<https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices>

## sanyuan-skills

sanyuan-skills 是一组可以单独安装的 Agent Skill，既能审查代码和 Skill，也能把文章、笔记和书籍整理成方便查阅或复习的资料。

开发时可以用 Code Review Expert 审查当前 Git 改动。它会从代码职责、安全、性能和错误处理等角度检查实现，比如找出一次远程调用失败后仍然返回成功的分支。

整理技术资料时可以用 Wiki Ingest。它会把文章和笔记编成结构化的 Wiki，并给相关主题加上交叉引用，方便从一篇笔记找到另一篇里对同一概念的解释。

下面的命令只安装代码审查 Skill，安装后可以用 `/code-review-expert` 审查当前改动。

```bash
npx skills add sanyuan0704/sanyuan-skills --skill code-review-expert
```

项目地址：<https://github.com/sanyuan0704/sanyuan-skills>

## Supabase Postgres Best Practices

Supabase Postgres Best Practices 是 Supabase 维护的 PostgreSQL 优化 Skill，能帮你审查 SQL 和表结构，排查慢查询、索引选择和连接池配置问题。

它按影响程度整理规则，用修改前后的 SQL 解释不同写法的代价，部分规则还附有执行计划或性能数据。比如一张订单表经常按用户和日期筛选，就可以让 Agent 对照查询条件检查组合索引，再用 `EXPLAIN` 看数据库实际选了哪条访问路径。

这些规则也适用于自行部署的 PostgreSQL。安装时可以单独选这个 Skill。

```bash
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
```

项目地址：<https://github.com/supabase/agent-skills/tree/main/skills/supabase-postgres-best-practices>

## Claude API

Claude API 是 Anthropic 提供的应用开发 Skill，能让 Agent 按项目语言查阅官方 SDK 用法，帮助开发者接入 Claude 的流式输出、工具调用和提示缓存等功能。

它会先识别项目使用的语言，再查对应的类型、方法和调用示例。比如给 Java 客服服务加上流式回复时，Agent 会按 Java SDK 的事件类型编写处理逻辑，避免混用其他语言的接口。

项目地址：<https://github.com/anthropics/skills/tree/main/skills/claude-api>

## skill-creator

skill-creator 是 Anthropic 用来创建和评估 Skill 的工具，能把一项重复任务写成 `SKILL.md`，再用测试任务验证它是否改善了结果。

它支持用同一批输入分别运行启用 Skill 和未启用 Skill 的任务，再把两组输出放在一起比较。比如给团队做了一个 PR 审查 Skill，就可以挑几个有已知回归的改动，看它多找出了哪些问题，以及多花了多少时间和 Token。

它也能单独优化 Skill 的描述，用应该触发和容易误触发的请求测试措辞，帮助 Agent 在合适的时候调用它。

项目地址：<https://github.com/anthropics/skills/tree/main/skills/skill-creator>

## 怎么选

| 你反复遇到的问题                                              | 优先考虑                         | 不建议安装的情况                           |
| ------------------------------------------------------------- | -------------------------------- | ------------------------------------------ |
| Java 项目改接口时容易漏看旧调用方，或 PR 评审意见需要逐条核实 | xg-dev-skills                    | 项目已有覆盖这些场景的开发和审查流程       |
| 复杂功能容易漏需求、漏测试                                    | Superpowers                      | 主要处理小改动，现有 Agent 已能稳定完成    |
| 只想补需求澄清、Bug 诊断、TDD 或代码审查                      | mattpocock/skills                | 项目已经有稳定的等价流程                   |
| 团队要统一 Agents、Hooks、记忆和安全策略                      | ECC                              | 只缺一项代码审查或 TDD 流程                |
| PRD、技术方案经常写不清楚                                     | Doc Co-Authoring                 | 只是改一小段已有文档                       |
| 没有设计系统，AI 生成页面经常千篇一律                         | UI UX Pro Max                    | 项目已经有成熟的组件库和设计规范           |
| 新页面需要围绕产品内容确定视觉方向                            | frontend-design                  | 页面已有明确的视觉稿                       |
| 做产品官网时，首屏看不出产品特点                              | Taste Skill                      | 主要维护后台表单和业务流程                 |
| React / Next.js 页面能跑但性能问题多                          | Vercel React Best Practices      | 项目没有使用 React                         |
| 提交前想补一轮通用代码审查                                    | Code Review Expert               | 项目风险主要来自内部规则，通用检查帮不上忙 |
| PostgreSQL 查询和表结构经常需要返工                           | Supabase Postgres Best Practices | 项目使用 MySQL 或其他数据库                |
| 正在开发 Claude API 应用                                      | Claude API                       | 只在 IDE 里使用 Coding Agent               |
| 想把反复失败的任务沉淀成 Skill                                | skill-creator                    | 没做过无 Skill 基线测试                    |

我的做法是先不用 Skill 跑一次同类任务。模型本来就能稳定完成，就不装；同一个问题反复出现，再去看候选项目的 `SKILL.md`、`scripts/` 和 `references/`，确认它确实补上了缺口，也没有危险命令或过宽权限。

第一次安装尽量限定在当前仓库。连续跑两三个真实任务后，再比较返工次数、执行时间和结果稳定性。没有明显改善就删掉，确认长期有用再考虑全局启用。

具体从哪个开始，取决于最近哪类问题最常返工：代码审查总漏同一类风险，可以试 Code Review Expert；需求还没定清楚 Agent 就开工，可以试 Doc Co-Authoring，或者更轻量的 [`grilling`](https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md)。

这份清单没有默认必装项。能说清一个 Skill 解决什么问题、什么时候触发，以及失效后怎么删，它才值得留在列表里。
