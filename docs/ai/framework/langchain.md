---
title: LangChain 核心概念与工作原理
description: 介绍 LangChain 如何用 Runnable 组合提示词、模型和输出解析器，讲清 Chain 与 Agent 的区别、工具调用循环和中间件的工作原理，以及会话记忆、检索和结构化输出的作用。
category: AI 应用开发
tag:
  - LangChain
  - Python
  - AI Agent
head:
  - - meta
    - name: keywords
      content: LangChain,LangGraph,create_agent,Runnable,LCEL,ToolMessage,ToolRuntime,Agent Loop,Middleware,Pydantic,结构化输出,RAG
---

看 Python 版 LangChain 的代码时，你可能见过这样的写法。

```python
chain = prompt | model | parser
```

用过 Linux 管道的同学应该对 `|` 很熟悉。前一个命令的输出，可以通过管道交给后一个命令处理。上面这行代码里的 `|` 也有类似的作用。

不过，用 LangChain 开发 Agent 时，我们通常会把模型和工具交给 `create_agent`。至于先用哪个工具、用完以后还要不要接着查，写代码的时候可能根本定不下来。

**LangChain 这个名字里的 Chain（链）指的是什么？它和 Agent 有什么区别呢？**

## 什么是 LangChain？

**[LangChain](https://docs.langchain.com/oss/python/langchain/overview) 是一个开源的大模型应用开发框架。** 它为不同厂商的模型提供了统一的调用接口，还封装了提示词模板、消息、工具、检索器等常用组件。

把几个组件连起来，前一个组件的输出作为后一个组件的输入，就组成了一条简单的 Chain。开头那行代码把提示词模板、聊天模型和输出解析器依次连了起来。

**执行完这行代码，模型已经收到请求了吗？** 还没有。我们只是把这条链组装好了。

### Chain 是怎么把几个组件串起来的？

`|` 先把几个组件按顺序连起来，调用 `invoke` 时，前一个组件的输出才会传给后一个组件。下面以 Python 版 LangChain 1.7.0 为例，配套使用 `langchain-core` 1.9.5 和 LangGraph 1.3.5。

假设商城的订单服务已经查出了用户的订单信息，保存在 `order_info` 里。要让大模型把查询结果整理成一段用户能看懂的话，可以把订单信息交给刚才那条链。

```python
data = {"orders": order_info}
reply = chain.invoke(data)
```

假设开头那条链里的 `prompt` 是带有 `{orders}` 占位符的聊天提示词模板，`model` 是聊天模型，`parser` 用的是 `StrOutputParser`。调用一次 `chain.invoke(data)`，这三个组件会依次执行。

- `prompt` 把订单信息填进模板，生成可以交给聊天模型的输入。
- `model` 根据这些消息生成一条回复，里面除了正文，还可能有 Token 用量等信息。
- `parser` 从回复中提取文本，最后拿到的 `reply` 就是字符串了。

为什么这几个类型不同的对象可以用 `|` 连起来？它们都实现了 [Runnable](https://reference.langchain.com/python/langchain-core/runnables/base/Runnable) 接口。`|` 把它们组合成一个 `RunnableSequence`。组合后的对象本身也是一个 Runnable，还能接着往下组合。这种写法叫做 **LangChain Expression Language（LCEL）**。

Runnable 提供了 `invoke`、`batch`、`stream` 等方法，分别用于单次调用、批量处理和流式返回。要分别给十位用户生成订单说明，可以把十份输入交给 `chain.batch`。这样每份输入都会单独走一遍这条链。要比较同一位用户的两笔订单，就得把两笔订单放进同一份输入里，模型才能同时看到它们。

### 不同厂商的模型怎么用同一套接口调用？

单独调用 `model.invoke(messages)` 时，LangChain 对应的模型适配器会把这些[消息](https://docs.langchain.com/oss/python/langchain/messages)转换成厂商 API 接受的格式，再把返回结果整理成 `AIMessage`。这样，换了模型，应用仍然可以从 `AIMessage.tool_calls` 里取出工具调用请求。

比如，应用要求模型“只能根据查到的订单信息回答”，用户问“这两笔订单哪一单还没发货”。把两句话拼成一个字符串，模型得自己分辨哪句是应用的要求。用聊天模型时，可以把前一句放在 `SystemMessage` 里，后一句放在 `HumanMessage` 里。

统一了调用方式，模型的能力还是有差别的。比如有的模型能在同一条回复里提出多个工具调用请求，有的模型一次只能提出一个。

### Chain 和 Agent 有什么区别？

前面那条 Chain 和用 `create_agent` 创建的 [Agent](../agent/agent-basis.md) 都能调用模型，区别在于**谁来决定下一步做什么**。

![顺序链按预先定义的步骤处理输入，Agent 中的模型可以直接回答，也可以请求执行工具，拿到结果后再做判断](https://oss.javaguide.cn/github/javaguide/ai/framework/chain-and-agent.webp)

左边画的是一条顺序链。即使给它加上条件分支，程序也可以事先规定好在什么条件下走哪条路。右边的 Agent 每次拿到工具结果后，模型都可以据此决定接着调工具还是直接回答。

前面那条 `prompt | model | parser` 有个前提，**订单已经查好了**。通用客服却得先弄清楚用户问的是什么。“通常几天发货”查规定就行，“我的耳机怎么还没发货”可能得查订单。查完发现已经发货了，接下来还可以查物流。

用 `create_agent` 创建 Agent，LangChain 就能把“调用模型 → 执行工具 → 把结果交还给模型”这个循环组织起来。

## LangChain 是怎么调用工具的？

拿查询订单的函数来说，得先让模型知道怎么调用它，再由程序接收调用请求、执行查询。

### 大模型怎么知道有哪些工具可以用？

我们把查询订单的 Python 函数声明成一个 [Tool（工具）](https://docs.langchain.com/oss/python/langchain/tools)。假设 `Context` 里有当前登录用户的 ID，`orders` 是商城的订单服务。

```python
from langchain.tools import ToolRuntime, tool

@tool
def get_order(
    order_id: str,
    runtime: ToolRuntime[Context],
) -> dict:
    """查询指定订单的发货状态。"""
    user_id = runtime.context.user_id
    return orders.get(user_id, order_id)
```

LangChain 可以根据函数名、文档字符串和参数的类型标注生成工具描述。模型看到的工具名是 `get_order`，用途是查询指定订单的发货状态，需要提供一个字符串类型的 `order_id`。

**函数明明有两个参数，为什么模型只需要传一个？**

`runtime` 由框架在执行工具时注入。应用把从登录态拿到的用户 ID 放进本次调用的 [Context](https://docs.langchain.com/oss/python/langchain/runtime)，工具通过 `runtime.context` 读取。这样即使用户在对话里说“我是用户 10086”，也改变不了传给订单服务的用户 ID。订单服务还要检查这笔订单是否属于当前用户。

Java 项目里用 [Spring AI](./spring-ai.md) 的 `@Tool` 和 `ToolContext` 也可以把这两类参数分开。订单号可以从用户的问题里提取，谁有权查询这笔订单得由服务端确认。

### 模型返回了工具名，函数就执行了吗？

**模型给出工具名和参数，只说明它请求调用函数。** 函数有没有执行，还得看谁接到了这条消息。比如，有位用户想一起查两笔订单。

> 订单 A 和 B，哪一单还没发货？

如果只用 [`bind_tools`](https://docs.langchain.com/oss/python/langchain/models#tool-calling) 给聊天模型绑定工具，再调用 `invoke`，即使模型要求查 A 和 B，拿到的也只是一条包含两次调用请求的 `AIMessage`。本地的 `get_order` 还得由程序来执行。查完后，程序还要把结果和对应的请求一起发给模型。

只接一个工具，自己写这几步也不麻烦。再加上查物流、查库存、查售后进度等工具，解析请求、执行函数、回传结果的代码就要反复用到了。可以把这些工作交给 `create_agent` 创建的 Agent。

下面的 `model` 是支持工具调用的原始聊天模型，`user_id` 是服务端取得的当前用户 ID。

```python
from langchain.agents import create_agent
from langchain.messages import HumanMessage

question = "订单 A 和 B，哪一单还没发货？"
agent = create_agent(
    model,
    tools=[get_order],
    context_schema=Context,
)
result = agent.invoke(
    {"messages": [HumanMessage(question)]},
    context=Context(user_id=user_id),
)
```

注意，`model.invoke` 和 `agent.invoke` 虽然都叫 `invoke`，返回的内容却不一样。直接调用聊天模型通常拿到一条 `AIMessage`。上面的 Agent 执行完，拿到的是包含 `messages` 的状态。翻一下 `result["messages"]`，就能看到这次问答经历了哪些步骤。

### 同一个工具调用两次，结果怎么对应？

按每次工具调用的 ID 对应。假设模型在同一条回复里要求调用两次 `get_order`，第一条请求查 A，第二条查 B。程序并行执行这两次查询，B 先查完了，返回“待发货”。过了一会儿，A 也查完了，返回“已发货”。

假如查询接口只返回一个 `status` 字段，没有订单号，程序就得把每次查询的 ID 随结果一起交回模型。

先看第一条 `AIMessage` 里的 `tool_calls`，只保留和查询有关的字段。

```json
[
  {
    "name": "get_order",
    "args": { "order_id": "A" },
    "id": "call_7"
  },
  {
    "name": "get_order",
    "args": { "order_id": "B" },
    "id": "call_8"
  }
]
```

两次请求的工具名一样，不过每次调用都有各自的 ID。框架执行工具后，会把结果包装成 [ToolMessage](https://docs.langchain.com/oss/python/langchain/messages#tool-message)，其中的 `tool_call_id` 对应刚才那次工具调用的 `id`。

我们用一个模拟的聊天模型发出上面两个请求，特意让 B 先查完。下面是这次运行的消息记录，省略了和查单无关的字段。

| 消息类型     | 消息内容                      |
| ------------ | ----------------------------- |
| HumanMessage | 订单 A 和 B，哪一单还没发货？ |
| AIMessage    | `call_7` 查 A，`call_8` 查 B  |
| ToolMessage  | `call_7` 返回已发货           |
| ToolMessage  | `call_8` 返回待发货           |
| AIMessage    | B 还没发货。                  |

你看，B 先查完，这次消息列表里排在前面的却是 A 的结果。**把请求和结果对应起来，靠的是工具调用 ID，和哪个接口先返回没有关系。** 就算这两次查的都是 A，也得分别对应到各自的调用请求。

![订单 B 先查完，结果携带 call_8，订单 A 后查完，结果携带 call_7，分别与原请求的 ID 匹配](./images/langchain/tool-call-matching.svg)

再看第二次调用模型时要带上哪些消息。只把“已发货”和“待发货”发过去显然不够，光给它两条带 ID 的工具结果也不够。还得有前面那条 `AIMessage`，模型才能看到 `call_8` 当时传的订单号是 B。

假如客服最后答的是“A 还没发货”，我会先检查那条内容为“待发货”的 `ToolMessage`。它的 `tool_call_id` 是 `call_8` 吗？如果程序把两次调用的 ID 填反了，模型即使完全按照收到的消息回答，也会把订单弄反。

所以，自己管理对话历史时，如果只保留最近几条消息，刚好把发起工具调用的那条消息删了，剩下的工具结果就找不到对应的请求了。有些模型接口会直接拒绝这样的请求。裁剪历史时要把[工具请求和对应结果一起考虑](https://docs.langchain.com/oss/python/langchain/short-term-memory#delete-messages)。

### 工具返回的字典会自动写入 Agent 的状态吗？

默认不会。`get_order` 返回的字典里虽然有 `status`，查完订单以后却不能直接读 `result["status"]`。

查 A、查 B 各得到一条 `ToolMessage`，两个订单的状态分别在这两条消息的 `content` 里。Agent 的状态里更新了 `messages`，不会因为[工具返回的字典](https://docs.langchain.com/oss/python/langchain/tools#return-an-object)里有个 `status`，就多出一个同名字段。

如果用户选中了订单 B，后面的节点都要用到这个订单号，可以在 Agent 的状态里定义一个 `selected_order_id` 字段，让工具返回 [`Command(update=...)`](https://docs.langchain.com/oss/python/langchain/tools#return-a-command) 来更新它。更新当前图时，还要在 `messages` 里带上与这次调用对应的 `ToolMessage`。

同样是 `return {"selected_order_id": "B"}`，如果这行代码写在 [LangGraph 的普通节点](./langgraph.md#node-要把整个-state-返回吗)里，节点就直接提交了对这个状态字段的更新。

还有些信息，程序要用，模型却用不上。比如查询商城规定时，模型要读条款，页面要根据文档编号和页码打开原文。可以把条款放在 `ToolMessage.content` 里，把文档编号、页码放在 [`artifact`](https://docs.langchain.com/oss/python/langchain/messages#artifact) 里。应用能从工具消息里读到这两部分，`artifact` 不会随消息正文一起发给模型。具体写法可以看 [LlamaIndex 里怎样把引用交给页面](./llamaindex.md#用-langchain-调用查询引擎-引用怎么交给页面)。

### 一次提问到底会调用几次模型？

查 A 和 B 的时候，模型在第一轮就提出了两个查询请求。两个工具结果都返回后，第二次调用模型给出回答。整个过程中，**用户提问 1 次，模型调用 2 次，工具执行 2 次**。

现在给 `get_order` 多加一个返回字段，已经发货的订单会一并返回运单号。用户问：“帮我查一下订单 A 的快递到哪了。”

假设查物流的工具只接受运单号。查订单、查物流，还是执行了两次工具。你数一下，下面两种情况各调用了几次模型？

![查两笔订单时模型一轮就能提出两个请求，查物流时要先拿到运单号，模型调用从两次变成三次](https://oss.javaguide.cn/github/javaguide/ai/framework/tool-dependency-rounds.webp)

上面查 A 和 B，模型第一次就能给出两组参数。再看下面那张黄色的运单号标签。查完订单，模型第二次才拿到运单号，能接着请求查物流。等物流信息返回，**第三次调用模型**才得到给用户的回答。

如果每次查物流都得先查订单，完全可以给模型提供一个按订单号查物流的工具，把两次接口调用放在工具内部完成。业务接口的调用次数没变，模型就可以少调用一次。

## 中间件是怎么工作的？

只在调用模型的前后计时，会漏掉查订单的时间。只在 `agent.invoke` 前后计时，又分不清是查订单慢，还是模型回复慢。

LangChain 提供了 [Middleware（中间件）](https://docs.langchain.com/oss/python/langchain/middleware/custom)，可以在 Agent 运行、调用模型、执行工具这些环节插入自己的处理逻辑。

回到并行查 A、B 两笔订单的例子。假设没有重试和中断，给下面几个方法加上计数器，就能看到它们各执行了几次。

| 中间件方法                    | 这次查单时做了什么？                |
| ----------------------------- | ----------------------------------- |
| `before_agent`、`after_agent` | 各执行 1 次，记录问答的起止时间     |
| `before_model`、`after_model` | 各执行 2 次，检查每轮的输入和回复   |
| `wrap_model_call`             | 执行 2 次，分别给两轮模型调用计时   |
| `wrap_tool_call`              | 执行 2 次，分别记录 A、B 的查询耗时 |

同样是执行 2 次，`wrap_model_call` 和 `wrap_tool_call` 的计时结果能直接加起来吗？模型先提出查单请求，等两笔订单都查完了再回答。两次模型调用一前一后，中间两次查单的时间却可能重叠。

![before_agent 和 after_agent 包围整次运行，两次模型调用各经过一组模型中间件，中间并行查 A 和 B 时每个工具调用各经过一次 wrap_tool_call](./images/langchain/middleware-scope.svg)

`before_model` 和 `wrap_model_call` 都能在调用模型前做点事情，有什么区别呢？

`before_model` 可以在进入模型节点前更新状态，比如把过长的历史消息整理成摘要。`wrap_model_call` 拿到这轮的请求和一个 `handler`，可以决定怎么执行这次调用。查到可以复用的缓存，直接返回，不用调 `handler`。遇到临时错误需要重试，就可能调多次。

所以，看到 `wrap_model_call` 执行了两次，还不能断定模型厂商收到了两次请求。再比如，我们只想让模型这一次看到查到的商城规定，可以在包装方法里修改本轮请求，不必把整份规定都写进聊天记录。

## 模型记得上次查过的订单吗？

用户听完“B 还没发货”，接着问：“那这一单还能改收货地址吗？”

要回答这个问题，得先弄清楚“这一单”指哪一单，商城在什么情况下允许改地址，以及这笔订单现在到了哪个环节。

### 短期记忆和长期记忆有什么区别？

短期记忆让 Agent 在同一个会话里接着聊。希望用户换个会话也能用上原来的偏好，就得把这些信息单独保存，需要时再读回来。这是长期记忆的一种用法。

`create_agent` 创建的 Agent 用 **State（状态）** 保存运行过程中产生的数据。前面我们翻看的 `messages` 就是状态里的一个字段。第一次调用模型得到的工具请求和随后查到的发货状态，都可以在同一次 Agent 运行中交给模型继续使用。

用户再发来一条消息，程序又会调用一次 `agent.invoke`。前面的代码没有配置记忆。如果这次只传“那这一单还能改收货地址吗”，Agent 就拿不到刚才那段对话了。应用可以自己把历史消息一起传进来，也可以给 Agent 配置[检查点保存器 `checkpointer`](./langgraph.md#检查点里保存了什么)，用同一个 `thread_id` 继续对话。框架就能从保存的状态里找回前面的消息。这是 LangChain 实现[短期记忆](https://docs.langchain.com/oss/python/langchain/short-term-memory)的一种方式。

如果用户新开了一个会话，仍希望客服记得“请用中文回复”，可以用 [Store](https://docs.langchain.com/oss/python/langchain/long-term-memory#memory-storage) 按用户保存这个偏好，再由程序在需要的时候读出来。两个会话可以共用语言偏好，各自讨论的订单却互不干扰。这就是[长期记忆](../agent/agent-memory.md)的一种用法。

### 有了会话记忆，为什么还要检索？

靠刚才的对话，我们能推断“这一单”指 B。至于“待发货的订单能不能改地址”，对话里可没说过。

假设商城有这么一条规定，仓库开始拣货以后，即使页面还显示“待发货”，用户也不能自行修改地址。

用 [RAG（检索增强生成）](../rag/rag-basis.md) 回答这类问题，可以先把“那这一单还能改收货地址吗”补充成“待发货的订单在什么情况下可以修改收货地址”，交给检索器。LangChain 的 [Retriever](https://docs.langchain.com/oss/python/langchain/retrieval) 接收查询，返回一组相关文档。文档正文可以给模型作为回答依据，文档的来源、生效日期等元数据还可以用来核对引用的是哪一版规定。

检索也可以安排在不同的地方。专门回答商城规定的助手，每次都先检索再回答就行。通用客服可以把检索封装成工具，问发货状态时只查订单，问改地址的条件时再查规定。后一种做法有可能漏查，业务上要求必须核对的条款，建议由程序安排检索。

现在订单号和规定都有了，**还缺 B 的拣货状态**。即使刚查过，等用户点“修改地址”时，仓库也可能已经开始拣货。最终能不能改，要由订单服务在处理这次修改时判断。

## 结构化输出能保证模型答对吗？

不能。程序可以检查订单状态是不是约定的几个值之一，却还得查原始订单，才能判断状态有没有填错。

假如客服页面要给每一笔订单显示一个状态标签，我们可以用 Python 的 Pydantic 来描述期望拿到的数据。为了方便说明，这里只考虑两种发货状态。

```python
from typing import Literal
from pydantic import BaseModel

class OrderStatus(BaseModel):
    order_id: str
    status: Literal["待发货", "已发货"]

class OrderReport(BaseModel):
    orders: list[OrderStatus]
```

直接用聊天模型时，可以先用 `model.with_structured_output(OrderReport)` 包装模型，再调用返回对象的 `invoke` 方法。成功解析后，拿到的就是一个 `OrderReport` 对象。

使用 Agent 时，可以给 `create_agent` 传入 `response_format=OrderReport`。成功获得结构化结果后，从 `result["structured_response"]` 里取出这个对象。这里直接传入了 Pydantic 类型，LangChain 会根据模型能力选择[结构化输出策略](https://docs.langchain.com/oss/python/langchain/structured-output)。

- **ProviderStrategy** 使用模型厂商原生的结构化输出能力，按给定的 Schema 返回数据。
- **ToolStrategy** 借用工具调用机制，把要返回的字段描述成工具参数。模型填好这些参数，框架再解析、校验，得到结构化结果。

这也解释了为什么有时在调用记录里能看到一个名叫 `OrderReport` 的工具请求，自己却从来没写过这个函数。这里用工具调用收集最终答案，并没有再查一次订单。

如果同时给这个 Agent 配置了查单工具，还得留意[换模型时容易忽略的一个问题](./ai-framework-selection.md#有了统一的模型接口-换模型就方便了吗)。工具调用和结构化输出分别测试都能通过，放到一起却可能失败。采用原生结构化输出时，得确认[模型和接口支持在同一个请求里同时使用工具和结构化输出](https://docs.langchain.com/oss/python/langchain/structured-output#provider-strategy)。

我们把 A 和 B 的发货状态对调一下。

```json
{
  "orders": [
    { "order_id": "A", "status": "待发货" },
    { "order_id": "B", "status": "已发货" }
  ]
}
```

这份结果能通过上面的 Pydantic 校验吗？**能。** 甚至把 A 写两遍，漏掉 B，也符合我们定义的类型。订单号是否重复，可以再加校验规则。至于 A 到底发没发货，得拿订单服务的结果来核对。

![订单 A 和 B 的发货状态填反了，两个值仍在允许范围内，能通过 Pydantic 校验](https://oss.javaguide.cn/github/javaguide/ai/framework/order-report-validation.webp)

既然已经有准确的订单数据，页面上的状态标签直接用查询结果就好了。需要从“东西发出来了，地址还能改吗”这样的留言里提取用户诉求，才更适合交给模型做[结构化输出](../llm-basis/structured-output-function-calling.md)。

## 有了 LangChain，什么时候还需要 LangGraph？

实际上，用 [`create_agent`](https://reference.langchain.com/python/langchain/agents/factory/create_agent) 创建 Agent 的时候，就已经用上了 LangGraph。它返回的是一张编译好的图。模型节点给出工具请求，工具节点执行查询，查询结果写入状态，再回到模型节点。模型直接给出最终回答，这次循环就可以结束了。

如果只想多加一个查物流的工具，或者给工具调用加上计时，注册工具、配置中间件就够了。

改地址之前，商城要求并行核对拣货状态和新地址的配送范围，两项都通过再请用户确认。地址超出范围，只需让用户重新填写地址。要把这些依赖关系写清楚，可以用 [LangGraph 的节点和边](./langgraph.md#state、node-和-edge-分别是什么)安排检查顺序，也可以把已有的客服 Agent 放进其中一个节点。

如果商城原本就有这套修改流程，让客服引导用户进入修改页面即可。更多框架之间的比较，可以看[《AI 应用框架核心概念与选型》](./ai-framework-selection.md)。

## 总结

开头那条 `prompt | model | parser` 把下一步写在了代码里，模型回复以后就由 `parser` 提取文本。换成 Agent，模型拿到订单信息后，既可以直接回答，也可以拿着运单号接着查物流。

**同样叫 `invoke`，调用的对象不同，拿到的结果也不同。** 前面的 `model.invoke` 返回一条模型消息，`chain.invoke` 返回一个字符串，`agent.invoke` 返回这次运行的状态。想知道查了哪几笔订单，可以在 `messages` 里按 `tool_call_id` 把每次请求和结果对应起来。
