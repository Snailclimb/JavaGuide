---
title: AgentScope Java 核心概念与架构
description: 介绍 AgentScope Java 如何用 ReActAgent 组织模型调用与工具执行，通过消息、会话状态和运行事件讲清记忆、中断与多 Agent 协作的工作原理。
category: AI 应用开发
tag:
  - AgentScope Java
  - AI Agent
  - Java
head:
  - - meta
    - name: keywords
      content: AgentScope Java,ReActAgent,HarnessAgent,Toolkit,AgentState,RuntimeContext,AgentRun,多智能体协作,Agent 中断
---

[AI Agent](../agent/agent-basis.md#什么是-ai-agent) 的组成常常被概括成下面这个公式。

**Agent = LLM + Planning + Memory + Tools**

用 Java 开发 Agent，大模型可以通过 API 调用，历史消息可以存到数据库里，已有的 Java 方法也可以封装成工具。那 Planning（规划）这部分代码写在哪儿呢？

拿 [ReAct](../agent/agent-basis.md#react) 来说，模型可以先决定第一步做什么，等程序把执行结果交还给它，再决定第二步。这样一来，规划就分散在多轮模型调用中了。

## 什么是 AgentScope Java？

**[AgentScope Java](https://github.com/agentscope-ai/agentscope-java/tree/v2.0.5) 是一个用 Java 开发智能体应用的开源框架。** 它提供了 `ReActAgent` 来组织这个循环。模型发出了什么请求、工具返回了什么结果，框架都会用消息（`Msg`）记录下来，保存在相应的会话状态（`AgentState`）里。

本文以 [AgentScope Java 2.0.5](https://github.com/agentscope-ai/agentscope-java/releases/tag/v2.0.5) 为例，相关代码于 2026 年 12 月 19 日核对。

### ReActAgent 和 HarnessAgent 有什么关系？

`ReActAgent` 负责让模型和工具交替工作。`HarnessAgent` 在它的基础上增加了工作目录、对话历史压缩和子 Agent 等能力。只想让客服根据确认单提交补寄申请，用 `ReActAgent` 就够了。

这里的 `model` 是已经配置好的模型，`partsTools` 是封装了商城补寄服务的 Java 对象。

```java
Toolkit toolkit = new Toolkit();
toolkit.registration().tool(partsTools).apply();

ReActAgent agent = ReActAgent.builder()
    .name("parts")
    .sysPrompt("按确认单提交补寄申请，返回单号。")
    .model(model)
    .toolkit(toolkit)
    .build();
```

`Model` 负责和大模型交互，`Toolkit` 负责管理工具。模型只需要给出工具名和参数，执行 Java 方法的是框架。

看一下 [ReActAgent 的执行过程](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/building-blocks/agent.md#main-loop)。推理（Reasoning）时，模型根据收到的消息和工具描述提出调用请求。到了行动（Acting）这一步，框架找到对应的 Java 方法并执行，再把结果放进下一轮发给模型的消息里。

![Agent 根据上一步的执行结果决定继续调用工具还是给出回答](https://oss.javaguide.cn/github/javaguide/ai/agent/agent-loop-flow.png)

### Agent、模型和会话是一一对应的吗？

同一个 `ReActAgent` 实例可以复用配置好的模型和工具，服务多个用户。要分清这次调用属于谁、接着哪段对话，程序得通过 `RuntimeContext` 指定用户和会话。

比如，用户 u1 在会话 s1 里申请补寄一对耳塞套，已经核对了尺寸和地址，确认单号是 D17。

```java
RuntimeContext ctx = RuntimeContext.builder()
    .userId("u1")
    .sessionId("s1")
    .build();

Mono<Msg> replyMono = agent.call("按确认单 D17 提交补寄申请。", ctx);
```

这里用到了 [Reactor](https://projectreactor.io/docs/core/release/reference/coreFeatures/mono.html) 的 `Mono`。在这个例子里，先拿到一个表示异步执行结果的对象，订阅以后才开始处理这条消息。调用正常结束时，能从中拿到一条 `Msg`。

**只拿到一条回复，模型就只调用了一次吗？** 我们把这次请求拆开看一下。

## 一条消息是怎么触发 Java 方法调用的？

### 模型能看到 Java 方法里的哪些信息？

模型能看到工具名、用途和需要它填写的参数。提交补寄申请要用到确认单号和用户 ID，我们只把前者交给模型填写，后者由服务端提供。看看 `submit` 方法的两个参数。

```java
@Tool(name = "submit", description = "提交已确认的补寄申请")
public String submit(
        @ToolParam(name = "draftId", description = "确认单号")
        String draftId,
        RuntimeContext ctx) {
    return partsService.submit(ctx.getUserId(), draftId);
}
```

方法有两个参数。我们用本地方法模拟补寄服务，把工具注册进去，打印传给模型的参数定义，里面只有一个必填的字符串字段 `draftId`。那 `ctx` 是从哪来的呢？

`@Tool` 和 `@ToolParam` 提供了生成工具描述需要的信息。模型可以根据描述填入 `"D17"`。另一个参数 `RuntimeContext` 由框架在[执行工具时注入](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/building-blocks/tool.md#receiving-context)，里面的用户 ID 来自前面调用 Agent 时传入的上下文。

用户 ID 应该由服务端根据登录信息确定。假如用户 u1 在对话里把 D17 改成了别人的确认单号 D18，参数类型仍然是字符串，补寄服务却应该拒绝这次提交。

### 工具调用请求和工具执行结果是怎么对应起来的？

**框架用工具调用 ID 把请求和结果配成一对。** 即使模型一次要求查两张确认单，两次调用的工具同名，程序也能分清[先返回的结果属于哪次查询](./langchain.md#同一个工具调用两次-结果怎么对应)。

AgentScope Java 用 **Msg 表示一条消息**。消息有角色，还可以包含多个内容块（ContentBlock）。普通文字可以放进 `TextBlock`，调用哪个工具、传什么参数也有专门的内容块。

我们用一个模拟模型，固定让它第一次请求调用 `submit`，第二次返回一段写好的答复。工具换成本地 Java 方法，每执行一次就给计数器加 1，返回“补寄单 B26”。下面是一次正常运行后，从会话里读到的 4 条消息。

| 消息                     | 主要内容                                 |
| ------------------------ | ---------------------------------------- |
| 用户的 `TextBlock`       | 按确认单 D17 提交补寄申请                |
| 助手的 `ToolUseBlock`    | 调用 `submit`，参数为 D17，调用 ID 为 t1 |
| 工具的 `ToolResultBlock` | 调用 t1 返回了补寄单 B26                 |
| 助手的 `TextBlock`       | 已提交，补寄单号 B26                     |

第一次调用模型时，模型能看到系统指令、用户消息和可用工具的描述。第二次调用时，多了中间两条消息。到这一步，模型才知道补寄单号是 B26。

在这里，`ToolUseBlock` 和 `ToolResultBlock` 里的 t1 指向同一次调用。

D17 和 B26 则是业务上的编号。前者标识用户确认的申请内容，后者是补寄服务创建的单号。下一轮模型再提交 D17，工具调用 ID 可能变成 t2，申请还是同一笔。

### maxIters 设为 1，模型最多调用一次吗？

还可能再调一次。`maxIters` 限制的是 ReAct 循环的迭代次数，达到上限后，框架还可以让模型根据已有结果做总结。

创建 Agent 时加上 `.maxIters(1)`，用同一个模拟模型再跑一遍。这次我们把每次调用模型时提供的工具列表也打印出来。

| 检查项           | 原来的配置 | `maxIters(1)` |
| ---------------- | ---------- | ------------- |
| 第一次可用的工具 | `submit`   | `submit`      |
| 提交工具执行次数 | 1          | 1             |
| 第二次可用的工具 | `submit`   | 空            |

两次都调了两遍模型，最终消息的生成原因却从 `MODEL_STOP` 变成了 `MAX_ITERATIONS`。再看设了上限的那次运行，第二次模型输入里多出了一条让模型根据现有情况直接总结的提示。

在这个版本的 [ReActAgent 实现](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/main/java/io/agentscope/core/ReActAgent.java#L4185-L4223)里，第一轮模型要求调用工具，工具执行完就用完了这次循环的迭代次数。此时手里只有工具结果，还缺给用户的答复。框架又调用了一次模型做总结，这次没有再给它提供工具。

![maxIters 设为 1 时，提交 D17 得到补寄单 B26 后，框架还会再调用一次模型做总结，这次不再提供工具](https://oss.javaguide.cn/github/javaguide/ai/framework/max-iters-summary.webp)

所以，`maxIters` 可以限制循环走几轮。假如模型在一轮里要求查两笔订单，工具仍然可能执行两次。想算这次请求到底花了多少钱，还得把实际发给模型的请求都算上。可以对照一下[其他框架的执行次数限制](./ai-framework-selection.md#把上限设成-3-到底限制了什么)。

## 怎么知道 Agent 执行到哪一步了？

可以用 `streamEvents` 订阅执行过程中产生的事件。比如，前端想在客服回答之前显示“正在提交补寄申请”，该等到哪个事件？

我们在提交工具的第一行加了一条日志，再执行一次补寄申请。省掉部分事件，按收到的顺序看一下。

```text
ToolCallEndEvent
ModelCallEndEvent
ToolResultStartEvent
进入 Java 方法 submit
ToolResultTextDeltaEvent
ToolResultEndEvent
```

**怎么都收到 `ToolCallEndEvent` 了，程序才刚准备进入 `submit` 方法？**

这里结束的是模型对这次工具调用请求的输出。接下来框架才能拿着完整的工具名和参数去执行。要是收到这个事件就给用户弹出“提交成功”，连补寄服务都还没调到。

![ToolCallEndEvent 表示模型已输出工具请求，随后程序才进入 submit，ToolResultEndEvent 只说明结果已输出完，还要看结果里有没有补寄单号](./images/agentscope-java/tool-event-timeline.svg)

`ToolResultEndEvent` 表示工具结果已经输出完了。工具返回“确认单已过期”也会有这个事件。刚才那次能提示用户申请成功，是因为补寄服务返回了新单号 B26。

如果想给所有请求统计耗时，可以用[中间件（Middleware）](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/building-blocks/middleware.md#overview)在执行前后记下时间。比如 `onAgent` 可以统计整个回复过程，`onModelCall` 可以观察单次模型调用，`onActing` 可以观察[这一轮工具的执行过程](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/main/java/io/agentscope/core/ReActAgent.java#L3129-L3142)，一轮里可能有多个工具调用。

假如一次回复用了 5 秒，其中提交工具就占了 4 秒，这时候换个生成速度更快的模型，能省下的时间也有限。

## 共用一个 Agent，会不会读到其他用户的聊天记录？

### AgentState 里保存了什么？

在 AgentScope Java 2.0 里，**`RuntimeContext` 用来传递本次调用需要的信息，`AgentState` 用来保存会话状态。** 前面看到的 4 条消息就保存在 `AgentState` 的上下文里。按需启用相应功能后，会话状态里还可以有历史摘要、待办事项、工具权限等信息。

用户接着问“刚才的单号是多少？”如果第二次只把这句话发给模型，模型连我们问的是订单号还是补寄单号都不知道。

这次创建 Agent 时，我们用 `.stateStore(new InMemoryAgentStateStore())` 配置了一个内存存储。先让 u1 在 s1 会话里完成一次正常提交，再换几组用户 ID 和会话 ID，都问一句“单号是多少？”

我们看一下每次**实际发给模型的消息**。

| 用户 | 会话 | 这次提问之前能看到什么？                    |
| ---- | ---- | ------------------------------------------- |
| u1   | s1   | 系统指令和刚才的 4 条消息，包括补寄单号 B26 |
| u1   | s2   | 只有系统指令                                |
| u2   | s1   | 只有系统指令                                |

这里特意检查了发给模型的消息。模拟模型从第二次调用开始，每次都固定回复“已提交，补寄单号 B26”。只看最终回答，会以为这三次都读到了上一笔申请。

反过来也一样。大模型答不上来，可能是之前的记录没有读出来，也可能是放进上下文的消息太多，模型忽略了其中的单号。排查[记忆问题](../agent/agent-memory.md#排查记忆问题时先看检索-trace)时，这两种情况要分开看。

### 应用重启以后还能记得吗？

得看状态放在哪儿。读一下 [ReActAgent 加载状态的代码](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/main/java/io/agentscope/core/ReActAgent.java#L657-L707)，就能看出差别。

- 没有配置 `AgentStateStore` 时，`ReActAgent` 可以按用户 ID 和会话 ID 复用当前实例缓存的状态。换个新实例，原来那份缓存就用不上了。
- 配置了 `AgentStateStore`，每次调用开始时会从存储里加载相应的状态，正常结束时再保存。新实例如果能访问同一份存储，也可以读到原来的对话。

![ReActAgent 根据 RuntimeContext 中的用户和会话信息定位 AgentState，配置 AgentStateStore 后可以加载和保存会话状态](https://oss.javaguide.cn/github/javaguide/ai/framework/runtime-context-agent-state.webp)

这里要分清**换一个 Agent 实例**和**重启整个应用**。前面用的 `InMemoryAgentStateStore` 可以在同一进程里供多个实例共用，进程一退出，存进去的会话状态也就丢了。实际项目里可以根据部署方式选择[文件、Redis 或 MySQL 等存储](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/building-blocks/context.md)。

即使会话和补寄单都存在 MySQL 里，保存会话和创建补寄单也不一定在同一个事务里。补寄服务已经建了单，应用却在保存会话前重启了，聊天记录里就可能找不到 B26。要确认提交结果，拿确认单号去补寄服务查更可靠。

## 点了“停止生成”，Agent 是怎么停下来的？

用户刚让客服提交补寄申请，就发现收货地址选错了，赶紧点了“停止生成”。这时候，已经发给补寄服务的请求会怎么样？

### 怎样找到要停止的那次调用？

用户等回复时又问了一句“发货前能改地址吗？”同一个用户 u1、同一个会话 s1，现在有了两次调用。光凭这两个 ID，后端还不知道用户要停哪一次。

如果需要单独控制一次调用，可以用 `prepareCall` 拿到一个 [AgentRun](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/building-blocks/agent.md#control-one-execution) 对象。这里的 `text` 就是用户发来的消息。

```java
AgentRun<Msg> run = agent.prepareCall(
    List.of(new UserMessage(text)), ctx);

String runId = run.runId();
CompletableFuture<Msg> replyFuture = run.stream()
    .single()
    .toFuture();
```

执行到 `prepareCall` 时，状态还是 `CREATED`。应用可以先记下 `runId` 和对应的 `run`，再通过 `toFuture()` 订阅，启动这次调用。同一个 `AgentRun` 只能订阅一次。想拿到前面那样的过程事件，可以在一开始就用 `prepareRun`，订阅它返回的事件流。

在同一个 `ReActAgent` 实例上，同一用户同一会话的调用会[排队执行](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/main/java/io/agentscope/core/ReActAgent.java#L745-L757)。我们让第一次调用暂时停在等待模型返回的地方，再发起第二次调用，看看两次的状态。

| 操作                       | 第一次调用 | 第二次调用 |
| -------------------------- | ---------- | ---------- |
| 两次都已订阅               | 运行中     | 排队中     |
| 中断第二次调用             | 运行中     | 已取消     |
| 让第一次调用继续执行到结束 | 已完成     | 已取消     |

第二次调用还在排队时，对它执行 `interrupt()`，状态就从 `QUEUED` 变成了 `CANCELLED`，第一次调用不受影响。

回到表格第一行。如果这时候按会话调用 `agent.interrupt("u1", "s1")`，通知的会是正在执行的那一次。想取消排在后面的那一句，就得找它自己的 `AgentRun`。

这个排队机制只管当前实例。服务部署了多个副本，不能指望把会话历史放进 Redis，所有机器上的执行就自动排好队了。

### 为什么一次调用既是 COMPLETED，又是 INTERRUPTED？

`COMPLETED` 说的是调用正常返回了一条消息，`INTERRUPTED` 说的是框架为什么生成这条消息。

这次我们要中断的是正在执行的第一次调用。后端根据 `runId` 找到状态为 `RUNNING` 的那次调用，执行 `run.interrupt()`。等这次调用结束，从 `replyFuture` 拿到回复 `reply`，可能会看到下面这两条记录。

```text
run.status()              = COMPLETED
reply.getGenerateReason() = INTERRUPTED
```

**这时用的是协作式中断。** 框架先记下中断请求，等执行过程检查到这个信号，再做相应的处理。所以，即使 `interrupt()` 已经返回了 `true`，马上读 `run.status()` 仍然可能是 `RUNNING`。

看看 [ReActAgent 处理用户中断的代码](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/main/java/io/agentscope/core/ReActAgent.java#L4642-L4677)。如果历史里有工具调用请求还缺少对应的结果，框架会给它补上一条错误结果。接着，框架会追加一条生成原因为 `INTERRUPTED` 的助手消息，尝试保存会话并返回这条消息。

站在调用方的角度，订阅的流正常给出了一条消息并结束，[AgentRun 就把状态记为 `COMPLETED`](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/main/java/io/agentscope/core/agent/AgentRun.java#L65-L92)。至于为什么得到这条消息，还要看它的 `getGenerateReason()`。这两个值可以同时出现，框架的[单元测试](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/agentscope-core/src/test/java/io/agentscope/core/agent/AgentRunTest.java#L250-L265)也检查了这种情况。

**刚才那张补寄单到底提交了没有？** 我们用同一条“按确认单 D17 提交补寄申请”做了两次对照。一次让模拟模型晚一点返回工具调用请求，另一次让它晚一点返回最后的答复。两次都在等待期间调用 `run.interrupt()`，再让模拟模型继续返回。

| 发出中断请求的时机 | 会话里有没有工具结果？ | 提交次数 |
| ------------------ | ---------------------- | -------- |
| 等第一次模型响应时 | 没有                   | 0        |
| 等第二次模型响应时 | 有，补寄单 B26         | 1        |

两次拿到的 `run.status()` 都是 `COMPLETED`，从 `replyFuture` 取得的消息也都标记为 `INTERRUPTED`。可第二次只差把单号告诉用户，提交工具早就执行完了。

![第一次等待模型时中断，尚未提交补寄单，第二次等待时中断，提交工具早已返回单号 B26](./images/agentscope-java/interrupt-timing.svg)

还有一种情况更麻烦，补寄服务已经建单，工具却一直没有收到响应。框架为补齐消息而写入的错误结果，也证明不了补寄服务建单失败了。

### 换成 cancel() 能撤回补寄申请吗？

`run.cancel()` 可以直接取消这次响应式执行，调用方收到的是取消异常。它和运行中的 `interrupt()` 有不同的结束方式。即使客户端不再接收任何消息，已经发到补寄服务的请求也可能继续执行。

用户担心的是耳塞套会不会寄到错误的地址。拿着确认单号 D17 去补寄服务查一下，如果已经生成了 B26，就要接着查仓库发货了没有，地址还能不能改。

如果结果暂时查不到，也不能每次点重试都创建一张新单。比如商城规定同一张确认单只能创建一笔补寄申请，可以让补寄服务按确认单号做[幂等处理](../llm-basis/structured-output-function-calling.md#_4-幂等-别让重试变成重复扣款)。

回头看一下刚才的两次中断。用户点了“停止生成”以后，程序要回答的其实是几个不同的问题。

| 想知道什么？             | 去哪里看？                  |
| ------------------------ | --------------------------- |
| 这次调用是怎么结束的？   | `run.status()`              |
| 为什么收到这条助手消息？ | `reply.getGenerateReason()` |
| 提交工具执行到了哪一步？ | 工具调用事件和工具结果      |
| 补寄单有没有创建成功？   | 按确认单号查询补寄服务      |

如果希望提交之前先等用户确认，可以让权限检查要求用户审批。收到 `PERMISSION_ASKING`，程序能找到等待确认的工具请求，后续再把审批结果交回去。用户中断以后说一句“继续”，和批准某一次具体的工具调用是两回事。

至于审批时怎么把用户的决定和工具请求对应起来，可以对照 [Spring AI Alibaba 的做法](./spring-ai-alibaba.md#用户明天才点同意-怎么继续执行)。

## 多个 Agent 是怎么协作的？

用户想知道新款耳塞套能不能装在旧耳机上，还有没有库存。查一张型号对照表就能确定的事，补寄 Agent 直接调工具就行。要是得翻不同批次的说明书、核对接口尺寸和配件编号，可以请专门负责配件兼容性的 Agent 帮忙。

### 再请同一个专员帮忙，为什么还要重新说一遍型号？

用 `HarnessAgent` 配置好[子 Agent](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/harness/subagent.md) 后，主 Agent 可以通过 `agent_spawn` 把任务交出去。专员可以使用自己的工具查说明书，把结论和依据交回主 Agent。主 Agent 拿到兼容的配件编号以后，再查库存。

这时候用户补充说，“我买的是去年 6 月那批，再帮我看看”。

假设又调了一次 `agent_spawn`，指定的 `agent_id` 和上次一样。新接到任务的专员还记得刚查过哪款耳机吗？

默认情况下，每次 `agent_spawn` 都会创建新的子 Agent 和会话。**`agent_id` 指定要找哪一类专员，`agent_key` 才能指向刚才那一位。** 想让原来的专员接着查，可以用它返回的 `agent_key` 调用 `agent_send`，把生产批次补充进去。

### 主 Agent 等超时了，专员还在查吗？

有可能。这个版本里，子 Agent 可以同步返回结果，也可以在后台处理。按默认的[同步等待方式](https://github.com/agentscope-ai/agentscope-java/blob/v2.0.5/docs/v2/en/docs/harness/subagent.md#sync-or-background)，等待超时以后，仍在执行的任务可以转到后台，返回 `timeout_promoted` 和 `task_id`。

![等待超时后原任务转到后台，按 task_id 可以查看原任务的进度，重新派发可能让两位专员同时核对同一份说明书](https://oss.javaguide.cn/github/javaguide/ai/framework/agent-timeout-background-task.webp)

这时再调一次 `agent_spawn`，可能就有两位专员在翻同一份说明书了。**想知道刚才那项任务做完了没有，用 `task_id` 查进度。** 如果用户又补充了一个型号，想请原来的专员接着查，就用 `agent_key` 找到这位专员。

## 已经有 Spring 服务和工作流了，还需要 AgentScope Java 吗？

已有服务能按固定步骤处理的请求，交给原来的程序就行。如果每一步查什么都要看上一步的结果，还希望能跟踪、中断这次执行，就值得看看 AgentScope Java。

假设商城已经有了订单、库存、补寄等 Spring 服务。用户在库存页面选好小号耳塞套，点一下“查询”，直接调用库存服务就行。只是想把查询结果整理成一段用户容易看懂的话，可以用 [Spring AI](./spring-ai.md) 调用一次模型。

换成客服对话框，用户可能问“上次申请的那对发货了吗？没发的话，地址还能改吗？”这时要先查发货状态，再决定要不要继续查修改地址的条件。像这样，下一步查什么取决于上一步拿到了什么，可以考虑 `ReActAgent`。想把一次回复拆成模型调用、工具执行等事件展示给用户，或者需要单独中断一次运行，前面介绍的接口就能派上用场。

有些业务流程早就规定好了，比如用户确认、创建补寄单、仓库出库、回填物流单号。仓库明天才出库，也没必要让 Agent 一直等到明天。原来的订单系统或[工作流](../agent/workflow-graph-loop.md)可以继续跟踪这些状态，Agent 在用户询问时去查最新进度。

## 总结

开头提到的 Planning，在 `ReActAgent` 里可以分散到多轮模型调用中。模型决定用哪个工具，`Toolkit` 执行对应的 Java 方法，模型拿到结果再决定下一步。

要接着上次的对话聊，按用户和会话找 `AgentState`。要停掉某一次调用，找对应的 `AgentRun`。

再看用户点“停止生成”的两次实验。两次回复的生成原因都是 `INTERRUPTED`，一次没提交，另一次已经建了单。**中断能影响接下来的执行，已经发生的业务操作还得去业务服务里核实。**
