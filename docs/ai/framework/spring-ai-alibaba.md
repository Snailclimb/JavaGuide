---
title: Spring AI Alibaba 核心概念与架构
description: 介绍 Spring AI Alibaba 在 Spring AI 之上提供的 Agent Framework 和 Graph Core，讲清 ReactAgent 的工具调用循环、图的状态管理、Hook 和拦截器、多 Agent 协作与人工审批机制。
category: AI 应用开发
tag:
  - Spring AI Alibaba
  - Java AI
  - AI Agent
head:
  - - meta
    - name: keywords
      content: Spring AI Alibaba,Spring AI,ReactAgent,Agent Framework,Graph Core,StateGraph,OverAllState,KeyStrategy,多 Agent,LlmRoutingAgent,人工审批
---

已经用 Spring AI 接入了大模型，再用 Spring AI Alibaba 开发 Agent，原来配置好的模型和工具还能接着用吗？

可以。**[Spring AI Alibaba](https://github.com/alibaba/spring-ai-alibaba) 是一个构建在 [Spring AI](./spring-ai.md) 之上的开源 Java AI 应用开发框架。** 它复用了 Spring AI 的模型、消息和工具等接口，在此基础上提供了开发 Agent、组织多个 Agent 协作和编排工作流的能力。

## 有了 Spring AI，为什么还需要 Spring AI Alibaba？

用 Spring AI 的 [ChatClient](./spring-ai.md#chatclient-和-chatmodel-有什么区别)，我们就可以给大模型提供工具。模型要求查订单，程序就调用已有的订单服务，把结果交回模型，让它接着回答用户的问题。

假如模型接下来要求提交换货申请呢？我们希望先把申请内容展示给用户，等用户确认以后才能提交。用户可能明天才点确认，程序得记住上次执行到了哪一步，还有哪些操作等着执行。

如果把查订单、生成申请、等待确认、提交申请分别看作一个步骤，就可以用一张图来描述它们之间的执行关系。Spring AI Alibaba 提供了执行这张图的能力，还把模型选择工具、程序执行工具的常见流程封装成了 `ReactAgent`。

**使用 Spring AI Alibaba 是不是只能接入通义千问？**

看一下创建 Agent 的代码就知道了。假设 `model` 是已经配置好的模型，`orderTool` 是一个查询订单的工具。

```java
var agent = ReactAgent.builder()
    .name("returns")
    .model(model)
    .tools(orderTool)
    .build();
```

传给 `model` 方法的是 Spring AI 的 `ChatModel`，这里的 `orderTool` 也是 Spring AI 的 `ToolCallback`。用哪个模型，取决于你传进来的实现。当然，想让模型选择查询工具，还得确认它支持工具调用。

## Agent Framework 和 Graph Core 有什么关系？

**Agent Framework 本身就运行在 Graph Core 之上。** 创建 `ReactAgent` 时，框架已经替我们组织好了节点和边。我们也可以直接用 `StateGraph` 定义自己的工作流，交给同一个图执行引擎运行。

| 组件            | 在客服问答里负责什么？                                               |
| --------------- | -------------------------------------------------------------------- |
| Spring AI       | 把消息和工具描述交给模型，用 `ToolCallback` 调用已有的 Java 方法     |
| Agent Framework | 组织模型和工具之间的多轮交互，提供路由、顺序执行、并行执行等组合方式 |
| Graph Core      | 按节点间的依赖关系执行任务，管理状态更新和检查点                     |

![封装好的 Agent 和自定义工作流都由 Graph Core 执行，Spring AI 提供模型调用和工具支持](https://oss.javaguide.cn/github/javaguide/ai/framework/agent-framework-graph-core.webp)

这和 Python 里 [LangChain 的 Agent 建立在 LangGraph 上](./langchain.md#有了-langchain-什么时候还需要-langgraph)有些相似。在 Spring AI Alibaba 里，两种写法还可以组合起来。我们可以自己编排整个工作流，只在其中一个节点里用 `ReactAgent`。

下面以 [Spring AI Alibaba 2.1.0.1](https://github.com/alibaba/spring-ai-alibaba/releases/tag/v2.1.0.1) 为例。这个版本对应 Spring AI 2.1.0。两个项目的版本号各自维护，阅读源码时要留意[版本对应关系](https://java2ai.com/docs/versions/)。

## ReactAgent 是怎么工作的？

`ReactAgent` 名字里的 ReAct，指的是 [Reasoning 和 Acting](../agent/agent-basis.md)。模型根据当前信息决定下一步做什么，程序执行后把结果交还给模型。拿到新的信息，模型再决定是否需要继续调用工具。

用户问“订单 A 的耳机左边没声音，能换货吗？”我们顺着图看一遍模型和查单工具是怎么配合的。

### 一个 Agent 里有哪些节点？

打开 [ReactAgent 的源码](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/ReactAgent.java#L361-L439)，可以看到它在创建 `StateGraph` 时，会把调用模型的 `AgentLlmNode` 加进去。有工具可用时，还会加入执行工具的 `AgentToolNode`。

假设商城的换货规定已经提供给了模型，查一次订单就能回答。这次执行过程可以简化成下面这样。

| 经过的节点 | 执行结果                           |
| ---------- | ---------------------------------- |
| 模型节点   | 要求查询订单 A                     |
| 工具节点   | 执行查询，返回签收时间等信息       |
| 模型节点   | 结合换货规定，告诉用户需要哪些凭证 |

第一行和第三行经过的是同一个模型节点。第一次执行时，模型知道商城的换货规定，用户也说了耳机出了什么问题，可模型还不知道订单的签收时间。第二次执行时，消息列表里已经多了一条带有查单请求的 `AssistantMessage`，还有一条保存了查询结果的 `ToolResponseMessage`。

在常见的工具调用流程里，模型回复里有工具调用请求，就转到工具节点。工具结果需要交给模型处理，就再回到模型节点。模型直接给出最终答复，这次循环就可以结束了。如果工具配置了直接返回结果，还可以省掉后面那次模型调用。

![模型节点提出工具请求，图调度工具节点执行，查单结果写入消息后交回同一个模型节点，得到最终答复后结束](./images/spring-ai-alibaba/react-agent-graph.svg)

如果只想拿最终回复，可以用 `agent.call(...)`，返回的是 `AssistantMessage`。想看看执行完以后状态里有哪些数据，可以用 `agent.invoke(...)`，返回的是 `Optional<OverAllState>`。比如，用户说客服查错了订单，我们就可以去看状态里保存的消息，核对模型要求查的是哪一单，工具又返回了什么。

### ChatClient 已经会调工具了，怎么又多了一个工具节点？

单独用 Spring AI 2.x 的 `ChatClient` 时，默认注册的 [ToolCallingAdvisor](./spring-ai.md#工具调用是怎么实现的) 就能执行工具，再把结果交回模型。

查订单可以直接执行，提交换货申请却要先让用户确认。要是模型节点里的 `ChatClient` 已经返回了“换货单创建成功”，下一个节点才问用户“确认提交吗”，就晚了。

看一下 [AgentLlmNode 构造请求的代码](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/node/AgentLlmNode.java#L562-L582)，你会发现它关闭了工具调用 Advisor 的自动注册，在默认的请求实现里还会移除 `ToolAdvisor`。模型可以照常收到工具描述，提出调用请求。**拿到请求之后，什么时候执行工具，交给图来控制。**

比如某一轮只允许查订单，应用可以把这次提供给模型的工具限制在查询范围内。这个版本的 `ReactAgent` 会根据 [Advisor 处理后的实际请求](https://github.com/alibaba/spring-ai-alibaba/releases/tag/v2.1.0.0)确定这次有哪些工具可用。创建 Agent 时注册过提交申请的工具，不代表每一轮都能调用它。

### Hook 和 Interceptor 有什么区别？

要在 Agent 运行到某一步时检查状态，可以用 Hook。要控制一次调用要不要执行、失败后要不要重试，可以用 Interceptor。

**Hook（钩子）可以在 Agent 或模型执行前后参与图的执行。** 比如 `AgentHook` 可以在进入 Agent 时准备资料，在结束时检查结果。`ModelHook` 则可以在每次调用模型前后检查状态。前面那次问答只进入了一次售后 Agent，模型节点却经过了两次。如果整个任务最多允许调用 5 次模型，可以用 `ModelCallLimitHook` 限制。

**Interceptor（拦截器）可以包住一次具体调用。** 比如 `ToolInterceptor` 拿到查单请求，调用 `handler.call(request)` 执行工具。查单超时了，可以在这里判断是否还要再试一次。另一个常用的 `ModelInterceptor` 可以在调用模型前调整本次请求，拿到结果后再做处理。

如果担心模型反复要求查同一笔订单，可以在创建 Agent 时用 `toolCallLimits(3, 10)` 限制[一轮里的工具调用次数](https://java2ai.com/docs/frameworks/agent-framework/tutorials/agents/)。这里的 3 是每个工具的调用上限，10 是所有工具合计的调用上限。模型一次回复就能提出多个工具请求，这两个数字都不能当作模型的调用次数。

## 图里的节点怎么共享数据？

查订单的节点返回签收时间，查换货规定的节点返回政策原文。下一个节点要用这两份资料判断能不能换货，光拿到上一个节点的返回值就不够了。

### StateGraph 和 OverAllState 有什么区别？

**`StateGraph` 描述图里有哪些节点、节点之间怎么走、各个字段的更新怎么合并。`OverAllState` 保存的是执行过程中各个节点要用的数据。**

比如，订单查询节点拿到订单号，查出签收时间以后，可以只返回这一项更新。

```java
return Map.of("signedAt", signedAt);
```

政策检索节点也只返回自己查到的内容。

```java
return Map.of("policy", policy);
```

程序通过 `addNode` 注册节点，用 `addEdge` 声明固定的执行顺序，需要根据状态选择下一步时可以添加条件边。调用 `compile()` 得到 `CompiledGraph`。等到图真正执行，两个节点的更新合并到状态里，后面的节点就能同时读取 `signedAt` 和 `policy`。

### 两个节点都返回 answer 怎么办？

想让汇总节点拿到换货和发票两份答复，最简单的办法是让两个节点写不同的字段。如果都返回 `Map.of("answer", ...)`，能不能保留两份就取决于 `answer` 的合并规则了。

Spring AI Alibaba 可以通过 [KeyStrategy](https://java2ai.com/docs/frameworks/graph-core/core/core-library/) 给不同的状态字段指定不同的合并规则。

- **ReplaceStrategy** 用新值替换原来的值。用户修改了这次换货的收件地址，后续提交时应该用新地址。
- **AppendStrategy** 把新增内容追加到列表里。用户又补交了一张故障照片，只需要交回这张照片的信息。
- 如果已经有了申请编号，相同编号的进度更新需要合并，不同编号的申请又要分开，可以自己实现 `KeyStrategy`。

拿 `ReactAgent` 来说，它的 [`messages` 字段](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/ReactAgent.java#L816-L828)用的是 `MessageIdStrategy`。没有消息 ID 的消息可以追加，有相同消息 ID 的消息可以在原位置更新。我们自己指定的 `outputKey` 对应的字段，默认用的是替换策略。

假设先写入换货答复，再写入发票答复。下面三种写法，汇总节点读到的内容各不相同。

![先写换货再写发票时，替换 answer 只留下发票答复，追加到列表能保留两份答复，分开写入则能按字段取出各自的答复](https://oss.javaguide.cn/github/javaguide/ai/framework/state-answer-write-strategies.webp)

左边用的是替换策略，后写入的发票答复把换货答复覆盖了。要是写入顺序反过来，留下的就是换货答复。中间的列表保留了两份答复，汇总时还得分清各自的来源。这里最简单的办法是像右边这样，给两个 Agent 分别设置 `outputKey`，汇总时按 `returnAnswer` 和 `invoiceAnswer` 取就行了。

如果你用过 Python 的 LangGraph，可能会想到 [Reducer](./langgraph.md#reducer-是怎么合并状态的)。两者都能指定某个字段收到更新以后怎么合并。不过，上面说的覆盖有个前提，两个更新是先后写入的。在 LangGraph 的同一个执行步里，两个节点同时更新一个没有指定合并规则的普通字段，框架会直接报错。

### 写进状态的数据，模型都能看到吗？

不会。假设图里有用户的收货地址、订单编号、故障照片和发票抬头。负责解答发票问题的模型通常用不上耳机的故障照片。

给模型组织请求时，可以通过 `instruction` 引用它需要的字段。比如前一个节点把换货规定存到了 `policy`，后面的 Agent 可以用 `"请根据以下规定回答换货问题：{policy}"` 作为任务指令。框架在运行到这里时才拿状态里的值填进去。

这里还得看子 Agent 是否继承了父流程的消息。只给它写了一句“请处理发票问题”，原始对话里如果带着收货地址，模型仍然有可能看到。需要限制它能读取哪些内容，就得检查实际传过去的消息和工具权限。更多细节可以看[多 Agent 之间怎样通信和共享状态](../agent/multi-agent.md#agent-之间应该怎样通信和共享状态)。

## 多个 Agent 是怎么协作的？

商城的售后和发票业务各有自己的知识库和工具，我们给它们分别配置了售后 Agent 和发票 Agent。用户给客服发来这样一条留言。

> 耳机左边没声音，能换货吗？另外，发票抬头也写错了，怎么改？

只选一个 Agent，用户的两个问题就会漏掉一个。可用户下次只问发票时，也没必要再让售后 Agent 跑一趟。我们可以根据这次留言的内容决定把任务分给谁。

![固定流程与运行时动态分派任务的区别](https://oss.javaguide.cn/github/javaguide/ai/agent/multi-agent-static-vs-dynamic-orchestration.webp)

### 路由一次，只能选一个 Agent 吗？

不一定。假设我们用 `LlmRoutingAgent` 来分配任务，两个子 Agent 分别叫 `returns` 和 `invoice`。它们的 `description` 分别说明自己能处理哪些问题。

```java
var router = LlmRoutingAgent.builder()
    .name("support")
    .model(model)
    .subAgents(List.of(returns, invoice))
    .build();
```

收到用户消息后，默认的路由节点会把可选的 Agent 名称和职责告诉模型，让它选出相关的 Agent，并给每个 Agent 分配一个具体的问题。比如，模型可以返回下面这样的结果。

```json
{
  "agents": [
    {
      "agent": "returns",
      "query": "耳机左边没声音，能换货吗？"
    },
    {
      "agent": "invoice",
      "query": "发票抬头写错了，怎么改？"
    }
  ]
}
```

[RoutingNode](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/flow/node/RoutingNode.java#L124-L145) 会检查模型选出来的名称能不能对应到已经注册的子 Agent。上面这两个都能找到，就把拆出来的两个问题分别放到 `returns_input` 和 `invoice_input` 里，通过 `MultiCommand` 指定接下来要执行的节点。

比如发票 Agent 可以这样声明。

```java
var invoice = ReactAgent.builder()
    .name("invoice")
    .description("处理发票问题")
    .instruction("请处理 {invoice_input}")
    .model(model)
    .outputKey("invoiceAnswer")
    .build();
```

`description` 是给路由模型看的，方便它选人。`instruction` 是发票 Agent 执行时用的，里面的占位符会被替换成分给它的问题。`outputKey` 还要等它回答完才用得上，后续节点凭这个名字找答案。

### 两个 Agent 都执行了，为什么少了一份答复？

用户只收到了换货答复。翻开调用记录，发票 Agent 明明也给出了修改抬头的入口。这份答复是在哪一步丢的呢？

我们用模拟的 `ChatModel` 固定路由结果和两个子 Agent 的回答。为了把调用次数算清楚，两个子 Agent 都只调用一次模型就给出答复，整个过程不调工具，也没有重试。

先给售后 Agent 配置 `outputKey("returnAnswer")`，再分几种情况看一下 `router.invoke(...)` 的执行结果。

| 路由和输出配置                         | 模型调用次数 | 最终回答       |
| -------------------------------------- | ------------ | -------------- |
| 只选售后                               | 2 次         | 只有换货       |
| 两个都选，发票 Agent 没配 `outputKey`  | 3 次         | 只有换货       |
| 两个都选，分别配置了不同的 `outputKey` | 4 次         | 换货和发票都有 |

**两边各调用了一次模型，加上路由那一次，一共 3 次。最后一行的第 4 次是从哪儿来的？**

看一下 [RoutingMergeNode 的实现](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/flow/node/RoutingMergeNode.java#L88-L135)就明白了。路由分支执行完以后，还有一个汇总节点。它遍历这次选中的子 Agent，取出它们各自的 `outputKey`，再到状态里找对应的回答。

只收到一份有效回答，它就直接把这份回答作为结果返回。收到多份回答，才会把用户的原始问题和各个 Agent 的回答一起发给模型，让模型整理成一份答复。这里多出来的就是第 4 次调用。

第 2 行里，发票 Agent 明明已经回答了，汇总节点却拿不到它的 `outputKey`，遍历到它时就跳过去了。手里只剩换货这一份回答，自然也就省掉了最后那次模型调用。

![售后和发票都执行后，汇总节点按 outputKey 读取回答，缺少发票输出键时只能取到换货答复](./images/spring-ai-alibaba/routing-output-keys.svg)

所以，碰到少了一份答复的情况，可以顺着 `OverAllState` 里的三个字段往下查。先看 `invoice_input` 里有没有分给发票 Agent 的问题，再看 `invoiceAnswer` 里有没有它生成的答复，最后看 `merged_result` 有没有把这份答复合进去。

如果前两项都有，发给汇总模型的消息也确实带上了两份材料，最后仍然少了一项，这时才需要检查汇总模型有没有漏掉内容。

### LlmRoutingAgent 和 ParallelAgent 有什么区别？

两种写法都能并行执行，区别在于**由谁决定哪些任务要执行**。`LlmRoutingAgent` 让模型根据用户的问题选出一个或多个子 Agent。

假设商城规定每一张换货申请都要同时检查两项内容，商品是否符合换货条件，收货地址是否在配送范围内。两项检查都得做，就没必要先调用一次模型来选。可以用 `ParallelAgent` 组织固定的并行任务。如果两个检查都是现成的 Java 方法，直接在业务代码里并行查询也可以。

还有一个区别。给 `ParallelAgent` 配置汇总结果的 `outputKey` 后，它的[默认合并策略](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/flow/agent/ParallelAgent.java#L343-L354)把子 Agent 的各项结果整理成一个 Map。拿到两份结果以后，要不要再调模型组织语言，可以由我们决定。前面算出来的 4 次调用，换成另一种编排方式就不一定成立了。

前面讨论过普通图节点都写 `answer` 这个字段会怎么样。如果把两个 `ReactAgent` 交给 `ParallelAgent`，都显式指定 `outputKey("answer")`，连运行那一步都走不到。`ParallelAgent` 在构建时就会[检查重复的输出键](https://github.com/alibaba/spring-ai-alibaba/blob/v2.1.0.1/spring-ai-alibaba-agent-framework/src/main/java/com/alibaba/cloud/ai/graph/agent/flow/agent/ParallelAgent.java#L275-L297)，发现冲突直接抛出异常。

### 可以并行处理的问题，换个问法还可以并行吗？

看一个任务要不要用另一个任务的结果。两个 Agent 都能各自查到资料，也可能得等其中一个先做完判断。

假如用户问的是“这副耳机如果只能退货，原来开的发票怎么办？如果能换货，发票还用重开吗？”

要是只介绍两种情况各自的规定，两个 Agent 可以分头查。要是用户想知道**我这笔订单接下来该怎么办**，发票 Agent 就得先知道最终走的是退货还是换货。

这个时候可以用 `SequentialAgent` 按顺序执行，让售后 Agent 先把处理方案写入状态，发票 Agent 再通过任务指令引用这份方案。方案还没确定，客服就应该把两种情况分开说明。

如果固定的是“必须先确定处理方案”，后面走哪条路取决于方案的内容，也可以直接用图的条件边。更多组合方式可以看[官方的多 Agent 文档](https://java2ai.com/docs/frameworks/agent-framework/advanced/multi-agent/)和[《多 Agent 应该选择哪种编排模式》](../agent/multi-agent.md#多-agent-应该选择哪种编排模式)。

## 怎么让 Agent 停下来等用户确认？

可以在工具执行前用 [HumanInTheLoopHook](https://java2ai.com/docs/frameworks/agent-framework/advanced/human-in-the-loop/) 检查哪些操作需要确认，再用检查点保存暂停时的进度。

用户看完客服的答复，接着说：“那就帮我提交换货申请吧，顺便查一下发票现在是什么状态。”

这次用一个 `ReactAgent` 处理。模型在同一条回复里要求查发票、提交换货申请，只有提交申请需要审批。

### 只拦了提交申请，为什么连发票都没查？

这个 Hook 检查的是同一轮模型回复里的整批请求。工具节点还没轮到执行，查发票自然也没开始。

配置好检查点保存器和这个 Hook，让模拟模型一次提出这两个工具请求，分别统计两个 Java 方法的调用次数。

| 观察时间                           | 查发票 | 提交换货申请 |
| ---------------------------------- | ------ | ------------ |
| 应用收到待确认的申请               | 0 次   | 0 次         |
| 用户同意，Agent 恢复并完成本轮调用 | 1 次   | 1 次         |

前面提到，模型节点拿到包含工具调用请求的 `AssistantMessage` 后，图才会安排工具节点执行。这个 Hook 就在两者之间检查审批要求。**同一批工具调用里，只要有一项需要人工确认，整个批次就会暂停。**

这里的“一批”指同一个 Agent 在同一轮模型回复里收到的工具请求。如果像前面那样，把换货和发票问题分别交给两个子 Agent，两个 Agent 各有自己的执行过程，不能根据这张表推断其中一个暂停了，另一个也一定没开始执行。

同样是模型一次提出两个请求，换个框架，执行结果也可能不同。[OpenAI Agents SDK 的例子](./openai-agents-sdk.md#同一轮还有一个工具不用审批-它执行了吗)里，提交申请还在等审批，查单函数却已经执行完了。

想让用户在点确认前就看到发票状态，光把查发票排在这批请求的第一位，够吗？

![确认换货前，同一批里的查发票和提交换货都没执行，提前单独查询则已经拿到了发票状态](https://oss.javaguide.cn/github/javaguide/ai/framework/approval-tool-batch.webp)

左边只调整了同一批请求的顺序，审批时工具节点还没开始执行。右边把查询单独放到前一步，等用户确认换货时，发票状态已经查回来了。

### 用户明天才点同意，怎么继续执行？

每次运行时，可以在 `RunnableConfig` 里传入稳定的 `threadId`。图通过 [Saver 保存检查点](https://java2ai.com/docs/frameworks/graph-core/core/persistence/)，记录当时的状态和执行进度。要让应用重启后还能继续，得用持久化的保存器。`MemorySaver` 里的记录会随进程退出而丢失。

应用通过 `invokeAndGetOutput` 拿到 `InterruptionMetadata`，就知道这次运行停下来等人确认了。除了会话的 `threadId`，还得保存这次中断的 ID 和每个待审调用的 ID。假设用户同时给两笔订单提交换货申请，光凭工具名可分不清同意的是哪一笔。

用户作出决定后，应用核对他的身份、订单和申请内容，给每个待审调用提供对应的决定。沿用原来的 `threadId`，通过 `addHumanFeedback` 带上这些决定，再用空输入恢复执行。批准的调用可以继续执行，被拒绝的调用会跳过，拒绝原因可以作为结果交还给模型。

**如果直接在图的某个节点前设置中断，也要提交工具审批结果吗？**

不用。比如我们让图在生成换货单之前暂停，等用户补充收件地址。用 Graph Core 的 `updateState` 写入新地址以后，可以在它返回的配置上调用 `withResume()`，让图从中断处继续。只沿用同一个 `threadId`、直接传入新消息，则是从入口开始新一轮执行。

同样用 `threadId` 找到了检查点，接下来给框架传什么，取决于上次停在了哪里。

| 上次停在了哪里？                     | 这次要做什么？                                               |
| ------------------------------------ | ------------------------------------------------------------ |
| `HumanInTheLoopHook` 拦下了工具请求  | 通过 `addHumanFeedback` 提交对应的审批决定，用空输入恢复     |
| 图在生成换货单前暂停，等用户补充地址 | 用 `updateState` 写入地址，在返回的配置上调用 `withResume()` |
| 上次问答已经结束，用户又问了一个问题 | 传入新消息，从入口开始新一轮执行                             |

这三种写法不能随意互换。工具还在等审批时，单独调用 `withResume()` 拿到的仍是原来的待审批次，直接发起新一轮对话也会被拒绝。

**用户点了同意，换货申请就一定创建成功了吗？** 还得看换货服务有没有返回申请编号。万一申请已经创建成功，程序还没保存结果就退出了，恢复时有可能再次调用换货接口。可以在第一次提交前确定业务申请编号，让换货服务按这个编号识别重复提交。

Java 和 Python 里都能用图保存进度、等待人工输入。具体到恢复时给框架传什么，可以对照 [Spring AI Alibaba Graph 和 LangGraph 的 API](../agent/workflow-graph-loop.md#框架概念对照)以及 [LangGraph 的中断恢复过程](./langgraph.md#同一个-thread-id-怎么知道从哪儿接着执行)。

## 总结

在 Spring AI 项目里引入 Spring AI Alibaba，原来的 `ChatModel` 和工具都能复用。变化在于**模型提出工具请求后，谁来安排下一步**。`ChatClient` 可以让 `ToolCallingAdvisor` 接着执行工具，`ReactAgent` 把这一步交给图来控制，因而能在进入工具节点前暂停，等用户确认。

多个 Agent 协作时，我会先看任务由谁分配，再看结果写到了哪里。前面的发票问题，路由选对了人，发票 Agent 也回答了，可要是汇总节点取不到它的答复，用户最后看到的仍然只有换货说明。
