---
title: AI Agent 面试题总结
description: 系统整理 AI Agent 高频面试题，覆盖 Agent 核心概念、Agent Loop、Memory、Prompt Engineering、Context Engineering、MCP、Agent Skills、Harness Engineering、Workflow、Graph，以及外层 Loop 的触发、停止与人工接管等工程考点，并附对应参考文章。
category: AI
tag:
  - Agent面试
  - AI Agent
  - AI面试
head:
  - - meta
    - name: keywords
      content: AI Agent面试题,Agent面试题,AI Agent面试,Agent Loop面试,Agent Memory面试题,MCP面试题,Prompt工程面试题,Context Engineering面试,Harness Engineering面试,Agent Skills面试题,Workflow面试,Graph Loop面试,外层Loop,Loop Engineering,停止条件,人工接管
---

给大模型提供一个查订单的接口，它就成了 Agent 吗？我们先来看看，同样调用一次查订单接口，程序可以有哪几种写法。

## Agent 基础

### Agent 和 Workflow 有什么区别？

**主要看下一步由谁决定。** 工作流（Workflow）按事先写好的规则执行，哪怕有很多分支，走哪条路也由规则决定。Agent 可以让模型根据任务目标和刚拿到的结果选择下一步。

用户问“我买的东西怎么还没到”，程序先查订单，未发货就查发货进度，已签收就查签收记录。如果这几种情况用几个 `if` 就能处理好，我更建议直接写代码。即使最后让大模型把查询结果整理成一段话，这些步骤也还是按工作流执行的。

如果查完订单后，由模型判断接着查物流、核对签收记录，还是请用户补充信息，这一步就用到了 Agent。实际项目里，两种做法可以放在同一个流程里。

### 什么是 Agent Loop？

模型根据问题提出一个动作，比如调用 `queryOrder`。程序校验参数和权限，查出“已发货”，把结果交给模型。模型再决定查物流还是直接回答。这样反复执行的过程就叫 Agent Loop。

如果查了几次都没拿到新信息怎么办？可以限制调用次数和总耗时。缺订单号就让用户补充，工具不可用就说明情况，没必要把剩余次数都用完。

