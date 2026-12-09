---
title: 10 个值得装的 DeepSeek Harness 插件
description: 结合实际使用体验，精选 10 个高实用性的 DeepSeek Harness（DSH）插件与开源客户端，涵盖终端多后端切换、桌面侧栏、提示词模板、计划批注、协作画布、上下文分析、手机接续、飞书/微信机器人、远程桌面和插件市场。
category: AI 编程实战
tag:
  - AI 编程
  - DeepSeek Harness
  - 插件推荐
head:
  - - meta
    - name: keywords
      content: DeepSeek Harness,DSH,DSH插件,dsh-TUI,Better Sidebar,dsh-prompt,Plannotator,DrawAI,dsh-context,DSH Pocket,dsh-im,DSH Market
---

前段时间给大家推荐过几批 DeepSeek Harness 插件，也录过几期视频。

最近半个月我用 DSH 的频率比较高，结合最近的使用，这次一次性推荐 10 个我觉得还不错的 DSH 插件。

这些插件覆盖了大部分场景，例如：有的用来和 Agent 一起改代码、改文档，有的能把 DSH 接到手机或飞书里，方便你接着处理电脑上没做完的事，也方便同事一起参与。

不过在介绍插件之前，先说一下目前比较好的一个开源客户端，做的真的挺不错的。

## dsh-TUI：开源终端客户端

[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) 是 DeepSeek Harness 的开源终端客户端，可以在同一个终端里切换 DSH、Claude Code 和 Codex，查看代码改动和任务进度。

它支持分屏。主窗口里可以跟 Agent 对话，并排查看修改前后的代码。多个 Agent 一起干活时，右侧栏会列出每个 Agent 负责的任务和当前进度。底部状态栏还能看到上下文占用了多少、模型每秒生成多少个 Token。

![dsh-TUI 工作区全景，中间是重试逻辑的代码改动和测试结果，右侧是 Agent 和任务列表](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-tui-workspace-overview-f20d370b0944.png)

输入 `/kernel` 就能选择要用的工具。它也支持只读导入 Claude Code 和 Codex 等工具的历史对话，之后可以按项目搜索会话，沿时间轴跳到想回看的位置。

![dsh-TUI 中 DSH、Claude Code、Codex 三种后端的界面与启动页对照](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-tui-backend-views-69def9097f0e.png)

