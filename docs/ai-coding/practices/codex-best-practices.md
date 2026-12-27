---
title: Codex 使用指南：配置、AGENTS.md 与 Agentic 工作流
description: 结合 OpenAI 官方文档和 Codex CLI 社区实践，讲清 Codex 的任务描述、计划阶段、AGENTS.md、config.toml、权限控制、MCP、Skills、Subagents、Hooks 和 Scheduled Tasks。
category: AI 编程实战
head:
  - - meta
    - name: keywords
      content: OpenAI Codex,Codex CLI,AI编程,AGENTS.md,Agent Skills,MCP,Subagents,Hooks,Scheduled Tasks,AI辅助开发
---

你好，我是小 G。之前陆陆续续跟大家分享过不少 Codex 使用技巧，反馈很不错。这些技巧散在好几篇文章里，想回头找一句提示词，有时还得挨篇翻。这次干脆做个总结，按我平时做项目的习惯，把这些用法从头到尾理了一遍。

刚开始用 Codex 的朋友，可以先看前半部分，跟着登录失败的例子，看我怎么交代任务、接着上次的线索排查，再对着测试和 diff 验收改动。已经在项目里天天用的，可以直接从后半部分的 `AGENTS.md` 和 `config.toml` 看起，再按需要翻权限设置、MCP、Skills、子 Agent 和定时任务。文中也放了我用的提示词，换成你自己的项目就能试。

## 交代任务：登录失败了，第一条消息怎么写

先从一个常见的 bug 说起。用户已经登录了，用了一阵，点开下一页却又被送回登录页。这时候，你发给 Codex 的第一条消息可能只有这么一句：

```text
帮我优化一下登录逻辑。
```

“优化”可以指登录页打开得慢，也可以指旧客户端读不出返回值。假设这次出错的是会话刷新：用户的 session 过期了，refresh token 还有效，照理说不用重新登录。我想让 Codex 查的是这次刷新为什么失败。

```text
目标：修复用户 session 过期后 refresh token 仍有效但刷新失败的问题。
上下文：重点阅读 src/auth、src/session 和 AuthControllerTest。
约束：不要改数据库表结构，不要引入新依赖，保持现有 Result<T> 返回格式。
完成标准：补一个能复现问题的测试，修改实现后运行相关测试，并汇报命令和结果。
```

这里的目标、上下文、约束、完成标准，对应 OpenAI 指南里的 Goal、Context、Constraints、Done when。如果手头有失败测试，直接贴它的报错和堆栈。问题只在浏览器里出现，就贴刷新请求的参数和控制台输出。至于“可能是缓存没清”，可以留给 Codex 对着这些材料查。

## 接手陌生项目或跨模块改动，先理清调用链

如果连 session 写在哪儿都说不上来，第一轮我会请 Codex 带我读代码。已经找准位置的小改动就简单得多，比如补日志、改文案或修字段映射，直接改完看 diff、跑对应测试就行。

```text
不要修改文件。
请解释用户登录流程，从 HTTP 请求进入到 session 写入为止。
列出关键类、方法、配置项，以及你认为需要人工确认的隐式约束。
```

回答里我最想看到的是写 session 的那个方法。有了文件名和方法名，就能往回找调用方，看看旧版客户端会不会绕到另一条登录分支。

碰到要拆的函数有 600 多行，或是一个偶尔才出现的超时，我会先用计划模式（Plan）。支付回调也是个好例子：回调到了以后，哪一步扣库存？这得先顺着代码走一遍。

```text
先进入计划阶段，不要修改文件。
阅读 src/payment、src/order 和相关测试，搞清楚支付成功后库存扣减的调用链。
请输出关键文件、当前流程、可能修改点、风险点和建议验证命令。
```

从它给的文件里找到支付回调和实际扣库存的位置。两步是否在同一个事务里，会影响接下来怎么改。核实了再问：

```text
基于刚才的分析，给出一个分阶段计划。
每个阶段写清楚要改哪些文件、补哪些测试、怎么验证。
不要开始实现，等我确认。
```