![AI Agent 核心架构](https://oss.javaguide.cn/github/javaguide/ai/agent/agent-core-arch.png)

![Agent Loop 工作流程](https://oss.javaguide.cn/github/javaguide/ai/agent/agent-loop-flow.png)

**相关问题**

- AI Agent 是什么？和普通 Chatbot 有什么区别？
- Agent = LLM + Planning + Memory + Tools 这条公式怎么理解？
- ReAct、Plan-and-Execute、Reflection、Multi-Agent 分别适合什么场景？
- Tools 注册时，工具 description 为什么很关键？
- 什么时候用纯 Agent，什么时候用 Workflow 或 Agentic Workflow？
- Multi-Agent 协作的主要问题是什么？为什么生产里不能盲目上多 Agent？

可以对照 [Agent 核心概念](../agent/agent-basis.md) 和 [多 Agent 协作系统设计](../agent/multi-agent.md) 里的例子，看看什么情况下值得拆分任务。

## Agent Memory

### 短期记忆和长期记忆有什么区别？

短期记忆供当前任务或会话使用，长期记忆可以跨任务或会话复用。即使把当前任务的进度写进 MySQL，它也可以只在这次任务中使用。

你让助手“查一下订单 A”，接着又问“什么时候发的货”，助手从当前会话中找到订单号 A，用到的是短期记忆。如果你希望以后新开的会话也默认用中文回答，应用可以保存这个偏好，在需要时读取，这就是长期记忆的一种用法。

![以项目使用 Java 21 为例，从使用范围、存储形式和内容类型看同一条记忆](https://oss.javaguide.cn/github/javaguide/ai/agent/project-memory-axes-51b3010fe9.webp)

### 把所有聊天记录都存下来，Agent 就有记忆了吗？

保存记录只解决了“以后能不能找到”。假如你刚问完订单 A，又选中了订单 B，这时问“什么时候发货”，应用还得知道该取哪个订单号。如果把历史记录一股脑儿地发给模型，过期信息反而可能干扰这次查询。

**相关问题**

- Agent 记忆系统要解决哪些核心问题？
- 向量记忆和 Markdown 记忆分别适合什么场景？
- Auto Memory 是什么？它为什么不能无限自动写入？
- 哪些团队共享记忆适合走 Git 和 Code Review，哪些更适合数据库？
- 记忆压缩、记忆过期、记忆冲突应该怎么处理？
- 如何避免长期记忆污染上下文？

关于记忆的存储、检索和过期处理，可以看 [AI Agent 记忆系统](../agent/agent-memory.md)。

## Prompt 与 Context Engineering

### Prompt Engineering 和 Context Engineering 有什么区别？

**提示词工程**关注怎么把任务和要求说清楚。**上下文工程**还要决定这次调用把哪些资料交给模型、哪些可以省掉。提示词也是上下文的一部分。

比如排查慢 SQL，把“帮我看看”改成“请结合执行计划，说明这条 SQL 为什么慢”，改的是提示词。把对应的 SQL、表结构、索引和执行计划找出来，去掉无关日志，再一起发给模型，就涉及上下文工程。

### 模型看过一次执行计划，下一轮还需要再给吗？

取决于下一轮实际能读到什么。比如压缩历史消息后，摘要里只剩“检查过索引”，却没留下用了哪个索引、预计扫描多少行，模型就很难继续分析。可以把关键字段写进摘要，保留原始执行计划的引用，需要时再读取。

![Prompt engineering vs. context engineering](https://oss.javaguide.cn/github/javaguide/ai/context-engineering/context-engineering-vs-prompt-engineering.png)

**相关问题**

- Prompt 四要素 Role、Task、Context、Format 分别解决什么问题？
- Few-Shot、CoT、任务分解、结构化输出分别适合什么场景？
- Prompt 注入攻击是什么？常见防护方式有哪些？
- Context Engineering 要解决哪些问题？
- 静态规则、动态信息、工具结果、记忆应该如何进入上下文？
- 长任务上下文溢出时，Compaction、结构化笔记、Sub-agent 分别怎么用？
- 压缩上下文时，哪些信息必须保留？如何检查摘要有没有遗漏任务约束、关键事实和未完成事项？参考：[压缩后的信息核验](../agent/context-engineering.md#上下文压缩后-怎么检查有没有丢信息)。
- 工具返回大量日志或长文档时，如何控制 Token 开销？裁剪或摘要后，怎样保留排障需要的原始证据？参考：[压缩后的交接记录](../agent/context-engineering.md#压缩后的交接记录保留什么)。

可以结合 [提示词工程](../agent/prompt-engineering.md) 和 [上下文工程](../agent/context-engineering.md) 阅读。

## MCP 与 Agent Skills

### MCP 和 Function Calling 有什么区别？

查日志时，**Function Calling** 让模型用工具名和参数表达“要查什么”。应用要发现和调用日志服务提供的工具，可以用 **MCP** 这套协议。

比如模型返回 `searchLogs` 和查询参数，应用可以直接执行本地 Java 方法，也可以通过 MCP 客户端调用另一台机器上的日志工具。多个应用要共用这套工具时，MCP 能让它们按同一套协议接入。

### 有了查日志的工具，还需要 Skill 吗？

查一次日志，告诉模型要查哪个服务、哪个时间段就够了。如果团队经常按同一套步骤排查慢请求，可以把“先按 Trace ID 找到慢请求，再核对耗时最长的调用，最后附上相关日志”写进 `SKILL.md`。下次碰到类似任务，助手就可以按需加载这份说明。工具负责查日志，Skill 记录团队怎么用这些工具排查问题。

**相关问题**

- MCP 解决什么问题？为什么常被类比成 AI 领域的 USB-C？
- MCP Client、MCP Server、Host 分别是什么？
- MCP 的 Tools、Resources、Prompts 分别解决什么问题？
- 生产级 MCP Server 要做哪些安全治理？
- Skills 为什么要延迟加载？Skill 数量增加后，如何避免无关指令和参考资料占满上下文？参考：[延迟加载与渐进式披露](../agent/skills.md#⭐️延迟加载与渐进式披露)。
- Skill 路由怎么做？为什么它和 RAG 相似但目标不同？
- 如何为一个具体任务设计 Skill？哪些内容放进 `SKILL.md`，哪些拆到参考文件，哪些交给脚本执行？参考：[Skill 文件组织](../agent/skills.md#实际项目中怎么组织文件)。
- Skill 如何做版本管理？更新后，不同服务实例和正在执行的任务如何选择版本？参考：[Skill 版本与任务绑定](../agent/skills.md#skill-更新后-正在执行的任务用哪个版本)。
- Skill 指令、MCP 工具返回值和知识库资料发生冲突时，如何核对来源、有效版本和业务规则？参考：[来源冲突处理](../agent/skills.md#skill、工具结果和知识库冲突时听谁的)。

具体的接入和执行过程见 [MCP](../agent/mcp.md)、[Agent Skills](../agent/skills.md) 和 [结构化输出与 Function Calling](../llm-basis/structured-output-function-calling.md)。

## Harness Engineering

### Agent = Model + Harness 怎么理解？

大模型提出下一步动作，配套程序负责检查动作是否允许、执行动作，再把结果交回模型。这套程序以及它提供的工具、运行环境和限制，统称为 **Harness**。

比如编程 Agent 生成了一段补丁。把补丁应用到项目、运行单元测试、将编译报错交给模型继续修改，这些工作都由 Harness 完成。

### 模型说“问题已经修复”，怎么验证？

比如修复一个空指针异常，先看补充的测试用例能否在修改前稳定复现异常，应用补丁后再运行同一条用例和相关回归测试。还要检查代码差异，防止测试通过只是因为断言被删掉了。

![Harness 和 Prompt/Context Engineering 的关系](https://oss.javaguide.cn/github/javaguide/ai/harness/harness-engineering-layers-arch.png)

**相关问题**

- Harness Engineering 是什么？它和 Prompt Engineering、Context Engineering 有什么关系？
- JavaGuide AI Agent 专题归纳的 Harness 六层检查框架分别解决什么问题？
- 模型能力升级后，Harness 里的某些机制为什么需要重新验证？
- 上下文污染、代码熵积累、工具调用可靠性分别怎么治理？
- Agent 工程里为什么需要评测器、验证器和任务状态管理？
- 如果测试依赖外部服务，怎么判断是代码改错了，还是测试环境出了问题？

关于执行环境和反馈机制，可以看 [Harness Engineering](../agent/harness-engineering.md)。

## Workflow、Graph 与 Loop

### Workflow、Graph、Loop 是什么关系？

Workflow 描述要完成哪些步骤，Graph 用节点和有方向的边表示这些步骤和跳转关系。执行时沿着边回到之前的步骤，就形成了循环（Loop）。

比如售后审批流程中的“检查材料”和“补充材料”是两个节点（Node）。材料不全就退回补交，补完再检查，这两条边（Edge）形成了循环。跳转条件完全可以用代码判断。

### 工作流中断后，从哪儿继续执行？

假设工单已经创建，服务却在发送通知之前宕机了。如果保存了工单号和当前进度，恢复后就可以从通知这一步继续。

麻烦的是工单已经创建，进度还没来得及保存。此时要用原来的业务请求号查工单服务，确认是否已经创建成功。**保存检查点能帮助恢复进度，防止重复写入还得靠业务接口的幂等设计。**

**相关问题**

- 为什么 AI 系统需要工作流？
- Graph Loop 和 Agent Loop 有什么区别？
- 外层 Loop 由谁触发下一轮：CI 事件、定时任务、目标检查还是人工审批？
- 外层 Loop 与一次任务内部的 Agent Loop 有什么区别，状态和验证结果怎样交接？
- 哪些任务不适合无人值守？缺少可靠验收信号、涉及高风险写操作或需要业务判断时，怎样停止并转人工？
- Loop 如何防止死循环？
- State 的更新策略怎么选？Replace、Append、Reducer 分别适合什么字段？
- 条件边和动态路由有什么区别？
- 项目为什么选择 LangGraph 等编排框架？以一条实际业务流程为例，节点、条件边和 State 分别怎么设计？参考：[Graph 编排的选型案例](../agent/workflow-graph-loop.md#项目为什么选择-graph-编排)。
- 工具调用失败时，哪些错误适合重试？认证失败和非幂等写操作怎么处理？
- 工作流有哪些特有的安全风险？

更多例子见 [Workflow、Graph 与 Loop](../agent/workflow-graph-loop.md) 和 [Loop Engineering](../agent/loop-engineering.md)。

## 综合设计题

可以用自己做过的一次任务回答下面的问题。涉及效果时，建议把[任务完成率和工具调用指标](../llm-basis/llm-evaluation.md#agent-应用怎么评测)分开讲。具体的售后工单案例见 [Agent 项目面试怎么讲？](./agent-project-interview-guide.md)。

- 如果让 Agent 完成一次需要调用多个工具的长任务，你会如何拆分执行步骤？
- 哪些节点适合交给模型判断，哪些节点应该由规则或代码控制？
- Agent 的计划、工具结果和中间状态如何保存？中断后怎样恢复？
- 工具包含写操作时，权限、参数校验、二次确认和审计怎么设计？
- 什么情况下需要 Multi-Agent？如何控制通信成本和状态一致性？
- 你会记录哪些 Trace，并用哪些指标评估任务完成率、工具调用和执行轨迹？
- Coding Agent 反复修改代码却始终修不好问题，应该检查哪些代码差异和测试结果？什么时候继续尝试，什么时候回退或转人工？参考：[Coding Agent 的失败处理](../agent/loop-engineering.md#coding-agent-反复修不好-下一轮还要继续吗)。
