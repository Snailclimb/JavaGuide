---
title: 15 个 Gemini 和 Antigravity 实用技巧
description: 结合知识书架的实际案例，介绍如何搭配 Codex、Gemini 和 Antigravity 审方案、验收页面、核对文档和维护项目规则。
category: AI 编程实战
tag:
  - AI 编程
  - Gemini
  - Antigravity
---

你好，我是小 G。

上次跟大家聊 Gemini 和反重力，反馈挺不错的，[那篇文章](https://mp.weixin.qq.com/s/LGWW-gB3iAJIbeiqFYYCAg)已经有 4 万多次阅读，转发也过了 1000 次。

我开的是 Codex 20 X，额度比较多，平时就拿它当主力。需求一般在 Codex 里聊，方案定稿前让反重力帮我看看，前端页面也常交给反重力里的 Gemini 来写。

## 写代码前，把需求和业务规则说清楚

### 让 Codex 操作 Antigravity，一起审方案、写前端

我习惯在 Codex 里把需求聊清楚，再让它直接找 Antigravity 审一遍，看看有没有不合理或者漏掉的点。然后，我只需要做最终的审核就可以了。

写前端的话，我也不会让 Codex 来，审美真的差点意思。审美这块，做的最好的还是 Claude，应该是内置了一套顶级的设计规范。Gemini 的话，整体也还不错，比 Codex 写出来的页面好看很多。

做知识库后台时，我让 Codex 把需求写进《开发一个轻量化的后台管理》，再让 Antigravity 审一遍。它问到了订单补发：

- 读者付了款，页面却只显示“未开通”，站长怎么知道是还在发放，还是发放失败、需要补发？
- 要是读者本来就是会员，补发的天数又从哪天算？

Codex 把这两个问题记在文末，标成“待确认”，等我定好规则再做补发按钮。

![Codex 请 Antigravity 审核后台需求的完整对话，包含原始请求和三条审核意见](https://oss.javaguide.cn/github/javaguide/ai/coding/codex-review.png)

要照着用，先在支持操作桌面应用的 Codex 会话里用 @ 选中 Antigravity，再把两边都能打开的文档路径给 Codex。比如这样交代。

> 把刚才定下来的需求和验收场景写进项目里的需求文档。请 Antigravity 看一遍，重点找出哪些地方还得由我做决定。把它的问题附在原文下面，标成“待确认”，我看完再定。

拿我的知识库首页举个例子，Gemini 把几本专栏做成了实体书的样子，一排摆在书架上。

![JavaGuide 知识库首页的书架、最近更新、年度软件和推荐模型](https://oss.javaguide.cn/github/javaguide/ai/coding/knowledge-bookshelf-home.png)

换到后台的评论审核页，我直接在 Codex 里这么交代。

> 请操作 Antigravity，按已确认的需求实现评论审核页，沿用项目现有组件。完成后把改动文件和本地预览地址带回来。

写文章也可以这样分工。比如写这篇后台教程，可以让 Codex 根据需求文档起草“订单补发”一节，再请 Antigravity 逐段对照页面和审核记录，圈出哪些按钮已经实现、哪些规则还在讨论。最后由 Codex 把有依据的修改收回同一份稿子。

### 用 `/plan` 在动手前逐条审方案

`/plan` 就是让 Antigravity 先说说打算怎么做，等你看过方案，再动手写代码。其他的 Coding Agent 基本也都有类似的计划模式。比如在 Codex 里输入 `/plan`，就能看到“开启计划模式”的选项。

![Codex 输入 /plan 后显示“计划模式”选项](https://oss.javaguide.cn/github/javaguide/ai/coding/codex-plan-mode.png)

比如知识书架要做订单补发，什么情况能补、站长去哪儿查，都得先定下来。我在项目里开了个新对话，选中 `/plan`，大概是这么问的。

> 读者付了年费，会员却没到账。对照现有代码和《开发一个轻量化的后台管理》，说说站长该怎么查、后台要改哪里、改完怎么验收。已有的规则和你的建议分开写，需要我拍板的单独列出来。这轮只出计划。

它建议先用商户订单号找到订单，核对下单的书架账号，毕竟微信可能是朋友代付的。本地还显示“待支付”，就去微信查单；已经是“已支付”，就看这笔订单有没有算进会员期限、有没有全额退款。

有 6 件事它拿出来问我。

| 要我定什么                               | 它的建议                                                   |
| ---------------------------------------- | ---------------------------------------------------------- |
| 微信还没确认收款，能手工补一年吗？       | 先查单。要给读者补偿，就单独记账。                         |
| 本地订单关了，读者却被扣了款，还能查吗？ | 加个复核入口，微信确认收款、交易信息也对得上，再更新订单。 |
| 买错账号，能转会员吗？                   | 先给这笔订单退款，再让读者用正确的账号重买。               |
| 微信已经退款，后台怎么登记？             | 让站长凭退款单号补查，实际退款仍在微信商户平台办。         |
| 读者去哪儿找商户订单号？                 | 放在付款码旁边，点一下就能复制。                           |
| 到账通知要不要加个重发按钮？             | 每单保留一条通知，订单详情里显示发送状态。                 |

![Antigravity 列出第 5、6 个问题，并在实施计划卡片上等待确认](https://oss.javaguide.cn/github/javaguide/ai/coding/order-plan-review.png)

我会先看已关闭的订单还能不能查。现在后台只能查“待支付”的订单，它一边问我要不要支持已关闭的订单，一边已经把复核按钮写进了计划。连验收都想好了：模拟一笔本地已关闭、微信却确认收款的订单，看人工复核和支付回调撞在一起时，会员期限会不会多加一年。这轮只出了计划，这个用例还没跑。

还有一处我会让它改。它说订单详情缺“支付渠道”和“付款窗口截止时间”，我翻了下代码，页面上已经有了。选中计划里那句，回它一句“这两项已经有了，从清单里删掉”，等它改好、该拍板的也定了，再点 **Proceed**。

### 用 `/generative_ui` 把订单和会员权益画成能点的图

`/generative_ui` 能把文档里的规则做成一张可以点的图。比如你想知道部分退款和全额退款对会员有什么影响，两种情况各点一下，就能对着看。

我拿《开发一个轻量化的后台管理》里的“订单管理”一节试了试。这时需求已经定了，**每笔已确认支付的年度订单对应一年会员权益。** 我把文档路径和下面这段要求一起发给了 Antigravity。

> /generative_ui 根据“订单管理”一节，生成一张能在侧栏打开的中文交互图。点一个状态，显示支付结果、站长能做什么、对应的需求原句。把订单状态和退款情况分开，文档没定的规则标“待确认”。只做模拟展示。

点开生成的 HTML，右侧默认选中“待支付”，提示站长先核对下单账号，再查微信支付结果。

![交互图的订单状态区，待支付已选中，权益暂不计入](https://oss.javaguide.cn/github/javaguide/ai/coding/order-pending-status.png)

我先点“部分退款”，详情显示这笔订单的一年权益仍然保留。再点“累计全额退款”，详情就换成“剔除该单并重算”，下面还能读到对应的需求原句。比如一个账号下有两笔有效的年度订单，退掉一单，另一单的那一年还在。

![实测选中累计全额退款后的界面，部分退款保留一年，累计全额退款剔除该单并重算](https://oss.javaguide.cn/github/javaguide/ai/coding/order-refund-detail.png)

点图只会切换说明。想看看两种退款对会员期限有什么影响，可以自己点点<a href="/assets/gemini-antigravity-tips/order-membership-status.html" target="_blank" rel="noopener noreferrer">这次生成的交互图</a>。Antigravity 团队还演示了怎么用这招[查看项目依赖](https://antigravity.google/blog/visualizing-with-the-help-of-antigravity)。

## 改代码时，怎么追问、回退和换对话

### 用 `/btw` 临时查一个问题，让主任务继续跑

Agent 干活的时候，临时想到个问题，可以用 `/btw` 在旁边问一句。你可以接着追问，主对话里的活儿也照常跑。

我在 Antigravity 里让它梳理知识库网站的评论审核流程。趁它还在查文件，我在同一个输入框里选了 `/btw`，顺手问了个细节。

> /btw 上级评论隐藏时，哪段代码决定子回复对读者是否可见？只查现有实现，给出关键文件、函数和一句结论。

右边打开了 **Side Question**。左边还在梳理审核流程，右边已经开始查 `parent_id`。我又追问了一句，想知道读者打开文章时还能看到哪些回复。点问题上方的 **Started during** 就能回到刚才的主任务。

![侧问上方的 Started during 指向主任务，下方是关于子回复可见性的问题](https://oss.javaguide.cn/github/javaguide/ai/coding/btw-started-during.png)

它在 `server/comments.mjs` 里找到了两种情况。隐藏一层楼的根评论，读者就看不到整楼的回复了。如果只隐藏楼中间被回复的那条评论，原本可见的子回复还在，只是上面少了“回复某某”的名字。

![同一次核查中列出的 server/comments.mjs 及公开查询 list()](https://oss.javaguide.cn/github/javaguide/ai/coding/btw-source-files.png)

如果查出一个需要单独修的问题，桌面版还可以用[团队演示的 **Promote to Conversation**](https://x.com/antigravity/status/2123921833883840650) 把侧问转成独立对话。如果这个发现会影响手头的任务，记得回主对话说一声。

### 用 Undo 撤回一轮对话，保留写好的代码

想回到前面某条消息，换个说法再试一次，可以用 Antigravity App 里的 [Undo](https://antigravity.google/docs/cli/conversations/#rewinding-a-conversation-with-rewind)。已经写好的代码也可以留下。

找到当时提要求的那条消息，点 **Undo**，取消勾选 **Revert file changes**，再确认。对话会退回到发出那条消息之前，文件保留当前的样子。

![Confirm Undo 窗口中 Revert file changes 已取消勾选，提示只回退对话并保留文件](https://oss.javaguide.cn/github/javaguide/ai/coding/undo-keep-files.png)

在 Antigravity CLI 里用 `/rewind`，回退点之后的文件改动会跟着对话一起撤销。手上有想留的代码，先提交或复制一份。

比如，Gemini 刚补完一个超时测试，你又让它顺手重构，聊了两句想先回去跑测试。在 App 里找到让它重构的那条消息，点 Undo 前先看一眼 diff，确认它有没有开始重构。要是它已经改了实现，取消勾选后，那几行重构的代码也会跟着测试一起留下。

### 换对话修代码前，记下复现命令和试过的办法

准备换个对话修 bug，先把能复现问题的那条命令带过去。已经试过哪些办法，跑完还报什么错，也一并记下来，省得下个对话再试一遍。

在旧对话里请 Agent 写几行交接记录。马上接着修，复制到新对话就好。要隔几天才动手，或者涉及好几个文件，让它把记录存成 Markdown，写上相关文件的路径，下次直接把这份记录给它。

比如测试偶尔超时，重试次数加到 3 次还是失败。换对话前，可以留下这几样东西。

> 把能复现超时的命令和报错原文贴给我。记上重试次数已经调到 3 次，结果还是失败。再留一条修完要跑的测试命令，原因没查出来就写“待查”。

“重试过了”这几个字，隔天再看用处不大。把当时的报错留下来，下次复现时还能对一眼，看两次究竟是不是同一个错。

## 审查代码改动，验收前端页面

### 在 Review 里逐行批注，把几处修改意见一起发给 Agent

Agent 一次改了好几个文件，你想让它改回其中两行，怎么跟它说最省事？

在 Antigravity App 的 [Review](https://antigravity.google/docs/review-changes) 里，你可以直接给改动的那行代码留批注。几条意见分散在不同文件里也没关系，看完之后直接一起发，Agent 能看到每条批注对应的文件名和行号。

打开 Review，把鼠标移到想改的那一行，点行首的 **+**。要给整个测试用例留意见，就选中那几行，在弹出的菜单里点 **Comment** 即可。

输入框上方还会显示攒了几条批注，等你发消息时再一起交给 Agent。

![Antigravity 官方 Review 示例：批注挂在第 18 行的 404 返回语句下方，右侧可以点 Edit Comment 修改](https://oss.javaguide.cn/github/javaguide/ai/coding/review-inline-comment.png)

比如，Agent 把超时从 5 秒改成了 50 秒，可以直接在改数值的那一行写“这里保留 5 秒”，再去测试文件里选中正常返回的用例，补一句“加一个超时后返回错误的用例”。输入框上方就会显示有 2 条批注，这时发出去就行。

### 用 `/browser` 按用户的操作顺序验收前端

用 `/browser` 可以让 Antigravity 打开网页，照着用户的操作顺序点一遍。比如手机上审评论，点完“通过”之后，还能不能顺手点到下一条？

我在知识库网站的本地审核页放了 16 条待审测试评论，特意挑列表中段的第 07、08 条，让 Antigravity 连着审。用的是项目实际的后台页面和审核接口，数据放在单独的测试库里。

> 打开本地评论管理页，把浏览器视口设为 390 × 844，选中“可审核”，滚到第 07 条。连续通过第 07、08 条测试评论，看看筛选还在不在，下一条的“通过”能不能直接点。操作前后各截一张图。

第 07 条一通过，第 08 条的“通过”就出现在刚才点的位置，接着点就行。两条审完，“可审核”还选着，第 09 条的按钮也在屏内。

![连续审核前，第 07、08 条测试评论都在屏内](https://oss.javaguide.cn/github/javaguide/ai/coding/browser-review-before.png)

![第二次审核后，第 09 条测试评论补到原位](https://oss.javaguide.cn/github/javaguide/ai/coding/browser-review-after-08.png)

可以让 Antigravity 把审核前后的两张截图放进 Walkthrough，点开就能对照着看筛选和按钮的位置。

### 把验收步骤存成 `/review-comments`，下次只给测试地址

同一套验收步骤要反复用，可以存成项目 Skill。我把刚才的评论审核写进了知识书架项目的 `.agents/skills/review-comments/SKILL.md`，文件开头的名字和说明会显示在 Antigravity 的菜单里。

```yaml
---
name: review-comments
description: 在知识书架本地测试后台，以手机宽度连续通过两条指定的测试评论，检查“可审核”是否仍然选中，下一条的“通过”按钮能不能直接点。
---
```

接着写下每次要跑的三步。

1. 用手机宽度打开测试后台，进“评论管理”，选中“可审核”。
2. 找到第 07 条测试评论，点“通过”。等列表更新，看看“可审核”还在不在，第 08 条的“通过”能不能直接点。
3. 接着通过第 08 条，再看一眼筛选和第 09 条的按钮。第 09 条留着。如果中途得重选筛选或往下翻才能找到按钮，就记下是哪一步。

我开了个新对话，选中 `/review-comments`，只贴了测试后台的首页地址。

![Antigravity 新对话中发出的完整消息，只有 review-comments 和本地后台首页地址](https://oss.javaguide.cn/github/javaguide/ai/coding/review-comments-invocation.png)

它按 Skill 跑完了刚才那套验收。

## 查项目文档，维护 Agent 要遵守的规则

### 用 `/swarm` 让多个 Agent 分头检查项目文档

[`/swarm`](https://antigravity.google/docs/swarm) 适合把几项互不依赖的检查分给多个 Agent 同时做。只换了一条链接，让当前对话里的 Agent 点开看看就够了，多开几个会多用额度。

在 Antigravity App 或 CLI 里输入 `/swarm`，按 `Tab` 选中，再写谁负责哪一项。当前对话负责协调，分出去的任务交给 worker。你想对着文件核实结果，就顺手加一句“把文件位置也贴出来”。

结果会汇总到当前对话。想单独看某个 worker 查到了什么，在 App 里点协调者回复末尾的 **Open the Swarm UI**，打开 **Board**。CLI 里用 `/swarm board`。

我拿知识书架的 README 试了下。里面既有给读者跑的命令，又有仓库链接和端口配置，正好一人查一项。

> /swarm 帮我过一遍知识书架 README。一个 worker 检查文档里指向仓库文件的相对链接，一个对照 package.json 核对常用 pnpm 命令，另一个对照预览脚本和 Playwright 配置核对端口。每人给一条例子和文件位置，有问题再列问题。只读核对，不安装、不启动服务、不改文件。最后用中文汇总成三行。

![反重力把链接、命令和端口分给三个 worker，并在原对话汇总核对结果](https://oss.javaguide.cn/github/javaguide/ai/coding/swarm-readme-audit.png)

看截图里“常用命令”那一行。README 给 `pnpm test` 写的注释是“Vitest：内容校验、相邻篇目”。打开 `package.json` 一看，Vitest 跑完还会接着用 `node --test` 跑 `tests/auth/` 下的鉴权测试。README 里补上这一步就行，命令本身没写错。

点开 **Open the Swarm UI**，右边的 **Overview** 显示 **3 of 3 tasks done**。

![Swarm 概览显示三项任务全部完成，左侧保留了 README 核对结果](https://oss.javaguide.cn/github/javaguide/ai/coding/swarm-overview.png)

### 用 Gemini API 先搜 PDF 文字，再单独读流程图那一页

PDF 手册里要查一个字段，让手头的 Coding Agent 找就行。麻烦的是流程图，搜到“请求超时”这几个字，还是得看箭头往哪儿指。用 [Gemini Interactions API](https://aistudio.google.com/docs/document-processing#page-options) 可以先搜文字定位页码，再把那一页单独当图读。Gemini 3 和 Gemini 4 系列都支持。

先用 [Files API](https://aistudio.google.com/docs/files) 上传 PDF，留好返回的文件 URI。接着向 `POST /v1/interactions` 发两次请求，两次都填这个 URI。

第一次读文字。在文档块里把 `processing.type` 设为 `"static"`，把 `processing.page_options.content_layers` 设为 `["page_text"]`，请 Gemini 根据图名或附近的小标题报出页码。要的是从 PDF 第一页数起的页码，封面也算一页。

第二次读图。把 `content_layers` 换成 `["page_image"]`，在同一组 `page_options` 里把 `start_page` 和 `end_page` 都填成刚才的页码，再问图里你想看清的那一步。

比如要查创建订单超时后怎么办，第一次可以问“创建订单的流程图在哪一页？从 PDF 第一页开始数”。假设找到的是第 18 页，第二次请求就可以这样写，把 `uri` 换成上传时拿到的地址。

```json
{
  "model": "gemini-4-hydrogen",
  "input": [
    {
      "type": "document",
      "uri": "https://generativelanguage.googleapis.com/v1beta/files/FILE_ID",
      "mime_type": "application/pdf",
      "resolution": "high",
      "processing": {
        "type": "static",
        "page_options": {
          "start_page": 18,
          "end_page": 18,
          "content_layers": ["page_image"]
        }
      }
    },
    {
      "type": "text",
      "text": "沿着创建订单流程图里“请求超时”的箭头往下看。它指向哪一步？箭头旁边写了什么条件？"
    }
  ]
}
```

假如 Gemini 说超时后可以再发一次创建订单请求，先翻到 PDF 第 18 页，看“请求超时”那根箭头指向哪一步。要是指向“查询原订单”，就是 Gemini 看错了图，这里该查单。

### 精简项目规则文件，更新旧命令，删掉重复说明

项目换了测试命令，最容易漏改的是给 Agent 看的那一份。反重力会读仓库根目录的 `AGENTS.md` 或 `GEMINI.md`。要是两份都留着，里面各写一条测试命令，Agent 就可能照着旧的跑。

两份文件先都留着，让 Agent 帮你对一下。

> 把两份规则里写到的命令跟项目脚本对一下，已经过期的、两边写重了或说法对不上的，都贴出原句。哪些参数说明用 `--help` 就能查到，也帮我标出来。只在其中一份出现的项目约定也列一下，我看完再合并。

如果你搭配用 [Codex](https://developers.openai.com/codex/guides/agents-md/) 和[反重力](https://antigravity.google/docs/rules/)，我建议在共用的仓库里保留 **`AGENTS.md`**。Codex 默认找它，反重力两份都会读。把旧文件里还在用的独有约定合进来，再删掉项目里那份 `GEMINI.md`。如果只用反重力，沿用原来的文件名就好。

我把知识书架项目的 `AGENTS.md` 给反重力看，它建议保留预览端口那条。README 已经写明预览用 `4396`，但新开的会话还得知道怎么处理端口占用。发现这个端口上已经跑着书架，就直接用。要是占着端口的是别的进程，得先查清楚，不能自己换个端口再开一份。

反倒是 `pnpm verify` 那段可以写短。交付前跑哪条命令、单跑 E2E 要先构建、本机得装 Chrome，这几句留给 Agent。至于测试和构建谁先跑，两个会话撞在一起怎么等锁，翻 README 和 `scripts/release.py` 都查得到。

![反重力对照仓库文件，建议保留 4396 预览复用规则，缩短完整验证的重复说明](https://oss.javaguide.cn/github/javaguide/ai/coding/agents-rules-review.png)

### 用 `/learn` 把这次纠正补进项目规则

刚纠正过反重力，下次它做同一件事还得照这个规矩来，可以用 [`/learn`](https://antigravity.google/docs/commands/learn/) 把它补进项目规则。

就在刚才的对话里输入 `/learn`。它会回头看你纠正了什么，你也可以在命令后面点明那件事。如果有值得记的内容，它会先写一份 `learning_proposal.md`。打开提案，先看它想把哪句话加到哪个文件里。项目里已经有规则或 Skill 管这件事，就让它补在原处。等你确认，它才会改文件。

![Antigravity 输入框里键入 /learn 后，候选菜单显示 learn 命令](https://oss.javaguide.cn/github/javaguide/ai/coding/learn-command.png)

拿安装教程来说，桌面版和命令行版都有下载入口，Agent 把两边的步骤写串了。教程改好后，可以接着说。

> /learn 刚才把两个版本的安装步骤写混了。以后改安装教程，先看下载入口对应哪个版本。请把适合补这句话的那条项目规则找出来，先让我看一眼。

假如提案里写的是“更新任何文档前都要核对下载入口”，那以后改个错别字也得去查下载页。我建议把“任何文档”收窄到“本项目的安装教程”，再确认这条规则存在哪个文件里。

## 查看日常用量，在手机上接着聊

最近反重力用爽了呀！本身给的额度就多，还跟当初的 Codex 一样，各种找理由给大家重置。

这不，过个感恩节，又给所有 Antigravity 用户重置了一回 Gemini 额度。正好赶上黑五，我也赶紧开了个年费。

![11 月 26 日的额度重置记录，以及 Varun 关于感恩节重置 Gemini 额度的说明](https://oss.javaguide.cn/github/javaguide/ai/coding/gemini-quota-reset.png)

开不了 Google AI Pro，先看你住所在的地区支不支持。如果不在支持的地区，是可以申请更改的，我就是让 Codex 帮忙申请的。

碰到手机号验证，页面能选 +86 的话，直接国内手机号就好。

平时订国外的会员，Visa 信用卡用起来确实方便，有这类需求的话，我个人挺推荐办一张。我自己用的是招行，选其他银行的 Visa 也行。

### 用 Obsidian Prism 给首页加个用量看板

技术群里有位朋友发了张 Antigravity 首页截图。输入框边上多了两个像素小伙伴，上面还多了一块用量看板。

![群友分享装修后的首页，并在追问中给出 obsidian-prism 的名字](https://oss.javaguide.cn/github/javaguide/ai/coding/obsidian-prism-chat-detail.png)

这是怎么做到的呢？这是用的 [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism)，一个给 Antigravity 桌面端做界面定制的第三方开源项目。一共四套配色（深浅各两套），支持上下文和模型可视化、思考过程翻译等功能。

![群友的 Antigravity 首页全貌，上方是用量看板，输入框右上方是两个像素小伙伴](https://oss.javaguide.cn/github/javaguide/ai/coding/obsidian-prism-home.png)

从图中可以看到，这里时间范围选择的是全部。31 个会话里一共有 1,932 条消息，用了 305.9M Token，其中主会话占 97%，子代理占 3%。另外，这些数字只算本机保存的会话，云端会话不在里面。

### 把远程会话放上手机主屏幕

离开电脑也能用手机接着聊，任务还在原来的电脑上跑。比如 Agent 等你确认订单页的实施计划，你掏出手机就能看计划、回意见。

Peter Yang 分享了个省事的用法，把远程控制网页加到手机主屏幕，下次点图标就能进去。

![Peter Yang 的原帖截图，红框标出 iPhone 分享菜单里的“添加到主屏幕”](https://oss.javaguide.cn/github/javaguide/ai/coding/peter-yang-remote-home-screen.png)

第一次用，先在电脑的 Antigravity App 里打开 **Settings → Application → Enable Remote Control**，电脑保持联网，别让它休眠。然后在手机浏览器打开远程控制台，用同一个 Google 账号登录，选中这台电脑和要接着聊的会话。

如果用的是 iPhone，打开浏览器的分享菜单，点“添加到主屏幕”。如果手机连不上，先看电脑是不是休眠了。

## 最后

如果你平时也用反重力改代码，我建议先从 Review 和 Undo 这两招试起。
