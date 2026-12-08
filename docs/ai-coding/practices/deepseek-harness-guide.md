---
title: DeepSeek Harness 详解：和其他 Coding Agent 的区别、使用技巧与工作原理
description: 系统梳理 DeepSeek Harness（DSH）的定位与核心亮点、7 个实战使用技巧（证据验收、历史会话搜索、上下文排查、/side、/goal、多 Agent、定时任务），以及“一切皆插件”的底层架构与 Cordis 插件机制。
category: AI 编程实战
tag:
  - AI 编程
  - DeepSeek Harness
  - Coding Agent
head:
  - - meta
    - name: keywords
      content: DeepSeek Harness,DSH,AI编程,Coding Agent,Cordis,PTC,程序化工具调用,AGENTS.md,SideChat,AI辅助开发
---

你好，我是小 G。之前分享过几次 [DeepSeek Harness](https://www.deepseek.com/harness/)（简称 DSH）的用法，今天把这套工具系统梳理一遍。

这篇文章从 DSH 的定位和核心亮点讲起，接着分享几个上手就能用的实战技巧，最后拆解它“一切皆插件”的底层工作原理。这可能是你看过最全面的 DSH 使用和技巧总结。

## DSH 是什么？

DeepSeek Harness（DSH）是 DeepSeek 开源的 AI 智能体框架，同时也自带现成的桌面应用和 Web 端。选定一个本地文件夹作为工作区、配好模型后，就能用对话让它读取文件、修改代码、整理资料或执行命令。

和常见的 Coding Agent 相比，DSH 最大的区别在于**把“一切皆插件”做到了框架底层**。多数工具的扩展停留在接入外部工具或 Skill，核心循环和界面是固定的；而 DSH 从模型接入、工具注册、工作区界面到 Agent 循环本身，都以插件形式组织、可以按需替换。这也让它既能像普通桌面应用一样开箱即用，也能按需把 Claude Code、Codex 接入为子智能体，甚至直接给自己扩展界面功能。

![多数 Coding Agent 仅外围扩展工具与 Skill，而 DSH 从模型接入、工具注册、工作区界面到 Agent 循环都以插件形式组织](https://oss.javaguide.cn/projects/mark-dsh-picks/dsh/dsh-everything-is-plugin.webp)

上手方式也很灵活：桌面端从[官网](https://www.deepseek.com/harness/)下载后，登录 DeepSeek 账号或填入 API Key 就能开始用；习惯从终端启动，也可以安装满足项目要求的 Node.js，运行 `npx @deepseek-ai/dsh web` 在浏览器里打开。

![DeepSeek Harness 官网的 macOS 下载按钮和桌面工作区预览](https://oss.javaguide.cn/projects/mark-dsh-picks/dsh/dsh-homepage-download.png)

DSH 也支持自定义模型。打开**设置 → 模型**，选一个你在用的提供商，比如 OpenAI、MiniMax 或 Moonshot，填入对应的 API Key 并保存，就能在会话里选择它提供的模型。如果用的是公司网关或自建服务，选**自定义模型 API**，按网关的地址、协议和模型 ID 配置即可。[模型配置指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/user/guide/providers.zh.md)

![DSH 的模型设置，展开的提供商列表中高亮了 moonshotai-cn](https://oss.javaguide.cn/projects/mark-dsh-picks/dsh/dsh-model-providers.png)

落到实际使用里，它有三个比较突出的特点：

- **同一个工作区里换模型、看产物**：工作区既可以是代码仓库，也可以只是放着会议纪要和表格的普通文件夹。生成 Markdown 报告后，可以边核对原文边让它只改其中一段。在同一个会话里也可以切换模型。文件保存在本机，只有被读入请求的内容会随调用发给所选模型服务。
- **用创造模式给自己加功能**：想把某个高频需求做成 DSH 里的常驻能力，可以直接在创造模式里描述效果，由 Agent 读取插件开发说明、生成并安装插件。相比普通会话临时生成网页，插件下次打开还能继续用；像团队交付前的固定检查项，先在普通会话里跑通内容，等确实需要常驻面板时再做成插件会更合适。
- **支持程序化工具调用（PTC）**：面对几十份构建日志这类按同一规则批量处理的材料，如果让模型逐份通读，大部分输入都会耗在重复堆栈和正常输出上。借助 [PTC](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/ptc-runtime)，模型可以先写一小段程序调用工具做提取和计数，只把排名靠前的错误和少量原文交回来，再决定深挖哪份日志。

## 几个上手就能用的技巧

把 DSH 跑起来之后，想让它稳定干活、少走弯路，下面这几个习惯和内置能力很实用。

### 让 DSH 附上来源或测试结果

与其只说“根据这些材料写周报”，可以直接把验收要求写进任务里：

> 根据本周会议记录和进度表生成 `周报.md`，分为“已完成”和“待跟进”。每项附来源文件。会议纪要和进度表说法有出入的，列出来让我确认。

比如纪要写的是“计划周五上线”，报告却写成了“已上线”。有了来源文件，你能马上核对这一条，也能告诉它具体该改哪句话。处理代码时可以沿用这个办法，让它交付改动文件、实际运行的测试命令和结果。

### 在新会话里查历史对话

写周报时还有一种情况。上周你和 DSH 专门讨论过“灰度发布算不算已上线”，这周的会议纪要里只有“已灰度”三个字。想沿用当时的判断，可以让 DSH 把那段对话找回来。

在“插件 → 添加插件”里输入 `@deepseek-ai/dsh-experimental-session-search`，安装后点“立即启用”。回到写周报的会话，直接用平时说话的方式提要求：

> 找一下上周我们讨论灰度发布的那段对话，列出当时怎么定义“已上线”，附上对应的原话。再按这个口径，核对本周进度表里的灰度项目。

这个插件给模型增加了只读的历史查询工具。[会话查询说明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/experimental/tool-session-query/README.zh.md)里有个容易忽略的条件：新旧会话的工作目录必须完全相同。上周在项目根目录聊的，这周从 `docs` 子目录开会话就搜不到。回到原来的目录，再让它查。

### 检查 DSH 读过哪些文件

**上下文就是模型回答这一步时手头的信息**，包括你的要求、对话历史、项目指令和已经返回的工具结果。把目录选成工作区之后，里面的文件仍然要经过读取或引用，内容才可能进入模型的这次请求。

周报漏了一项进展，先展开会话里的工具记录。只读了纪要，就点名让它补读进度表。两份材料都读过，就让它对照两段原文，解释为何把这项进展归到“已完成”。前一种情况缺材料，后一种情况需要重新判断，追问也该跟着变。

长任务还要分清两个数字。**当前上下文占用**告诉你这一步带了多少材料，**累计 Token 用量**则把多步请求的输入和输出加起来。同一段历史可能被后续请求再次带入，累计用量高时，当前窗口仍可能有不少余量。

如果 Agent 反复用到旧版框架的 API，可以在仓库的 `AGENTS.md` 里交代怎么核对版本。比如先看依赖文件，按仓库里对应版本的文档实现，改完再跑项目规定的检查。启用[工作区指令插件](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/context/agent-instructions/README.zh.md)后，DSH 会在第一次请求时把适用的项目指令交给模型。

![按 AGENTS.md 的指引先查本地文档，再用项目当前版本的 API](https://oss.javaguide.cn/projects/shared/agents-md-version-guard.webp)

### 用 `/side` 开侧聊

SideChat 是可选的实验插件，默认配置不包含它。桌面端安装后，可以在“插件 → 已安装插件”里找到它，中文名叫“侧栏对话”。

![DSH 已安装插件列表中的“侧栏对话”，右侧开关已开启](https://oss.javaguide.cn/projects/mark-dsh-picks/dsh/dsh-sidechat-enabled.png)

下面以 DSH `0.2.3-alpha.3` 的 Web 版为例。先启动一次 Web 版，初始化 `web` 配置，再按[官方插件说明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/experimental/client-ui-sidechat/README.zh.md)在终端运行：

```bash
dsh plugin --profile web add @deepseek-ai/dsh-client-ui-sidechat
```

启用后，主会话输入框的命令菜单里会出现 `/side`。假设 DSH 刚解释完为什么同一份文件会被重复导入，接下来准备改代码。你想弄懂它刚才提到的“幂等”，就可以用 `/side` 打开右侧对话，问一句：“同一份文件连续导入两次，怎样才算幂等？”

侧聊会带上主会话**截至最近一个已完成回合**的历史，所以至少要等第一轮结束才能开侧聊。后续追问留在侧栏，两个对话仍共用项目文件。

### 用 `/goal` 设置任务目标

如果连去重规则都还没定，可以借用 [grilling](https://github.com/mattpocock/skills/blob/72188b29f453b07d5759c56e303e1542cb1cea92/skills/productivity/grilling/SKILL.md) 的做法，让 Agent 按取舍分轮追问，并给出建议。比如先确定发现重复记录时是整批跳过，还是只跳过重复项。选了逐条去重，再问用哪个字段判断两条记录是不是同一条。

![grilling 先追问待定的取舍，再按答复展开下一轮问题](https://oss.javaguide.cn/projects/shared/grilling-decision-tree.webp)

回到修复导入问题的主会话，可以输入 `/goal 修复重复导入：同一份文件连续导入两次，只生成一条记录。补上回归测试，运行测试并报告结果。`

在支持自动续行的配置下，DSH 会围绕这个目标继续工作。需要先确认业务规则时，用 `/goal pause` 暂停，确认后用 `/goal resume` 恢复。

### 用多个 Agent 分头做任务

准备版本发布时，一项工作是从发布计划里找出承诺交付的功能，另一项是从 Git 记录里确认实际合入的改动。这两份材料可以分头查。你可以要求主会话把前者交给一个子 Agent，带回文件出处，把后者交给另一个，带回提交号，再由主会话对照差异。

拆任务时，写清楚每个子 Agent 要交回什么。计划里说“支持批量导出”，提交记录只能证明加了按钮，这一项就应列为待验证。简单改一份文件时，一个 Agent 顺着做更省事。需要把多项任务的负责人和依赖关系都记下来时，再启用实验性的[智能体团队](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/team/agent-team/README.zh.md)。成员默认共用一份代码，并行写文件还得安排好各自负责的范围。

### 给重复任务设定时

手动生成的一期周报已经合用，就可以让 DSH 每周五下午按同样要求生成下一期。把时区、材料目录和输出文件名说清楚，例如每次按日期保存，方便下周翻看。建好后到侧栏“自动化任务”核对下次运行时间。

如果每份周报都独立取材，在“执行位置”里选“每次新建会话”。如果想让下周的周报接着跟进这周的待办，选“新建会话并复用”。DSH 会在首次运行时创建会话，之后每周沿用它。

![DSH 每周项目进展汇总的设置，执行位置可选“新建会话并复用”或“每次新建会话”](https://oss.javaguide.cn/projects/mark-dsh-picks/dsh/dsh-weekly-report-schedule.png)

## DSH 插件推荐

想挑几个插件试试，可以先看我整理的[《DeepSeek Harness 插件》](./deepseek-harness-plugins)。如果手头已经有具体任务，也可以去 [DSH 插件导航](https://dshnav.com/) 按用途找插件，装之前看看安装条件和已知限制。

## DSH 所说的“一切皆插件”，到底包括哪些部分？

DSH 的插件可以按用途分成两类。**面向用户的交互和扩展插件**提供侧聊、历史会话搜索这类按需启用的功能。想给工作区挑扩展，可以看[《10 个值得装的 DeepSeek Harness 插件》](./deepseek-harness-plugins.md)。

**Agent 内核的基础插件**负责让任务跑起来。按[官方架构文档](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/docs/architecture.zh.md "官方架构文档")，可以先看四块核心能力。

- **模型接入**负责向模型发请求、接收响应。
- **工具与文件系统**负责登记和执行工具，例如读取本地文件。
- **会话日志**记录消息、工具调用和执行结果。
- **Agent 循环**负责把模型请求和工具执行接起来，一步步推进任务。

![DSH 插件列表示例，语音输入、终端、Agent 循环和子智能体都列在其中](https://oss.javaguide.cn/projects/mark-dsh-picks/dsh/dsh-plugin-list.png)

### Agent 循环怎样处理一次 `read`

假设你手头有一个飞机动画的代码文件，想让 DSH 先弄清速度怎么算，再把速度改成原来的两倍。第一步是把代码读出来。

**Agent 循环（Agent Loop）** 负责把工具执行接到模型请求里。它执行模型请求的工具，再带着工具结果向模型发起下一次请求。

1. 循环组织任务要求和可用工具的说明，通过模型适配器发给模型。模型看到 `read` 能读文本文件，就带着文件路径发出调用请求。
2. Harness 从工具注册表找到 `read`，文件工具再请文件系统服务读取指定路径。读到了就返回带行号的代码片段，文件不存在等情况则返回错误。
3. 循环把工具调用和结果记入会话日志，再把结果带进下一次模型请求。代码片段里如果少了速度计算所依赖的函数，或者文件太长、一次没读完，模型可以再请求读取。

![一次 read 经文件工具和文件系统服务执行](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-plugins-read-flow-v2.webp)

这四块能力都有对应的插件实现，可以通过配置替换。例如，换模型适配器可以继续沿用文件工具，换成兼容的文件系统后端也可以沿用 `read` 的参数和结果格式。能否换上就用，取决于新实现是否遵守对应的接口约定。

![模型接入、执行工具、调用记录和 Agent 循环都可以替换](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-plugins-replaceable-parts-v2.webp)

### 插件怎么找到服务、排好启动顺序

**Cordis** 是 DSH 底层的插件框架，可以把它想成一个服务登记台。插件把自己提供的服务登记到共享上下文 `ctx`，其他插件按约定的名字来找。依赖的服务什么时候就绪，也由 Cordis 跟踪。

![Cordis 官方文档中的五个核心概念](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-cordis-primer-user-screenshot.png)

比如，文件工具通过 `ctx.tools` 登记 `read`，让 Harness 能把工具说明发给模型，也能在收到调用时找到执行代码。文件工具负责参数说明、参数校验和结果格式，真正的文件读写交给 `ctx.fs`。

文件工具靠源码里的 `inject` 声明自己启动前需要哪些服务。

```typescript
export const inject = ["tools", "fs", "systemPrompt", "workingDirectory"];
```

这里列的是工具注册表、文件系统、系统提示词和工作目录服务。Cordis 等四项服务都就绪，才启动文件工具插件，由它登记 `read` 等工具。启动顺序由这份依赖声明决定。

![文件工具声明依赖，就绪后才登记 read](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-plugins-inject-v2.webp)

### 有了修改工具，为什么还可能改不了文件

DSH 读到了飞机动画的代码，也找到了修改工具。接下来能不能把速度改成两倍，要分别看三项条件。通过其中一项，仍要满足其余适用的条件。

1. **文件系统允许访问这个路径吗？** 当前的文件系统服务决定哪些路径可以读写。能读取目标文件，只说明读取请求通过了路径检查。
2. **文件自读取后变过吗？** 启用可选的[文件观察策略插件](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/fs/fs-observation-policy/README.zh.md "文件观察策略插件")后，覆盖或编辑已有文件前，要先读取它。如果 DSH 读完代码，你又在编辑器里保存了改动，策略会拒绝基于旧版本的写入，DSH 得重新读取再改。新建文件走创建规则，无需先读到文件内容。
3. **沙箱当前允许写入吗？** 使用沙箱后端时，写入还得符合当前的权限模式。比如在只读模式下，即使文件读到了、版本也对，写入仍会被拦住。

![读取、观察策略和沙箱模式是分开的条件](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-plugins-write-gates-v2.webp)

只想审查代码时，可以在提示词里写明“只读和解释代码”。这会指导模型怎么做。要强制拦住写入请求，就得靠工具和文件系统的权限配置。

### 卸载插件会清理哪些东西

卸载文件工具插件后，Harness 会撤掉它按生命周期登记的工具。插件注册的提示词片段和事件监听也一样。接入这套机制时，插件可以提供清理函数，也可以使用 Cordis 的辅助方法，框架会在卸载时自动清理这些注册。

如果文件里的速度已经改成了两倍，卸载插件后再打开文件，看到的还是修改后的代码。要恢复原来的速度，得另行撤销改动或从版本记录还原。第三方插件造成的外部副作用也一样，是否清理取决于插件有没有专门处理。

![卸载清理工具注册，磁盘上的文件保持原样](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-plugins-unload-v2.webp)

### 日常使用，先从一套预设开始

日常使用可以先选官方的 **Agent 预设（preset）**。一套预设就是一组配好的插件，决定 Agent 有哪些工具、会用到哪些提示词。

按[预设文档](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/preset/agent-preset/README.zh.md "预设文档")，修改预设只影响之后新建的 Agent。所以改完要新建一个 Agent 来验证。

Flask 的作者 Armin Ronacher 在[原帖](https://x.com/mitsuhiko/status/2088189145952731317 "原帖")中提到，Harness 还有不完善的地方，也让他重新思考了自己团队的一些技术选择。具体的插件组合是否好用，仍要看任务结果。

![Armin Ronacher 对 DeepSeek Harness 的评价](https://oss.javaguide.cn/temp/xgai/dsh/deepseek-harness-plugins-armin.png)

我建议先把默认配置用顺。真有一个工具缺了，或者想增加一道结果检查，再改对应的插件配置。每次只改一处，用同一个小任务复跑，看模型能不能拿到工具、调用能不能成功，以及任务能不能继续。新增插件时，也检查它需要的服务是否齐全、版本是否兼容。

## 总结

DeepSeek Harness（DSH）是 DeepSeek 开源的 AI 智能体框架，自带桌面端和 Web 端。选好工作区、配好模型，就能让它读文件、改代码、执行命令。它的核心特点是“一切皆插件”：从模型接入、工具调用到 Agent 循环，都可以通过插件配置或替换。