地址：[**https://dshnav.com/plugins/ccch1mneyyy-dsh-tui**](https://dshnav.com/plugins/ccch1mneyyy-dsh-tui)

## Better Sidebar：桌面侧栏工作台

[Better Sidebar](https://github.com/omdsh-dev/DSH-better-sidebar) 是 DSH 桌面端的侧栏工作台，可以一边和 Agent 对话，一边编辑项目文件、核对它这一轮的改动。

在对话旁边就能打开项目文件，直接编辑 Markdown，预览排版后的表格和 Mermaid 流程图。比如接口文档里写错了一个字段，在侧栏改完就能接着聊。

Git 页签里可以切换两种视图。会话视图单独列出 Agent 这一轮的改动，方便核对它改了哪些文件。准备提交时再看 Git 视图，整个工作区里哪些改动已暂存、哪些还没暂存，都能分开看，下方还有带分支标签的提交记录图。

![Better Sidebar 的 Git 页签，暂存区、工作区改动和带分支标签的提交图](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-sidebar-git-1dfaa2161836.png)

地址：[**https://dshnav.com/plugins/omdsh-dev-dsh-better-sidebar**](https://dshnav.com/plugins/omdsh-dev-dsh-better-sidebar)

## dsh-prompt：提示词模板

[dsh-prompt](https://github.com/FeatherHunter/dsh-prompt) 是 DSH 的提示词模板插件，能把常用要求存下来，换个会话也能直接调出来用。

常用的提示词可以按标签归类，在输入框旁边挑选，也可以用 `/prompt` 查找。选中后，模板文字会先填进输入框。比如写周报时，保留原来的格式要求，补一句“这周单独列出延期事项”，再发给 Agent 就行。

![DSH 输入框旁展开的提示词模板面板，模板列表下方可以按标签筛选](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-prompt-panel-4f2305a72c20.jpg)

地址：[**https://dshnav.com/plugins/featherhunter-dsh-prompt**](https://dshnav.com/plugins/featherhunter-dsh-prompt)

## Plannotator for DSH：计划批注与评审

[Plannotator for DSH](https://github.com/backnotprop/plannotator/tree/main/apps/dsh-plugin) 是 DSH 的计划评审插件，可以在方案上逐段批注，让 Agent 根据意见修改对应的步骤。

比如迁移方案没讲清怎么回退，就选中那一步，留一句“已经写入新表的数据怎么处理？”批注会连同对应段落一起交给 Agent，它能接着修改计划。方案可以执行时，也支持批准并附上备注。

![Plannotator 中选中的计划段落和旁边的批注框](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/backnotprop-plannotator-dsh.png)

地址：[**https://dshnav.com/plugins/backnotprop-plannotator-dsh**](https://dshnav.com/plugins/backnotprop-plannotator-dsh)

## DrawAI：人机协作画布

[DrawAI](https://github.com/fourzkw/dsh-drawai) 是 DSH 的画布插件，你和 Agent 可以在同一张图上改节点、调连线，一起把流程画清楚。

可以先让 Agent 根据会议记录画出流程，再自己挪动位置、改改框里的文字。像下图的导出分支，如果少了一步确认，也可以直接让 Agent 把这一步加进去。

![DrawAI 作者示例，从“满意吗？”分别通往导出和继续修改的两条连线](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-drawai-branches-7dfa94af3040.png)

画好的图可以导出 PNG 放进文档，工作区里的 `.drawai` 源文件留下来，下次流程变了还能继续编辑。

地址：[**https://dshnav.com/plugins/fourzkw-dsh-drawai**](https://dshnav.com/plugins/fourzkw-dsh-drawai)

## dsh-context：上下文用量分析

[dsh-context](https://github.com/bowenliang123/dsh-context) 是 DSH 的上下文分析插件，能看出每次请求里哪些内容最占空间，以及上下文是从哪一步开始变长的。

**Total** 看当前这次请求里什么最占空间。下图中，工具结果约占上下文的 54%。如果想把上下文缩短，可以先看看 Agent 读进来了哪些文件或日志。

![dsh-context 的 Total 视图，所选请求中工具结果约占上下文的 54%](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-context-total-2f2c43d708ee.png)

**Delta** 看这次请求比上一步多了或少了什么。另一张图里，新增的约 1.9k Token 主要来自助手消息，工具结果只增加了 296 Token。分类数字是估算值，点开具体请求还能对照服务商返回的实际用量。

![另一次请求的 Delta 视图，助手消息和工具结果分别增加约 1.6k 和 296 Token](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-context-delta-461df32118f1.png)

地址：[**https://dshnav.com/plugins/bowenliang123-dsh-context**](https://dshnav.com/plugins/bowenliang123-dsh-context)

## DSH Pocket：手机接续会话

[DSH Pocket](https://github.com/shaobeichen/dsh-pocket) 是 DSH 的手机访问插件，用手机浏览器就能接着处理电脑上正在进行的会话。

电脑上的 Agent 跑出了结果，拿手机就能看。像下图这样从手机补一句追问，回到电脑前，还能在原来的对话里看到这条消息。

两端连着同一 Wi-Fi 时可以走局域网，出门后也可以按需开启带密码的公网访问。两种方式都需要电脑上的 DSH 保持运行。

![DSH Pocket 作者展示的跨端会话，手机和电脑都显示了同一句关于公网开启时间的追问](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-pocket-sync-e9da605ab55a.jpg)

地址：[**https://dshnav.com/plugins/shaobeichen-dsh-pocket**](https://dshnav.com/plugins/shaobeichen-dsh-pocket)

## dsh-im：多平台聊天机器人

[dsh-im](https://github.com/xmanrui/dsh-im) 是 DSH 的聊天机器人插件，可以在飞书、微信或钉钉里给本机的 Agent 派任务、收结果。

之前录视频时，我们让飞书机器人把三条待办按负责人分组，它回了一张卡片，每件事的截止时间也保留了下来。

![DSH-IM 设置页面，展示飞书机器人接入、工作区和模型配置](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-im-robot-settings-b387dc19c6e6.png)

在飞书群里 @ 机器人时，它默认会在那条消息下开一个话题。后续追问沿用同一个 DSH 会话，谁的截止时间变了，同事可以直接在原话题里补充。

地址：[**https://dshnav.com/plugins/xmanrui-dsh-im**](https://dshnav.com/plugins/xmanrui-dsh-im)

## dsh-crossdesk-sidebar：远程桌面控制

[dsh-crossdesk-sidebar](https://github.com/kunkundi/crossdesk/blob/5a4b13773029e9606b39535b9fe6952c7abf43e7/apps/mcp/integrations/deepseek-harness/README.md) 是 DSH 桌面端的远程桌面插件，可以在对话旁查看远端电脑的画面，也可以授权 Agent 操作那台电脑。

帮同事排查软件报错时，连上已获授权的电脑，就能看到他点了哪个按钮、弹窗里写了什么。

![CrossDesk 的设备连接界面和最近连接的电脑](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/kunkundi-crossdesk-mcp.webp)

需要 Agent 操作时，可以单独授权它在远端点击或输入，也可以随时暂停并接手。用完要断开连接，收起侧栏后连接仍会保留。

地址：[**https://dshnav.com/plugins/kunkundi-crossdesk-mcp**](https://dshnav.com/plugins/kunkundi-crossdesk-mcp)

## DSH Market：支持 AI 搜索的插件市场

[DSH Market](https://github.com/dsh-market/dsh-market) 是 DSH 的社区插件市场，既能按名称找插件，也能用一句话描述需求，让 AI 帮你挑。

打开 AI 搜索后，市场会用你在 DSH 里配置的模型挑选插件。比如搜“下次聊天还能记住我说过的话”，就能找到几种跨会话记忆插件。

![DSH Market 作者示例，用一句话描述跨会话记忆需求，搜索结果列出了几个候选插件](https://oss.javaguide.cn/projects/mark-dsh-picks/plugin-intros/dsh-plugin-picks-2026-12-05-market-ai-search-42b7b743649d.png)

搜索结果会列出各个项目的介绍和截图。遇到几个都合适的，可以先收藏起来，之后再比较它们各自怎么保存和读取记忆。

地址：[**https://dshnav.com/plugins/dsh-market-dshmarket**](https://dshnav.com/plugins/dsh-market-dshmarket)

## 总结

这些 DSH 插件主要解决两类问题。一类是方便你和 Agent 一起做事，比如在对话旁核对代码改动、给计划加批注、一起改流程图。另一类是让你换个地方也能接着做，离开电脑可以用手机追问，需要同事参与时，可以直接在飞书群里讨论。

想按用途比较更多插件，可以到 [DeepSeek Harness 插件目录](https://dshnav.com/) 看看每款适合做什么，以及安装前需要满足哪些条件。
