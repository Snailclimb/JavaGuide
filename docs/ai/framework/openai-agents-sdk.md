---
title: OpenAI Agents SDK 核心概念与运行机制
description: 介绍 OpenAI Agents SDK 如何通过 Agent 和 Runner 组织模型与工具调用，比较 Handoff 和 Agent as Tool 的区别，讲清会话记忆、人工审批、输入输出检查和链路追踪的工作原理。
category: AI 应用开发
tag:
  - OpenAI Agents SDK
  - AI Agent
  - Python
head:
  - - meta
    - name: keywords
      content: OpenAI Agents SDK,Agent,Runner,Agent Loop,Function Tool,Handoff,Agent as Tool,Session,RunState,Guardrails,Tracing
---

使用 OpenAI 的 Python SDK 调用 Responses API 时，我们就可以通过 [Function Calling](../llm-basis/structured-output-function-calling.md#function-calling-到底调用了什么) 把函数的名称、用途和参数告诉大模型。

**既然模型已经能选择工具了，为什么还需要 OpenAI Agents SDK 呢？**

模型返回函数调用请求以后，程序还得根据函数名找到对应的 Python 函数，校验参数、执行函数，把执行结果和刚才的请求对应起来，再交给模型。模型要是还需要调用其他工具，这几步就得再走一遍。

像这样，让模型根据已有信息决定下一步做什么，程序执行后把结果交还给模型，就构成了一个 [Agent Loop](../agent/agent-basis.md#什么是-agent-loop)。用过 [Spring AI Alibaba](./spring-ai-alibaba.md) 的 Java 开发者应该对这种执行方式比较熟悉。

## 什么是 OpenAI Agents SDK？

**[OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) 是 OpenAI 开源的 Agent 开发框架。** 它封装了 Agent Loop。我们给 Agent 配置好模型、指令和工具，就可以把这个循环交给 SDK 执行。

一次任务可能涉及多个 Agent，中途还可能需要等用户确认。Agents SDK 支持把任务移交给其他 Agent（Handoff），也可以在执行工具前暂停，等用户确认后再继续。至于每一步由哪个 Agent 负责、调用了哪些工具、各花了多长时间，都可以通过链路追踪（Tracing）来查看。

本文以 [Python 版 OpenAI Agents SDK 0.28.0](https://github.com/openai/openai-agents-python/releases/tag/v0.28.0) 为例。

## Agent 和 Runner 有什么区别？

**`Agent` 定义一个智能体能做什么，`Runner` 负责把它运行起来。** 创建 `Agent` 时可以指定模型、指令、工具和移交对象。等到 `Runner` 调用模型、拿到回复，才知道接下来要执行工具、移交任务，还是直接返回答案。

![Agent 定义模型、指令、工具和移交对象，Runner 根据模型输出执行工具、切换 Agent 或返回答案](https://oss.javaguide.cn/github/javaguide/ai/framework/agent-runner-roles.webp)

拿商城客服来说，总客服负责接待用户，遇到配件补寄的问题就转给补寄专员。专员可以用 `lookup_order` 查询订单和随箱配件。我们把总客服和补寄专员分别定义成两个 Agent。

```python
parts = Agent(
    name="parts",
    instructions="处理配件补寄，先核对订单和缺少的配件。",
    tools=[lookup_order],
)

desk = Agent(
    name="desk",
    instructions="接待用户，配件补寄交给补寄专员。",
    handoffs=[parts],
)
```

到这里还没调用模型。我们只给两个 [Agent](https://openai.github.io/openai-agents-python/agents/) 配好了各自的指令、工具或移交对象。这里省略了 `model` 参数，两个 Agent 可以共用 SDK 配置的默认模型。

用户发来消息后，应用调用 `Runner`，同时把从登录态取得的用户 ID 放进上下文 `app_ctx`，后面查订单时会用到。

```python
question = "订单 A 少了一对耳塞套，能帮我补寄吗？"
result = await Runner.run(
    desk, question, context=app_ctx
)
```

`Runner.run` 的第一个参数 `desk` 指定了这次 Agent Loop 从总客服开始。至于最终回答用户的是谁，现在还不知道。

### Runner 怎么决定下一步做什么？

在这个例子里，`Runner` 根据模型的输出，决定是把任务转给另一位 Agent、执行工具后让当前 Agent 继续，还是把回复交给用户。

我们用模拟模型固定每次返回的内容，让总客服先转交，补寄专员查一次订单，最后询问耳塞套的尺寸。记录下每一次模型调用，执行过程如下。

| 调用模型          | 模型返回了什么？ | Runner 接下来做什么？            |
| ----------------- | ---------------- | -------------------------------- |
| 第 1 次，总客服   | 转给 `parts`     | 把当前 Agent 换成补寄专员        |
| 第 2 次，补寄专员 | 查询订单 A       | 执行查单工具，把结果交给补寄专员 |
| 第 3 次，补寄专员 | 少的是哪种尺寸？ | 把这句话作为本次运行的结果返回   |

第 1 次和第 2 次都要求程序执行一个动作，执行完以后却有个区别。转交完成，下一轮换了一个 Agent。查询订单完成，下一轮还是补寄专员，只不过它多拿到了一份订单信息。

再看第 3 次。用户的补寄申请还没提交，为什么 `Runner` 就结束了？

因为这次模型给出了一条可以直接发给用户的回复，没有要求调用其他工具，也没有继续转交。**一次运行有了最终输出，不代表用户交代的事情已经办完了。** 现在得等用户告诉我们少的是哪种尺寸。

### 工具的返回值一定要再交给模型吗？

上面的查单工具返回了耳机型号和配件清单，里面有大、中、小三种耳塞套。用户只说少了一对，到底少了哪一种还得追问。对于本地函数工具，默认的 `tool_use_behavior` 就是 `"run_llm_again"`，把工具结果交回模型，让模型决定下一步做什么。

同样的做法也适用于知识库问答。比如把[用 LlamaIndex 查询售后手册](./llamaindex.md)的代码封装成函数工具，模型就可以结合订单信息和查到的条款，回答用户能不能申请补寄。

如果有个工具专门生成补寄申请的进度卡片，结果可以直接交给页面显示，就可以考虑用 [`stop_on_first_tool`](https://openai.github.io/openai-agents-python/agents/) 让 Agent 直接采用第一个函数工具的结果，省掉一次模型调用。

**这里的“第一个”，指的是最先执行完的工具吗？**

我们让模拟模型在同一条回复里先要求查订单，再要求查库存，两个函数工具都不需要审批。让查库存的函数先返回，最后拿到的却是订单信息。把模型提出请求的顺序调过来，让查订单的函数先返回，这次拿到的又是库存信息。

两次实验里，两个函数都执行了。看一下 [SDK 选择最终结果的代码](https://github.com/openai/openai-agents-python/blob/v0.28.0/src/agents/run_internal/turn_resolution.py)，它取的是按请求顺序排好的 `tool_results[0].output`。所以，**`stop_on_first_tool` 管的是用哪份结果结束运行，不能靠它限制工具的执行次数。**

还有一种常见需求，程序希望拿到一个对象，里面有订单号、配件名称和待补充的信息。可以给 Agent 指定 `output_type`，比如一个 Pydantic 模型。正常由模型生成结构化答案时，调用方可以从 `result.final_output` 拿到解析后的对象。直接返回工具结果时，模型没有再生成一次答案，工具返回什么类型就得另外核对了。

### max_turns 限制的是用户能问几次吗？

在 [Runner 的执行循环](https://github.com/openai/openai-agents-python/blob/v0.28.0/src/agents/run.py#L302-L330)里，**一次 Turn 包含当前 Agent 的一次模型调用，以及对这次调用结果的处理。** 模型一次要求查询两笔订单，可以在同一个 Turn 里执行两个工具。

上面用户只问了一句，`Runner` 就走了 3 个 Turn。假如把 `max_turns` 设成 2，程序在哪里停下来？

用同样的模拟模型再跑一次，捕获到 `MaxTurnsExceeded` 异常的时候，查单工具已经执行了 1 次。要让专员看到结果再问尺寸，还得进行第 3 次模型调用，这才超过了限制。

假如第 2 步调用的是提交申请的工具，超出轮次上限也不会把已经提交的申请撤回来。看到异常以后，不能直接认定前面什么都没执行。

## 工具函数的参数从哪里来？

订单号 A 可以让模型从用户的问题里提取。至于谁在查，订单服务要用应用从登录态取得的用户 ID。SDK 可以把这份信息直接交给工具函数。

假设应用已经从登录态拿到了用户 ID，保存在 `Context` 对象里，`orders` 是已有的订单服务。

```python
@function_tool
def lookup_order(
    ctx: RunContextWrapper[Context],
    order_id: str,
) -> str:
    """查询订单及随箱配件。"""
    user_id = ctx.context.user_id
    return orders.lookup(user_id, order_id)
```

[`@function_tool`](https://openai.github.io/openai-agents-python/tools/) 可以根据函数名、文档字符串、参数名和类型标注等信息生成工具描述。模型知道要调用 `lookup_order`，需要提供一个字符串类型的 `order_id`。

前面调用 `Runner.run` 时传入了 `context=app_ctx`。SDK 执行工具时把这个对象包装起来交给函数，函数用 `ctx.context.user_id` 就能拿到当前用户的 ID。

同一个函数的两个参数，`order_id` 由模型给出，`ctx` 由 SDK 传入。这里要分清两种常被叫作“上下文”的东西。

![模型根据指令和消息生成工具参数，SDK 通过运行时上下文向函数提供应用数据，程序上下文不会自动发送给模型](https://oss.javaguide.cn/github/javaguide/ai/framework/model-local-context.webp)

- **程序能拿到的上下文**，比如登录用户、订单服务和数据库连接，可以通过 [RunContextWrapper](https://openai.github.io/openai-agents-python/context/) 提供给工具。把这些内容放进 `context`，模型不会自动看到它们。
- **模型能看到的上下文**，比如用户的提问、专员的指令、查到的配件清单，得通过消息、工具结果等方式交给模型。

即使服务端提供了用户 ID，订单服务也得检查这个用户能不能查订单 A。工具返回的内容同样要挑一下。只是为了确认耳塞套的尺寸，就没必要把完整收货地址和手机号都交给模型。

## Handoff 和把 Agent 当作工具有什么区别？

总客服说“接下来由补寄专员为您处理”，我们就等专员来问尺寸。如果他说“我帮您问一下，稍后回复您”，接下来还是总客服答复。**谁接着跟用户交流**，正是 Handoff 和把 Agent 当作工具调用的区别。

### Handoff 是怎么实现的？

前面我们给 `desk` 配置了 `handoffs=[parts]`。调用总客服的模型时，SDK 会把[移交任务（Handoff）](https://openai.github.io/openai-agents-python/handoffs/)的能力也描述成一个工具。这个例子里，默认的工具名是 `transfer_to_parts`。

模型要求调用它，`Runner` 找到对应的目标 Agent，把当前 Agent 切换成 `parts`。接下来用的是补寄专员的指令和工具，所以专员能调用 `lookup_order`，即使总客服自己并没有注册这个工具。

**专员怎么知道用户要查的是订单 A？** 默认情况下，移交后的 Agent 能看到之前的对话历史。要是前面用户还聊了很多发票问题，补寄专员用不上这些内容，可以通过 `input_filter` 筛选交过去的消息。

有个名字容易让人误会，`handoff(...)` 也能设置 `input_type`。比如我们想让总客服在转交时给出一个原因，就可以定义一个带 `reason` 字段的类型。它约束的是这次移交调用附带的参数，单独设置它，并不会让补寄专员只看到 `reason`。

### Agent.as_tool() 是怎么实现的？

如果希望总客服始终负责和用户交流，可以把补寄专员包装成一个工具，注册到总客服的 `tools` 里。

```python
ask_parts = parts.as_tool(
    tool_name="ask_parts",
    tool_description="咨询配件补寄问题",
)
```

这次创建总客服时，我们把 `handoffs=[parts]` 换成 `tools=[ask_parts]`，让它先咨询专员，再回复用户。

总客服要求调用 `ask_parts`，SDK 会[启动一次嵌套运行](https://github.com/openai/openai-agents-python/blob/v0.28.0/src/agents/agent.py#L665-L705)。在这个例子里，总客服给专员的输入是“查订单 A 缺件补寄”。专员用自己的工具查订单，返回“还需要确认耳塞套的尺寸”。这个结果作为工具输出交回总客服，总客服再问用户少的是哪种尺寸。

注意，专员默认拿到的是这次工具调用传给它的输入。总客服看过的整段聊天记录，不会因为调用了 `as_tool()` 就自动传过去。假如总客服只传了“帮忙查一下这单”，专员可能连订单号都拿不到。

我们让补寄专员在两种情况下都查一次订单，查完以后都需要向用户确认尺寸。用模拟模型分别跑一遍，记录下调用顺序。

| 处理方式    | 模型调用顺序                  | 谁给用户回复？ |
| ----------- | ----------------------------- | -------------- |
| Handoff     | 总客服 → 专员 → 专员          | 补寄专员       |
| `as_tool()` | 总客服 → 专员 → 专员 → 总客服 | 总客服         |

**把第二种写法外层的 `max_turns` 设成 2，还能顺利执行完吗？**

能。再跑一次，上表第二行的 4 次模型调用都完成了。外层总客服只调了两次模型，一次要求咨询专员，一次组织最终回复。中间专员的两次调用发生在嵌套运行里。`as_tool()` 可以给嵌套运行单独设置 `max_turns`。所以只给外层设置轮次上限，限制不了所有 Agent 加起来一共调用多少次模型。

![Handoff 后由专员接手并回复，as_tool 让专员在嵌套运行中调用两次模型，再由总客服回复](./images/openai-agents-sdk/handoff-nested-runs.svg)

这也是[多 Agent 编排](https://openai.github.io/openai-agents-python/multi_agent/)中两种分工的区别。如果总客服要同时咨询发票和售后，再整理成一份答复，适合把专员当作工具。需要专员接着跟用户核对好几项资料，直接移交会更自然。

## 明明已经转给专员了，下一句怎么又是总客服接的？

还是用 Handoff 把问题转给补寄专员。专员查到了耳机的配件清单，接下来的对话是这样的。

> 补寄专员：“少的是哪种尺寸？”
>
> 用户：“小号，寄到原地址吧。”

查一下调用记录，最先收到“小号，寄到原地址吧”的又是总客服。我们先核对上一次的移交结果，再看这一次从哪个 Agent 开始。

我们先看看第一次调用 `Runner.run` 返回的 [RunResult](https://openai.github.io/openai-agents-python/results/) 里有哪些信息。

| 属性            | 这次移交之后能看到什么？                                     |
| --------------- | ------------------------------------------------------------ |
| `final_output`  | “少的是哪种尺寸？”                                           |
| `last_agent`    | 最后处理这次任务的补寄专员 `parts`                           |
| `new_items`     | 本次运行产生的移交请求、移交结果、查单请求、工具结果和回答等 |
| `raw_responses` | 本次运行直接取得的模型响应，上面的移交过程有 3 份            |

如果用的是 `as_tool()`，看一下外层总客服拿到的 `raw_responses`，会发现这里只有 2 份。专员内部那两次模型调用有自己的运行记录。外层看到的是“向专员咨询”这次工具调用和它返回的结果。

### Session 负责保存什么？

`Session` 保存的是会话历史。新一轮从哪个 Agent 开始，还要看应用调用 `Runner.run` 时指定了谁。

`last_agent` 是 `parts`，说明补寄专员确实接手了。专员问完尺寸，第一次运行就结束了。等用户回复“小号，寄到原地址吧”，后端收到的是一次新的 HTTP 请求。

如果第二次只给模型看这句话，它既不知道“小号”指的是什么，也不知道订单号。可以在第一次运行时就给 `Runner` 传入 [Session](https://openai.github.io/openai-agents-python/sessions/)，由 SDK 读取和保存这次会话的历史记录。

假设 `session` 是分配给当前对话的会话对象，`text` 是用户刚发来的消息。后端每次收到新消息都执行下面这段代码。

```python
result = await Runner.run(
    desk,
    text,
    session=session,
    context=app_ctx,
)
```

第二次调用时，SDK 能从会话历史里读到订单 A 和专员的追问。可你看 `Runner.run` 的第一个参数，传的**还是 `desk`**。Handoff 改变了上一次运行里的当前 Agent。新运行从谁开始，仍然由调用方指定。

### 能不能让专员接着处理？

可以。假设 `result` 是第一次运行的结果，用户再发来消息时，我们把 `result.last_agent` 作为第二次运行的起始 Agent。

```python
start_agent = result.last_agent
next_result = await Runner.run(
    start_agent,
    "小号，寄到原地址吧。",
    session=session,
    context=app_ctx,
)
```

我们用同一个场景做了两次对照。两次都用 `SQLiteSession` 保存前面的对话，第二次提问时，送给模型的消息里都能找到用户之前说的“订单 A”。传 `desk`，先调用总客服的模型。传 `result.last_agent`，先调用补寄专员的模型。

Java 后端的同学可以把它想成客服系统里的两个字段，聊天记录按会话 ID 查，当前由哪位客服接待再单独记。服务端跨请求保存时，可以记录 Agent 的标识，比如 `parts`，下次请求进来再找到对应的 Agent 对象。

当然，用户接着问“那发票抬头怎么改”，继续交给补寄专员就不一定合适了。应用可以在补寄流程结束后让总客服重新接待，也可以给专员配置转回总客服的 Handoff。

## 用户确认以后，是发起一次新运行，还是恢复上一次运行？

要看上次运行有没有结束。专员问完尺寸就给出了最终回复，用户补充“小号”时，我们发起一次新运行。如果专员已经请求提交申请，运行暂停在审批这一步，用户同意后就该恢复原来的运行。

假设页面展示了订单号、耳塞套尺寸和脱敏后的收件地址，用户点了一下“确认提交”。再调一遍 `Runner.run(parts, "确认提交")` 会有什么问题？

### 传入“确认提交”，程序怎么知道确认的是哪次调用？

假设现在有两笔订单都缺耳塞套，一笔要补小号，另一笔要补中号。光凭“确认提交”这几个字，让大模型重新生成一次工具参数，订单号和尺寸还有可能对不上。

我们给补寄专员加一个提交申请的工具，把 `tools` 改成 `[lookup_order, submit]`。定义 `submit` 时使用 `@function_tool(needs_approval=True)`，要求执行前先确认。

再把“小号，寄到原地址吧”这条消息交给补寄专员。这次模拟模型请求调用 `submit(order_id="A", size="小号")`。SDK 发现这次调用需要审批，就暂停了运行。打开 `next_result.interruptions`，可以看到等着用户确认的工具名和参数。

拿到这份结果时，提交申请的 Python 函数一次也没执行。此时 `final_output` 是 `None`，要是调用方只取这一个字段，就看不出来任务正在等用户确认。

### 同一轮还有一个工具不用审批，它执行了吗？

假如补寄专员在同一条回复里要求查订单、提交申请，只有 `submit` 需要审批。等页面上出现“确认提交”时，订单查过了吗？

我们用模拟模型分别试了两次，一次把查单请求放在前面，一次把提交请求放在前面。拿到 `interruptions` 时，两次都是**查单函数执行了 1 次，提交函数执行了 0 次**。在这个版本里，SDK 会[分别处理这些本地函数工具的调用](https://github.com/openai/openai-agents-python/blob/v0.28.0/src/agents/run_internal/tool_execution.py)。其中一项在等审批，同一批里不需要审批的查询已经可以执行了。

对照一下 [Spring AI Alibaba 的审批过程](./spring-ai-alibaba.md#只拦了提交申请-为什么连发票都没查)。那里的 `HumanInTheLoopHook` 在进入工具节点前就暂停了整批请求，连查询也还没执行。看到“等待确认”，要判断哪些操作已经发生了，得看框架在哪一步停了下来。

### RunState 和 Session 有什么区别？

**Session 用来延续对话，RunState 用来继续一项还没执行完的任务。** 审批时还需要知道哪次工具调用等着执行、当时传了什么参数、处理到哪个 Agent 了。把聊天记录再发一遍，不能代替这些信息。

回到只请求调用一次 `submit` 的例子，应用已经核对用户身份和页面展示的申请内容，用户明确同意了这一次提交。下面是[批准并恢复](https://openai.github.io/openai-agents-python/human_in_the_loop/)的关键几行代码。

```python
item = next_result.interruptions[0]
state = next_result.to_state()
state.approve(item)

resumed = await Runner.run(
    start_agent,
    state,
    session=session,
)
```

这里有个细节，`start_agent` 该传总客服还是补寄专员？

要看**暂停的这次运行最初是由谁启动的**。假如用户回复“小号”以后，我们用 `parts` 开始了新的一次运行，接着在提交申请时暂停，恢复就传 `parts`。

换个情况，用户第一句话就说清楚了订单和尺寸，总客服转给专员，专员在同一次运行里申请调用工具。这时 `last_agent` 虽然是专员，恢复却要传最初的 `desk` 和保存下来的 `state`。我们用模拟模型试了一下，恢复后提交工具执行了 1 次，接下来直接由补寄专员根据申请编号回答，总客服并没有重新做一遍分流。恢复时，[Runner 会从状态里取出暂停时的当前 Agent](https://github.com/openai/openai-agents-python/blob/v0.28.0/src/agents/run.py)。

对照这两次等待就很清楚了。专员问完尺寸，那次运行已经结束。专员请求调用 `submit` 时，运行还停在等用户批准的地方。

![回复尺寸时读取 Session 历史开始新运行，批准提交时用 RunState 恢复原运行中已确定参数的 submit 调用](./images/openai-agents-sdk/session-run-state.svg)

如果用户明天才确认，需要把待审批的运行状态保存在服务端，恢复时沿用原会话。审批通过后还有可能遇到下一项待确认的操作，调用方仍要检查 `interruptions`。至于申请到底有没有创建成功，要看补寄服务返回的结果。重复点击确认会不会多建一张单，也得由业务服务按申请编号做好幂等处理。

用过 LangGraph 的同学可以对照一下[新输入和恢复执行的区别](./langgraph.md#同一个-thread-id-怎么知道从哪儿接着执行)。即使能找到之前的对话，程序也得知道用户这句话是在提新问题，还是在回答上次留下的确认请求。

## Guardrails 能阻止 Agent 执行错误的操作吗？

要拦住一次错误的提交，检查得在提交之前完成。光给 Agent 配上输入和输出检查，仍然可能在检查结果出来前就创建了补寄单。

假设用户只能给自己的订单申请补寄。我们给总客服配一个输入检查，再给补寄专员配一个输出检查。要知道这两道检查能拦住什么，得先看 [Guardrails](https://openai.github.io/openai-agents-python/guardrails/) 分别在什么时候执行。

### 转给补寄专员以后，还会检查一次输入吗？

我们给总客服和补寄专员都配置输入、输出检查，检查通过就记一条记录。还是让总客服先转交，最后由专员询问尺寸。

默认情况下，执行记录里只有两条，**总客服的输入检查、补寄专员的输出检查**。总客服没有生成最终回答，专员则是通过 Handoff 接手的。

在这个使用本地会话历史的例子里，打开 `RunConfig(run_handoff_input_guardrails=True)` 再试一次，就多了一条补寄专员的输入检查。它检查的是移交后专员将要收到的输入。要是中间用 `input_filter` 过滤了消息，两次检查拿到的内容还可能不一样。

### 输入检查没通过，工具就一定没执行吗？

还真不一定。初始输入检查默认可以和 Agent 并行执行。假设检查也要调用一次模型，等它判断出问题时，提交补寄申请的工具可能已经执行完了。

有些检查必须先通过，才能开始处理请求。可以给相应的输入检查设置 `run_in_parallel=False`，让 `Runner` 等到检查通过以后再运行 Agent。

![同样是输入检查未通过，并行检查时补寄单可能已经创建，先等检查通过再运行时提交工具尚未执行](https://oss.javaguide.cn/github/javaguide/ai/framework/input-guardrail-timing.webp)

左边画的是一种可能的执行顺序。如果补寄服务先建了单，随后返回的检查结果就算是“不通过”，也不会自动撤单。

输出检查就更晚了。补寄单已经创建，生成的回复里却包含了完整手机号，输出检查可以拦下这条回复，已经创建的单子还在。

如果要在每次调用某个函数工具前检查参数，可以给这个工具配置输入检查。至于订单 A 属不属于当前用户，前面提到的订单服务在执行查询和提交申请时都得核实。关于这部分分工，可以看[怎样控制 Agent 的工具权限](../system-design/llm-security.md#怎样控制-agent-的工具权限)。

## 怎么知道时间花在哪个 Agent 上了？

用户等了 8 秒才收到一句“少的是哪种尺寸？”，你想知道是总客服分流慢，还是查订单慢。只在 `Runner.run` 外面计时，很难看出区别。

Agents SDK 提供了 [Tracing（链路追踪）](https://openai.github.io/openai-agents-python/tracing/)。一次运行里，Agent 执行、模型生成、工具调用、Handoff 和 Guardrail 检查等操作都可以留下对应的 Span，记录各自的起止时间和上下级关系。

下图是给一次 Agent 请求拆分 Span 的通用示例，具体拆到哪一步，取决于应用记录了哪些操作。

![一次 Agent 请求中的模型、工具和业务调用如何拆分成 Span](https://oss.javaguide.cn/github/javaguide/ai/llm/ai-observability-agent-span-trace.webp)

拿 `as_tool()` 那次运行来说，总客服外层只看到了两次模型调用。如果发现中间的 `ask_parts` 花了 6 秒，可以顺着这次工具调用往下找，看看时间主要花在专员的哪次模型调用上，还是花在 `lookup_order` 里。

要是 `lookup_order` 先查缓存、再调订单服务，SDK 知道这个函数执行了多久。要进一步区分缓存和订单接口分别花了多久，还得在函数内部[记录相应的 Span](../system-design/ai-observability.md#一次-agent-请求应该怎样拆-span)。外层 `ask_parts` 的 6 秒已经包含专员查订单的时间，统计总耗时时别再加一次。

SDK 默认开启追踪，模型和函数工具的输入输出里可能带着用户信息。可以用 `RunConfig(trace_include_sensitive_data=False)` 关闭这部分敏感内容的采集。业务自己写进日志和自定义 Span 的地址、手机号，还得单独处理。

## 总结

`Agent` 定义可用的工具和移交对象，`Runner` 根据模型的回复安排下一步。总客服通过 Handoff 把任务转给专员，接下来由专员处理。通过 `as_tool()` 请专员帮忙，结果还会交回总客服。

用户再发来消息时，先看**上一次运行结束了没有**。回复“小号”时，应用可以沿用 `Session` 发起新运行，想让专员接着处理，就指定专员作为起点。点击“确认提交”时，应用得核对那次工具调用的参数，把审批决定写入 `RunState`，继续原来的运行。