计划里如果动到了支付、权限或数据迁移，还要把历史约定对上。比如关掉灰度开关，老客户端走的那条分支是否还在？这类问题最好在改实现前定下来。

## 可视化演示（Visualize）：把断点续传做成能点的交互页

我做知识库网站时，拿讲大文件上传的那篇试过一次。有个细节，光看进度条还真看不出来：第 2 块已经存到了服务端，确认消息却在半路丢了。等网络恢复，客户端会把第 2 块再传一遍，还是从第 3 块接着传？

在 Codex 桌面端的输入框里敲 `@v`，选中 [Visualize](https://learn.chatgpt.com/zh-Hans/docs/visualizations)，把想试的断网时机告诉它，就能在回答里点着看。

![断点续传演示：第 2 块在“客户端已确认”一行是横线，在“服务端已保存”一行是对勾](https://oss.javaguide.cn/github/javaguide/ai/coding/codex-upload-reconnect.png)

看图里第 2 块对应的两行：“客户端已确认”还是横线，“服务端已保存”已经打了勾。点一下“模拟重连”，这个演示里的客户端会先查服务端存了哪些块，所以下一次发的是第 3 块。

想把演示留下来，用浏览器随时打开，可以把讲断点续传的那段原文贴给 Codex，再加上这句：

> 帮我把这段做成一个 HTML 文件，双击就能玩。让我自己选在哪一步断网，再点“重连”。我想看清楚客户端以为传到了哪一块，服务端又实际存了哪几块。

## 用 Steer 纠正当前任务，用 Queue 留下后续工作

你让 Codex 查登录超时，它却准备重构整个认证模块。这句话要赶在它动手前送进当前这轮，用得上 [Steer（引导）](https://learn.chatgpt.com/docs/prompting#steering-and-queuing)：

> 先定位登录请求在哪一步超时，只改修复需要的代码。如果确实要动公共认证逻辑，先告诉我原因。已经改过的无关文件，请列出差异，我来确认哪些要撤回。

消息已经发出去了，却还排在桌面端输入框上方？点这条消息右侧的“引导”就行。换成“修好以后帮我写份排查说明”，留在 **Queue（队列）** 里更合适，等下一轮再做。

![输入框上方的排队消息，右侧有“引导”按钮](https://oss.javaguide.cn/github/javaguide/ai/coding/codex-steer-queued-message.png)

桌面端可以在 [设置 → 常规 → 跟进处理方式](https://learn.chatgpt.com/docs/reference/settings#general) 里选默认行为。在 Codex CLI 里，任务运行中按 `Enter` 引导当前轮，按 `Tab` 排到下一轮。Steer 生效前已写进文件的改动会保留，回退前看一下 diff，留意哪些是你原先就有的修改。

## 恢复与分叉会话：resume、/fork 与 Worktree

昨天查到刷新请求失败，今天想接着看响应里的错误码，在项目目录运行 `codex resume`，选回昨天那次对话就行。日志和已经排除的原因都在里面，接着问“上次失败的那次刷新，服务端返回了什么？”就能往下查。

如果还想看看会不会是旧客户端缓存了过期的 token，可以在原对话里用 `/fork`。新对话带着分叉前的排查记录，直接让它“沿用刚才的日志，只查客户端读写 token 的地方，列出支持和排除缓存问题的证据”。原对话还能接着查服务端。

等到两边都要改代码，再给两套修法各开一个 Git worktree，从同一个提交开始。一边改客户端的缓存处理，另一边改服务端的刷新逻辑，各自在自己的目录里跑同一个失败用例。单用 `/fork` 只分开了聊天记录；两个会话如果还指向同一目录，改的仍然是同一份文件。

## 怎么验收 Codex 的改动

### 修 Bug，先复现，再按原步骤验证

手上只有报错时，我会把失败测试、日志和复现步骤放在同一条消息里，让 Codex 先查出问题发生在哪一步：

```text
下面是失败测试、错误日志和复现步骤。
先定位根因，不要马上改代码。
找到根因后，先补一个能复现的测试，再修改实现。
完成后运行相关测试，并说明为什么这个测试能覆盖问题。
```

要是位置已经找到了，就盯住那个失败测试。下面这句“两三轮仍失败就停”也有用，方便你决定要不要换个假设：

```text
先补一个失败测试复现这个问题。
确认测试失败后再改实现。
改完运行相关测试。
如果连续两三轮仍失败，停止并汇报当前阻塞点和证据，不要继续盲改。
```

登录超时还有一步得人来交代：按用户当时的操作走一遍。

> 改完后，在测试环境按原来的步骤登录一次。登录成功、相关测试也通过，就告诉我结果。如果没法复测，说明卡在哪一步。

有时本地测试明明可以直接跑，Codex 写完代码却停了。不妨翻一下项目规则：如果里面写着“改完等我审阅”，把它收窄到真正需要你拍板的地方，比如动公共认证逻辑。要是测试一直卡在同一处，先看看哪些假设已经排除了，再决定怎么试。

比如支付回调送来了两次。两次都返回成功，也可能已经多扣了一次库存，所以这个用例要盯住库存数量：

```text
先不要改实现。
为 OrderStatusService 写一个失败测试，覆盖已支付订单重复回调时不能重复扣库存的场景。
测试失败后再改实现，直到测试通过。
```

### 验收前端，把要看的页面和操作写进任务

做后台运营页时，我更关心手机上那张表还能不能看清。只说“现代、简洁”，很容易拿回来一个带大块渐变背景的营销页。把项目里现成的筛选区、分页和配色指给 Codex，要求它打开页面看实际效果：

```text
这是后台运营页面，信息密度优先，不要营销页风格。
使用现有 Ant Design 组件，不新增 UI 库。
参考 src/pages/UserList.tsx 的筛选区、表格和分页布局。
主色沿用 CSS 变量，不要新增渐变背景。
完成后启动本地页面，检查移动端和桌面端是否有文本重叠。
```

页面跑起来后，假设手机宽度下订单表格的“操作”列被挤到了屏幕外。把页面放在 Codex 桌面端的内置浏览器里，横向滑到那一列，直接标注按钮，把要求留在对应位置：

> 手机宽度下，打开订单列表就要能看到并点到这个按钮。桌面端沿用现在的布局。改完用刚才的宽度重新打开列表，点一次给我看。

### 审查改动，对着 diff 看证据

在 CLI 里用 `/diff` 看改了哪些文件，用 `/review` 审未提交的改动或指定提交。如果只关心这个分支会不会引入回归，可以这样要求：

```text
Review current branch against main.
Focus only on correctness, transaction boundaries, null handling, and missing tests.
Return findings ordered by severity with file and line references.
Do not comment on style unless it can cause a bug.
```

我通常会对着 diff 核对这几件事：

- **影响范围**：点开它标出的那几行，看看改动会不会影响权限、兼容性或数据一致性。
- **改了哪些文件**：它说“只改了测试”，diff 里就应该只有对应的测试文件。
- **验证结果**：失败用例改之前怎么报错，改之后跑出了什么？lint 和构建实际跑了哪项？
- **上线准备**：要上线的话，还有什么得人来查？出了问题怎么回滚？

想知道这个分支相对主分支解决了什么，可以直接问：

```text
Prove to me this works. Compare the diff against main and show the evidence.
```

如果实现已经能跑，但为了处理一个边界条件绕了好几层，再让它带着刚弄清楚的上下文提一个更简单的方案：

```text
Knowing everything you know now, scrap this approach and propose the simpler implementation.
```

## 用 AGENTS.md 维护项目约定

### 和 Claude Code 共用一份基础规则

Codex 反复跑错的测试命令、不能手改的生成目录、旧客户端依赖的接口字段，都适合写进 `AGENTS.md`。同一个仓库也用 Claude Code 的话，在 `CLAUDE.md` 里导入它，再补几行 Claude Code 专用的说明就行。

![多智能股票分析项目中的 CLAUDE.md 和 AGENTS.md](https://oss.javaguide.cn/github/javaguide/ai/coding/claude-agents-md.png)

```markdown
@AGENTS.md

## Claude Code 特定指令

- 使用 plan mode 处理 `src/billing/` 下的改动。
```

项目里如果已经有 `CLAUDE.md`，先把两边共用的几条抽出来。也可以用 `/init` 起个草稿，记得去项目脚本里核对它写的启动和测试命令。

### 全仓共用的放根目录，模块约定就近放

Codex 启动时，按这个顺序读规则：

1. 先看配置目录（通常是 `~/.codex/`）。先找 `AGENTS.override.md`，找不到再读 `AGENTS.md`。
2. 再从仓库根目录一路读到当前工作目录。每层最多读一份，依次找 `AGENTS.override.md`、`AGENTS.md` 和配置里列出的备用文件名，找到一份就继续往下一层。

要临时替换某一层的说明，就在同目录放一份 `AGENTS.override.md`。某个模块有自己的约定，就放在那个模块下。规则有冲突时，越靠近工作目录的优先级越高。

项目指令合并后的大小受 `project_doc_max_bytes` 限制，默认是 32 KiB。拿不准一行有没有必要留，我一般会问：

> 这行删掉以后，Codex 会不会更容易犯错？

项目大了，可以把根目录的文件当索引。我在 [一文搞懂 Harness Engineering](https://javaguide.cn/ai/agent/harness-engineering.html) 里提过，OpenAI 项目中的 `AGENTS.md` 大约 100 行，详细设计、执行计划和质量评级都放在 `docs/` 里。

文档入口旁边最好写清楚什么时候读。[OpenAI 的项目规则示例](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra#up-to-date-agentsmd) 给了一个很实用的写法：调整服务边界时读 `architecture.md`，改表结构时读 `database.md`，准备部署时读 `deployment.md`。这样改个错别字，也就不用把三份文档全翻一遍。

### 让 Codex 对照代码审查旧规则

我让 Codex 检查 AI 模拟面试项目 `interview-guide` 时，它翻出了一条旧约定：“每个 `@RateLimit` 是独立维度，分别执行 Redis Lua 滑动窗口。”如果照这句话实现，先扣全局额度，再发现当前 IP 超限，这个请求没放过去，全局额度却少了一份。

我去看了 `RateLimitAspect`：切面收齐同一方法上的限流维度，只调一次 Lua 脚本。脚本先把每个维度都检查一遍，全部通过才扣额度。集成测试里有个数很直观：全局额度是 10，第一次请求用掉 1 份。第二次请求撞上 IP 限流，断言里全局额度写的仍然是 9。这次我核对的是实现和测试里的断言，没改规则，也没跑这组测试。

![Codex 在 AI 模拟面试项目中对照规则文件和实现，列出审查建议](https://oss.javaguide.cn/github/javaguide/ai/coding/codex-interview-guide-audit.png)

同一次审查还翻出一条 `npm run lint`。命令写在验证 Skill 里，项目的 `frontend/package.json` 里却没有 `lint` 脚本。想在自己的项目里查类似问题，可以这样问：

```text
只读检查这个项目的 AGENTS.md 和相关 Skills。把业务约定和当前代码、测试对一遍，把检查命令和项目脚本对一遍。
再看看哪些任务会误触发 Skill、读到无关文档，或者在本来可以继续验证的地方停下来等我。
每项贴出文件位置、规则原句和判断依据，再给最小修改 diff。只能推测的影响请单独说明。
保留业务约束、权限和必要验收。这轮先给建议，不改文件。
```

拿到建议，先挑一条能核实的改。比如修正限流说明后，可以另开对话，问“IP 已经超限，这个请求还会占全局额度吗？”，再核对它能否指出 Lua 脚本在哪一步返回。

### 把旧客户端依赖的接口约定写进 PR 审查规则

假设有人把登录接口的 `expires_in` 改成 `expiresIn`，服务端照样能编译，旧版客户端却读不到有效期。这层依赖很难从当前 diff 里看出来，适合写进登录服务的 `services/auth/AGENTS.md`，让 [Codex 的 GitHub 代码审查](https://learn.chatgpt.com/docs/third-party/github#customize-what-codex-reviews) 在审查这个目录时一并核对。

```markdown
## Code Review Rules

- 旧版客户端从 `/v1/login` 的 `expires_in` 字段读取有效期，单位是秒。
  新增字段可以兼容，删除、改名或改变单位会影响旧客户端。需要这些改动时，请另开接口版本并说明迁移办法。
```

仓库接入 Codex 并启用代码审查后，在 PR 评论里发 `@codex review` 即可请求审查。要验证这条约定，可以给 CI 补一个接口契约测试，检查响应里仍有旧字段、有效期仍以秒计。

## `config.toml` 管客户端行为

`AGENTS.md` 是项目说明，`config.toml` 是 Codex 客户端自己的配置。

个人默认值放在 `~/.codex/config.toml`，团队共用的项目配置放在 `.codex/config.toml`。同一项配置看起来没生效时，按 [配置优先级](https://learn.chatgpt.com/docs/config-file/config-basic#configuration-precedence) 从上往下找：

1. 本次启动的 CLI 参数和 `--config`。
2. 受信任项目的 `.codex/config.toml`，更靠近工作目录的配置优先。
3. `--profile` 选中的 `~/.codex/<profile>.config.toml`。
4. 用户配置、工作区下发的云端默认值（如有）、系统配置（Unix 上通常是 `/etc/codex/config.toml`），最后是内置默认值。

项目未被信任时，项目目录里的配置、Rules 和 Hooks 都会跳过。

在自己的开发仓库里，可以先用下面这组设置，让 Codex 在工作区改文件、跑验证，需要扩大权限时再请求确认。

```toml
approval_policy = "on-request"
sandbox_mode = "workspace-write"
```

`approval_policy = "never"` 表示不请求审批，能执行哪些操作仍由沙箱决定。临时 worktree 可以隔开代码改动，需要隔离文件访问或凭据时，还得用沙箱、容器或测试账号。

Hooks 当前默认启用。如果你确实要关闭，再在 `config.toml` 里设置：

```toml
[features]
hooks = false
```

## 沙箱、Rules 和 Hooks 分别有什么用

| 能力               | 主要解决什么                   | 适合放什么                                   |
| ------------------ | ------------------------------ | -------------------------------------------- |
| `AGENTS.md`        | Agent 工作说明                 | 项目规则、常用命令、目录约定、验收标准       |
| `config.toml`      | Codex 客户端配置               | 模型、sandbox、approval、profile、MCP 等配置 |
| Rules              | 命令级 allow / prompt / forbid | 哪些命令可放行、哪些必须确认、哪些禁止       |
| Hooks              | 生命周期脚本                   | 检查、审计、格式化、上下文注入               |
| sandbox / approval | 最终执行边界                   | 文件系统、网络、命令执行和人工确认策略       |

拿 `rm -rf dist` 来说，要拒绝这条命令在沙箱外执行，可以在 `~/.codex/rules/default.rules` 写一条 [命令规则](https://learn.chatgpt.com/docs/agent-configuration/rules)。下面的 `pattern` 只匹配命令前缀，`dist` 是用来检验这条规则的例子。Rules 目前仍是实验功能。

```python
prefix_rule(
    pattern = ["rm", "-rf"],
    decision = "forbidden",
    justification = "不要让 Codex 执行递归强删；请人工确认具体目录后手动处理。",
    match = [
        "rm -rf dist",
    ],
)
```

[Hooks](https://learn.chatgpt.com/docs/hooks) 适合在固定时机做检查。比如：

- `UserPromptSubmit`：提交提示词时，检查输入里是否误贴了 API key。
- `PostToolUse`：编辑文件后，跑一遍格式化。
- `Stop`：结束前，跑校验脚本。

还可以按需要监听其他事件：

- 工具调用和权限申请：`PreToolUse`、`PermissionRequest`。
- 上下文压缩前后：`PreCompact`、`PostCompact`。
- 会话启动和子 Agent 的运行：`SessionStart`、`SubagentStart`、`SubagentStop`。

> **脚本信任**：非托管命令 Hook 会执行本地脚本，首次使用和内容变更后都要检查并信任。
>
> **并发执行**：同一个事件匹配的多个命令 Hook 会并发启动。如果校验依赖格式化的结果，就把这两步写进同一个脚本，按顺序执行。

日常开发还要看 Codex 能拿到哪些文件和凭据：

- 不把生产数据库密码、云厂商长期 token、SSH key 暴露给 Codex。
- 不让它默认读取 `.env`、证书、数据库 dump、生产日志和私钥目录。
- 不让它直接操作生产环境，除非有临时凭据、审批和审计。
- 不允许默认 push 到主分支或强推远端分支。
- 不在无隔离环境里执行来源不明的远程脚本。

需要后台任务操作受限资源时，给任务单独的测试账号或短期凭据，保留操作日志、命令输出、diff、审批记录和回滚办法。

## 用 MCP 接入文档、日志和外部工具

报错在 Sentry，需求在 Linear，设计稿在 Figma，PR 讨论在 GitHub。经常需要把同一类材料复制给 Codex，就可以用 [MCP（模型上下文协议）](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) 接入对应服务，让它在授权范围内查询。

![MCP 图解](https://oss.javaguide.cn/github/javaguide/ai/skills/mcp-simple-diagram.png)

Codex 支持本地启动的 STDIO 服务，也支持 Streamable HTTP 服务，后者可用 Bearer token 或 OAuth 认证。比如接入 Context7 查开发文档：

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
```

加完之后，可以在 TUI 里用 `/mcp` 看当前服务器状态。

经常改前端，可以接浏览器或 Playwright。接入时我会按实际需要的操作给权限：

- 查文档、错误日志、Sentry 告警或 PR 内容，给只读权限就够了。
- 创建 issue、评论 PR、更新测试文档，限定可写的仓库或工作区。
- 发版、修改生产配置、删除云资源，单独审批，使用最小权限的短期凭据并保留审计记录。

自己维护 MCP Server 时，把跨工具的工作流程、约束和限流要求写进初始化响应的 `instructions` 字段。最重要的说明放在前 512 个字符里，Codex 在选择工具时就能看到。

## 把重复流程写成 Skill，给它明确的触发条件

项目的启动命令和错误码约定写进 `AGENTS.md`。像审查 Java 服务层、按 TDD 写功能、核对技术文章的来源和配图，这类只在特定任务里用得上的步骤，可以写成 [Agent Skill](https://javaguide.cn/ai/agent/skills.html)。Codex 先看名称和描述来决定要不要用，选中后才读 `SKILL.md`，需要时再去翻参考文件。

![Agent 用 Skill 名称和描述匹配任务，未命中则跳过，命中后读 SKILL.md 并按需查资料](https://oss.javaguide.cn/github/javaguide/ai/coding/skills/skill-loading-e9af18573f.webp)

比如审服务层改动时，你每次都要查事务、空值和回归测试，就可以把下面这份 `SKILL.md` 放在项目的 `.agents/skills/java-service-review/` 目录下。

```markdown
---
name: java-service-review
description: Review Java service-layer changes for transaction boundaries, null handling, logging, and regression tests.
---

Use this skill when reviewing Java service-layer changes.

Input materials:

- Current diff or target files.
- Related tests and error logs, if available.

Steps:

1. Read the changed service methods and related tests.
2. Check transaction boundaries, null handling, logging, and regression coverage.
3. Return findings with file and line references.

Do not rewrite code unless the user explicitly asks.

Done when:

- Findings are ordered by severity.
- Each finding explains the risk and a concrete fix direction.
```

- **触发条件太宽**：只想把“保存”改成“保存设置”，Codex 却开始研究配色？看看界面设计 Skill 的 `description`。把“修改前端代码时使用”收窄到“创建页面，或调整布局、配色等视觉样式时使用”，再用“改按钮文案”和“重排页面布局”试试它能否选对。
- **两个 Skill 总被同一个任务触发**：把各自负责的动作写进描述，让 Codex 能按任务选。
- **一个 Skill 的步骤太长**：入口只留适用条件和流程，把设计检查、发布步骤拆到各自的参考文件，用到哪一步再读哪一份。

想用现成的，可以看 [AI 编程 Skills 选型清单](https://javaguide.cn/ai-coding/practices/programmer-essential-skills.html)。比如 Superpowers 里有 TDD、代码审查、Spec、Git worktree 和子 Agent 协作流程。安装前翻一下正文、`scripts/` 和 `references/`，看看它会执行哪些命令、需要什么权限。

## Subagents 适合处理支线调查

查 Bug 时，有时要翻几十个文件、对好几轮日志。几条线索互不依赖，就可以把其中一条交给 [子 Agent](https://learn.chatgpt.com/docs/agent-configuration/subagents)，只让它带回结论和文件位置。主对话还能接着查别的。要是只改一个 DTO 字段，一个会话就够了，多开的 Agent 各自也要调用模型和工具。

比如一次分支审查，安全、并发、测试和可维护性可以各看各的。这里值得写明“等它们都查完”，否则你要看的几份意见还没收齐：

```text
Review current branch against main.
Spawn one subagent for each topic: security, concurrency, tests, maintainability.
Wait for all agents, then summarize findings with file references and severity.
Do not modify files.
```

要让它读代码，内置的 `explorer` 就合适。需要实际动手修复，可以用 `worker`，一般任务交给 `default`。CLI 里用 `/agent` 查看会话。子 Agent 也受沙箱限制，有审批弹出来，先看看是哪一个在申请。

如果有一套审查要求要反复用，可以把自定义角色写成 TOML 文件。只给这个项目用就放 `.codex/agents/`，个人跨项目用的放 `~/.codex/agents/`。

## 用 Scheduled Tasks 定时运行已经跑通的任务

例如想每天早上知道哪些 CI 失败了，可以先在普通对话里试一句：

> 扫描这个仓库最近 24 小时的 CI 失败记录，按可能的原因归类，附上对应的运行链接。只汇总结果。

拿这份汇总和 CI 的运行列表对照，找一条失败记录点进去，看它写的原因能不能在日志里找到。手动试几次都靠谱，再设成每天早上的 [定时任务](https://learn.chatgpt.com/docs/automations?surface=app)。汇总告警、看最近的提交、写每周发布说明也可以这么做。仓库、时间范围和要交付的内容写在任务里，反复用到的处理步骤可以引用 Skill。

设定时任务时，我会核对这四项：

- **会话模式**：需要沿用讨论记录，就放在原会话里。独立任务按保存的提示词运行。
- **桌面端运行条件**：任务要读本地项目，电脑就得开机，Codex 桌面端也得保持运行。
- **工作目录**：Git 仓库可以选项目目录。想和手头的改动分开，就给任务选单独的 worktree。
- **权限**：后台任务沿用沙箱设置。像上面这样只汇总 CI 失败记录，给只读权限就够了。

## 常用命令速查

CLI、桌面端和 IDE 扩展的命令会有差别，用时可以在当前客户端输入 `/` 查看。

| 分类       | 命令                              | 用途                                         |
| ---------- | --------------------------------- | -------------------------------------------- |
| 会话设置   | `/permissions`、`/model`、`/fast` | 调整权限、选择模型或切换快速模式             |
| 会话状态   | `/status`、`/clear`               | 查看当前状态或清空当前对话                   |
| 任务规划   | `/plan`、`/goal`                  | 进入计划模式或设置任务目标                   |
| 改动审查   | `/diff`、`/review`                | 查看文件差异，审查未提交的改动或指定提交     |
| 上下文     | `/compact`                        | 长对话里排查记录太多时，压缩上下文           |
| 回复与记忆 | `/copy`、`/memories`              | 复制最近的回复或管理记忆                     |
| 扩展能力   | `/agent`、`/mcp`、`/hooks`        | 查看子 Agent 会话、MCP 服务状态或 Hooks      |
| 插件与技能 | `/plugins`、`/apps`、`/skills`    | 查看插件、应用或可用的 Skills                |
| 恢复与分叉 | `/resume`、`/fork`                | 接着之前的对话排查，或从当前对话分出一条思路 |
