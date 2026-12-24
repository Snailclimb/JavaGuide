---
title: LangGraph 核心概念与执行机制
description: 介绍 LangGraph 与 LangChain 的关系，以及 State、Node、Edge、执行步、Reducer 和子图的工作原理。通过并行审核说明检查点如何保存进度，失败和中断后哪些节点需要重新执行。
category: AI 应用开发
tag:
  - LangGraph
  - LangChain
  - AI 工作流
head:
  - - meta
    - name: keywords
      content: LangGraph,StateGraph,State,Node,Edge,Reducer,Super-step,LangChain,工作流,Checkpoint,thread_id,interrupt,人工介入
---

用 Python 调用几次大模型，再把结果汇总起来，并不复杂。几次调用之间没有依赖关系的话，还可以用 `asyncio.gather` 并发执行。熟悉 Java 的同学也可以用 `CompletableFuture` 来做。

**如果程序执行到一半退出了呢？**

重启以后，已经拿到的回答还能接着用吗？如果最后一步要等人确认，明天收到回复时，程序还得知道从哪儿继续。

要做到这两点，程序得记住任务执行到了哪一步，保存后面还要用到的结果。这也是 LangGraph 能帮上忙的地方。

## LangGraph 和 LangChain 有什么关系？

Python 版 [LangChain](./langchain.md) 1.x 用 LangGraph 来运行 Agent。调用 `create_agent` 时，LangChain 已经替我们定义好了图。

```python
agent = create_agent(model, tools=tools)
```

看一下 [`create_agent` 的返回类型](https://reference.langchain.com/python/langchain/agents/factory/create_agent)，就会发现拿到的 `agent` 是一张由 LangGraph 编译好的图（`CompiledStateGraph`）。

模型提出工具调用请求，程序执行工具，把结果交还给模型。模型还要继续查，程序就再走一轮。LangChain 已经用 LangGraph 把这个 [Agent Loop](../agent/agent-basis.md#什么是-agent-loop) 组织好了。

既然 LangChain 已经提供了现成的 Agent，**什么时候还需要自己用 LangGraph 定义一张图呢？**

## 什么是 LangGraph？

**[LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) 是一个用来编排和执行有状态任务的开源框架。** 用它的 Graph API，可以把任务拆成多个节点，用边描述节点之间的执行关系，用状态保存各个节点需要的数据和产生的结果。

> 本文以 Python 版 LangGraph 1.3.5 为例。

### 哪些步骤适合自己编排？

**哪些步骤必须执行、什么条件下才能继续**，只要能事先定下来，就可以直接写进图里。

拿审核技术文章来说，假设每一版稿件都得做两项检查。一项核对技术细节，另一项检查语句是否通顺。两项审核可以同时进行。即使技术审核已经发现了问题，也要等文字审核结束，把两份意见一起交给负责修改的模型。

至于技术审核怎么做，得看稿子里写了什么。核对一个方法的用法，查官方文档可能就够了。要弄清楚这个方法在两个版本里的实现有什么差别，可能还得翻源码。这部分可以交给 LangChain 的 Agent，让模型根据查到的资料决定下一步做什么。

要是技术审核已经交了意见，文字审核却超时了，我们还希望能保留已经完成的工作。给图配上持久化的检查点，就可以把稿件版本、审核意见和执行进度一起保存下来。

### 图里一定要有大模型吗？

不一定。假设我们想检查 Markdown 里的站内链接，把每个链接对应的文件找出来，再看链接里的锚点能不能对应到某个标题。这些步骤用普通函数就能完成，一样可以写成图里的节点。

## State、Node 和 Edge 分别是什么？

审核一篇文章，稿件和意见保存在状态（State）里，写稿、审核、修改各是一个节点（Node），节点之间的边（Edge）规定接下来做哪一步。

先把两项审核合成一个节点，假设满分 100 分，达到 80 分就通过。没通过时，修改后的稿件直接送回审核。最多审核 3 次，第 3 次仍不合格就带着未通过的结论退出。

![修改稿回到审核节点。达到 80 分就通过，第 3 次审核仍不达标也会退出](../agent/images/workflow-graph-loop/article-review-loop.svg)

### State 里要放哪些数据？

**State（状态）是各个节点在执行过程中需要读取和更新的数据。** 现在把图里的审核拆成技术审核和文字审核，我们就得知道每条意见是谁提的，针对的是哪一版稿件。

假设我们审核的恰好是一篇介绍 LangGraph 的文章，第 1 版里有这样一句话。

> 给 LangGraph 的节点配置 `RetryPolicy(max_attempts=3)`，调用失败后最多还可以重试 3 次。

语句挺通顺，技术细节却写错了。按照 [LangGraph 的重试规则](https://docs.langchain.com/oss/python/langgraph/fault-tolerance)，这 3 次里包含了首次调用，失败后最多还能重试 2 次。

我们用 `text`、`version` 和 `reviews` 三个字段，分别保存稿件正文、当前版本号和审核意见。假设每个审核节点各提交一条意见，我们把它们合并到 `reviews` 列表里，略去具体意见，能看到下面两条记录。

| 稿件版本 | 审核项   | 是否通过 |
| -------- | -------- | -------- |
| 1        | 技术审核 | 否       |
| 1        | 文字审核 | 是       |

**State 里已经有了 `version`，为什么每条审核意见里还要再存一份？**

修改节点把 `version` 改成 2 以后，表里那两条意见评的仍是第 1 版。要保留历次审核记录，就得给每条意见标上它对应的版本号。

### Node 要把整个 State 返回吗？

**Node（节点）负责执行具体的工作。** 一个节点可以是 Python 函数，接收当前状态，执行完返回需要更新的字段。

比如，修改节点拿到第 1 版稿件和两份审核意见，生成了新的正文 `new_text`。它只需要返回下面这部分更新。

```python
return {
    "text": new_text,
    "version": state["version"] + 1,
}
```

没有返回 `reviews`，之前的审核意见就保留下来了。至于节点返回了 `reviews` 的时候，是替换旧意见，还是追加新意见，得看这个字段的合并规则。

同样是返回一个普通字典，[LangChain 工具](./langchain.md#工具返回的字典会自动写入-agent-的状态吗)返回的内容会放进工具消息里。上面的字典由图里的节点直接返回，所以更新的是 `text` 和 `version` 两个状态字段。

### Edge 怎么决定下一步执行哪个节点？

**Edge（边）描述节点之间的执行关系。** 假设 `builder` 是用 `StateGraph` 创建的图构建器，我们已经注册了技术审核节点 `fact`、文字审核节点 `style` 和汇总节点 `decide`。

```python
builder.add_edge(START, "fact")
builder.add_edge(START, "style")
builder.add_edge(
    ["fact", "style"], "decide"
)
```

`START` 是图的起点。前两行让两项审核都能从入口开始执行。最后一行的意思是[等两个节点都执行完](https://reference.langchain.com/python/langgraph/graph/state/StateGraph/add_edge)，再执行 `decide`。

我们约定最多审核 3 版稿件。汇总节点根据当前版本的两份意见写入处理结果，再用 `add_conditional_edges` 注册**条件边**，根据结果选择下一步。

- 两项都通过，交给编辑确认。
- 有一项没通过，还没审到第 3 版，交给修改节点。改完再回到两项审核，形成循环。
- 第 3 版仍没通过，记录“需要人工修改”，结束本次自动审核。

这里有个容易出错的地方。假设原来汇总完直接交给编辑确认，后来加了条件边，发现稿件没通过审核，编辑却依然收到了待确认的稿件。可以检查一下从汇总到编辑确认的那条普通边还在不在。[加上条件边](https://docs.langchain.com/oss/python/langgraph/graph-api#normal-edges)不会取消已有的普通边，两条路径可能都会执行。

图里的 `END` 表示一条执行路径到这里就结束了。审核通过可以结束，达到修改上限也可以结束。调用方得看状态里记录的原因，才能知道能不能把稿件交给编辑发布。

## 图编译以后是怎么执行的？

调用 `builder.add_node` 和 `builder.add_edge` 的时候，模型还没有开始审核文章。调用 `builder.compile()`，LangGraph 会[检查图的结构](https://docs.langchain.com/oss/python/langgraph/graph-api#compiling-your-graph)，比如有没有入口、边连接的节点是否存在，生成一张可以执行的图。要给这张图配置检查点，也可以在编译时传入 `checkpointer`。

等我们通过 `graph.invoke` 传入第 1 版稿件，任务才真正开始执行。

### 两个并行节点能看到对方刚写入的数据吗？

**同一个执行步里的节点看不到彼此刚提交的状态更新。** 假设技术审核用了 1 秒就交出一条意见，指出稿件里应该写“最多重试 2 次”。文字审核要用 10 秒，到了第 5 秒，它手里的还是刚开始审核时的那份稿件。

![第 5 秒时技术审核意见还在等待合并，文字审核仍读到原来的输入，下一执行步的汇总节点才能读到两份意见](https://oss.javaguide.cn/github/javaguide/ai/framework/superstep-state-visibility.webp)

LangGraph 把图的执行划分成一个个 **Super-step（执行步）**。同一步里并行的两个审核节点，读到的都是这一步开始时的稿件和审核记录。先完成的节点提交的更新，要到下一步才对其他节点可见。

[LangGraph 的运行时 Pregel](https://docs.langchain.com/oss/python/langgraph/pregel) 在每一步都会选出需要运行的节点，执行这些节点，再根据各个字段的合并规则应用更新。只要还有下一步需要执行的节点，这个过程就会继续。

我们先不考虑超时。假设第 1 版有问题，第 2 版通过了。从两项审核开始算，执行过程如下。

| 执行步 | 执行的节点         | 这一步完成后有什么变化？      |
| ------ | ------------------ | ----------------------------- |
| 1      | 技术审核、文字审核 | 拿到第 1 版的两份意见         |
| 2      | 汇总               | 技术审核没通过，需要修改      |
| 3      | 修改               | 生成第 2 版稿件               |
| 4      | 技术审核、文字审核 | 新增第 2 版的两份意见         |
| 5      | 汇总               | 第 2 版通过，下一步请编辑确认 |

如果还要求文字审核顺便改掉技术审核发现的错误，就得让它先拿到技术审核的结果，把它安排在后面的执行步里。

再看上表，才审核了两版，就已经走了 5 步。LangGraph 的 [`recursion_limit`](https://docs.langchain.com/oss/python/langgraph/graph-api#recursion-limit) 限制的是一次运行的执行步数，超出限制会抛出 `GraphRecursionError`。把它设成 3，表达不了“最多审核 3 版”这个要求。

### 汇总节点为什么要等两个分支？

上面的技术审核虽然只用了 1 秒，汇总节点也得等文字审核那 10 秒。这里有个容易忽略的区别，**两个分支耗时不同，和两个分支经历的执行步数不同，是两回事。**

如果两个审核节点在同一步执行完，分别从它们连一条普通边到 `decide`，汇总节点也可以在下一步运行一次。

现在把技术审核拆成两个依次执行的节点，先查资料，再核对原文。为了看清执行顺序，先让流程到汇总为止。假设我们仍然从两个分支的末尾各连一条普通边到汇总节点，汇总会执行几次？

- 第 1 步，文字审核和查资料都完成了。文字审核触发了汇总，查资料触发了核对原文。
- 第 2 步，汇总和核对原文同时执行。汇总读不到这一步的核对结果。核对原文完成后，又触发了一次汇总。
- 第 3 步，汇总再次执行，这次才读到了两份意见。

我们只增加了一个查资料的节点，汇总却从执行 1 次变成了 2 次。

这就是前面使用 `add_edge(["fact", "style"], "decide")` 的原因。只要两个分支都必经，明确写出必须等齐的两个末端节点，就能把这个依赖关系表达出来。假如某个分支可以跳过，还得另外安排跳过时怎么汇总。

![分支步数不同，分别连边会在第 2 步和第 3 步各汇总一次，指定等待两个末端节点后只在第 3 步汇总](./images/langgraph/superstep-join.svg)

## 两个节点同时更新一个字段会怎么样？

技术审核和文字审核在同一步各交了一条意见，写的都是 `reviews` 字段。

### 默认是后写入的覆盖先写入的吗？

不会。假设我们用 `TypedDict` 定义状态，把 `reviews` 声明成普通的 `list` 字段。**同一个执行步里有两个节点都更新这个普通字段**，LangGraph 会报 [INVALID_CONCURRENT_GRAPH_UPDATE](https://docs.langchain.com/oss/python/langgraph/errors/INVALID_CONCURRENT_GRAPH_UPDATE)。

只有把这两次更新放在不同的执行步里，才会看到默认的替换行为。前一步写了一个列表，后一步又写了一个列表，留下的是后一个。

就算两边返回的都是列表，框架也没法替你决定应该把它们拼在一起、去掉重复意见，还是只保留其中一份。让技术审核先返回几秒，同样解决不了这个问题。

Java 里也有类似的问题。[Spring AI Alibaba](./spring-ai-alibaba.md#两个节点都返回-answer-怎么办) 用 `KeyStrategy` 指定字段的合并规则。那篇文章里两个节点先后写入 `answer`，采用替换策略时只留下了后一份答复。这里两个节点在**同一个执行步**里更新普通字段，等不到下一步汇总就报错了。

假如一直只有这两项审核，最简单的办法就是拆成 `fact_review` 和 `style_review` 两个字段，各写各的。要保留每一版的全部意见，也可以给 `reviews` 指定一个合并函数。

### Reducer 是怎么合并状态的？

**Reducer 是一个合并函数，接收字段的原有值和本次更新，返回合并后的值。** 比如我们希望把每次新增的审核意见追加到列表里，就可以这样定义。

```python
import operator
from typing import Annotated, TypedDict

class ReviewState(TypedDict):
    text: str
    version: int
    reviews: Annotated[list[dict], operator.add]
```

这里只列了部分字段。`operator.add` 用在两个列表上，相当于执行 `旧列表 + 新列表`。节点只需要返回这次新增的意见。

```python
return {"reviews": [review]}
```

假如第 1 版审完，`reviews` 里已经有了两条意见。第 2 版又有两个节点各自返回一条，一共就是 4 条。

**如果每个节点都先把原来的两条意见取出来，自己拼好列表再返回呢？**

把第 1 版留下的两条意见记作 A 和 B，第 2 版的技术意见和文字意见分别记作 C 和 D。两个节点都带上旧意见，返回的就是 `[A, B, C]` 和 `[A, B, D]`。

![配置 operator.add 后，两个审核节点只返回新增意见时共 4 条，连旧意见一起返回时共 8 条](https://oss.javaguide.cn/github/javaguide/ai/framework/reducer-review-updates.webp)

别忘了，`reviews` 里本来就有一份 `[A, B]`。我们给它指定了 `operator.add`，两个节点交回来的列表都会追加上去。这样一来，A 和 B 各存了 3 份，加上 C 和 D，就有了 8 条意见。

还有个问题。第 2 版里“重试 3 次”早就改过来了，为什么汇总节点还是说技术审核不通过？

如果汇总时遍历所有历史意见，只要发现一条没通过就要求修改，第 1 版的那条意见就会让后面每一版都通不过。汇总时应该先按当前版本筛选，确认技术和文字两项意见都已收到，再判断结果。也别约定列表第一条一定是技术意见，[并行分支的更新顺序](https://docs.langchain.com/oss/python/langgraph/graph-api-control-flow)不适合拿来区分意见来源。

如果状态里存的是对话消息，LangGraph 还提供了专门合并消息的 [`add_messages`](https://docs.langchain.com/oss/python/langgraph/graph-api#messagesstate)。遇到新消息就追加，遇到 ID 相同的消息可以更新原来的内容。这里比较的是消息本身的 ID。工具消息里的 [`tool_call_id`](./langchain.md#同一个工具调用两次-结果怎么对应) 则用来关联工具请求和执行结果，两者的用途不同。

## LangGraph 怎么保存进度、暂停和恢复任务？

审核第 1 版稿件时，技术审核已经指出“最多重试 3 次”写错了。这时候，文字审核调用模型超时，整个任务报错退出。

**恢复这次审核时，技术审核还要再跑一遍吗？**

### 检查点里保存了什么？

给图配置好 **Checkpointer（检查点保存器）** 后，LangGraph 会在执行步之间保存[检查点（Checkpoint）](https://docs.langchain.com/oss/python/langgraph/checkpointers)。通过检查点可以知道当时各个字段的值、接下来要执行哪些节点等信息。

假设同一时间有 10 篇文章在审核，每篇都可能有好几个检查点，怎么找到我们要继续的那一次审核呢？

```python
config = {
    "configurable": {
        "thread_id": "review-42"
    }
}
```

`thread_id` 标识一条持续执行的任务或会话，在这里可以分配给第 42 号审稿任务。同一篇文章重新发起一次独立的审核，可以再分配一个 ID。这里的 Thread 和 Java 里负责执行代码的线程没有关系。

同一个 `thread_id` 下可以保存多个检查点，默认读取最近的一个，也可以用 `checkpoint_id` 定位到其中一个。至于拿到这份状态以后从哪一步开始执行，还得看这次传给 `invoke` 的是什么。

要是今天关掉进程，明天还要接着审，检查点就得保存在数据库等持久化存储里。只用 `InMemorySaver`，进程退出后这些记录也就没了。

### 一步还没执行完，成功的节点也能保留结果吗？

能。第 1 步还没结束，这一步结束时的完整快照还没生成。不过，LangGraph 会把同一步里各个任务已经完成的写入单独记下来。官方文档把这些还在等待本步完成的写入叫作 **Pending Writes**。

假设我们配置了检查点，让技术审核正常返回，文字审核第一次执行时抛出超时异常，先不配置自动重试。等服务恢复后，沿用原来的 `config` 调用 `graph.invoke(None, config)`，继续这次未完成的执行。

![原任务恢复时复用技术审核已保存的写入，只重跑超时的文字审核，取得两份意见后再汇总](./images/langgraph/pending-writes-recovery.svg)

用两个普通函数模拟审核，分别给它们加上计数器，就能看到两项审核累计执行了多少次。

| 什么时候看计数器？            | 技术审核 | 文字审核 |
| ----------------------------- | -------- | -------- |
| 第 1 版文字审核超时，任务退出 | 1 次     | 1 次     |
| 恢复任务，完成第 1 版审核     | 1 次     | 2 次     |
| 修改后，完成第 2 版审核       | 2 次     | 3 次     |

后两行来自同一次 `graph.invoke(None, config)`。恢复时，技术审核成功写入的意见可以复用，只需要再执行一次文字审核。等两份意见都拿到了，汇总节点发现技术审核没通过，图沿着条件边进入修改节点，生成第 2 版稿件，再把两项审核都做一遍。

**如果沿用同一个 `thread_id`，把第 1 版原稿再传一次呢？** 这次传入的是新输入，框架会把它合并到已有的状态里，从入口开始执行。用这种写法再试一次，第 1 版审完，两个计数器就都是 2 了。

这里还可以看出，**节点执行成功和稿件审核通过是两回事**。技术审核给出了“不通过”的意见，恰好说明它完成了工作。假如把“不通过”当成异常抛出去，再怎么重试，模型看到的都是那份还没改过的稿子。

给节点配置 `RetryPolicy` 可以在遇到符合重试条件的异常时自动重试。尝试次数用完仍然失败，才需要考虑后续怎么恢复。要是进程在某项结果保存之前就崩溃了，那项工作仍有可能需要重做。

### 等编辑确认的时候，程序要一直运行吗？

不用。配置好持久化的检查点保存器，在确认节点里调用 [`interrupt()`](https://docs.langchain.com/oss/python/langgraph/interrupts)，程序就能保存进度并暂停执行。假设第 2 版的两项审核都通过了，编辑明天才有时间看。

```python
def approve(state):
    version = state["version"]
    ok = interrupt({"version": version})
    return {"approved": ok}
```

假设状态里还定义了 `approved` 字段。第一次执行到 `interrupt`，图暂停，调用方拿到待确认的版本号，可以把相应的稿件展示给编辑。程序无须一直占着一个工作线程等回复。

第二天，应用确认编辑有审批权限，核对过他看到的仍是第 2 版，沿用原来的 `thread_id` 把同意的结果传回来。

```python
answer = Command(resume=True)
graph.invoke(answer, config)
```

**程序会直接从 `return` 那一行接着执行吗？**

不会。恢复时，`approve` 这个节点会从头再执行一次。再次执行到对应的 `interrupt`，这次它会返回传进来的 `True`，接下来才轮到 `return`。在上面的模拟里，编辑只确认了一次，`approve` 函数却进了两次。

所以，假如把“给编辑发一封待审核邮件”写在 `interrupt` 前面，编辑点完同意，就有可能又收到一封催他审核的邮件。

![编辑只确认一次，approve 从头执行两次，第二次到达 interrupt() 时才得到 True，写在它前面的通知可能重复发送](./images/langgraph/interrupt-node-replay.svg)

可以把通知单独拆成前一个节点，等它执行完并保存进度，再进入确认节点。还得考虑邮件服务已经接收了请求，程序却没来得及保存结果就退出的情况。

要避免[重复发送](https://docs.langchain.com/oss/python/langgraph/interrupts#side-effects-called-before-interrupt-must-be-idempotent)，可以给这封邮件一个固定的业务编号，比如 `review-42-v2-待确认`。同一版稿件重发同一条通知时，通知服务按这个编号去重。检查点保存的是图的执行进度，撤不回已经发出去的邮件。

### 同一个 thread_id，怎么知道从哪儿接着执行？

把前面几种情况放在一起看。图已经配置了检查点，`config` 里的 `thread_id` 一直是 `review-42`。任务停在不同的地方，传给 `invoke` 的第一个参数也有区别。

| 现在要做什么                 | 怎么调用                                     | 接下来会发生什么？                                 |
| ---------------------------- | -------------------------------------------- | -------------------------------------------------- |
| 文字审核超时，继续上次的审核 | `graph.invoke(None, config)`                 | 复用已保存的技术审核结果，重跑文字审核             |
| 编辑同意了正在等确认的稿件   | `graph.invoke(Command(resume=True), config)` | 重新进入确认节点，对应的 `interrupt()` 返回 `True` |
| 交来一份新的稿件内容         | `graph.invoke(new_input, config)`            | 把新输入合并到已有状态，从入口开始执行             |

**沿用同一个 `thread_id`，旧状态也就可能跟着过来。** 比如 `reviews` 用的是追加规则，传入新正文和版本号，上一版的审核意见还在。要是这次审的是另一篇文章，给它分配一个新的 `thread_id` 更合适。

[OpenAI Agents SDK](./openai-agents-sdk.md#runstate-和-session-有什么区别) 也得分清用户是在接着聊天，还是批准上次暂停的操作。前者可以从 Session 里取回对话，后者还得找到那次运行的 RunState。

## 什么情况下需要子图？

我们前面一直把技术审核当成一个节点。如果核对一篇文章需要提取几十条技术结论，分别找出处、比对版本号、整理有争议的地方，技术审核本身也可以拆成一张图，作为审核流程的**子图（Subgraph）**。

外层图只关心送进去的是哪一版稿件，拿回来的是哪些审核意见。至于核对过哪些网址、哪几条结论还缺资料，可以留在子图自己的状态里。

父图和子图有共用的状态字段时，可以把编译好的子图[直接注册成节点](https://docs.langchain.com/oss/python/langgraph/use-subgraphs)。两边的数据结构不同，也可以在父图的节点里把稿件转换成子图需要的输入，调用子图，再把结果转换成父图的状态更新。

如果在父节点里调用子图，子图中途又需要人工确认，恢复时除了子图里调用 `interrupt` 的节点，父图里调用子图的那个节点也会从头执行。放在调用子图之前的发通知、创建审核记录等操作，同样要考虑重复执行的问题。

## 什么情况下值得用 LangGraph？

假如只需要并行调用两次模型，拿到结果后拼成一份报告，失败了重新生成一次也能接受，用普通业务代码就挺方便。需要让模型在几个工具里选择，查完资料继续回答，可以先看 [LangChain 提供的 Agent](./langchain.md#有了-langchain-什么时候还需要-langgraph)。

如果一篇文章核对了几十份资料，最后一项检查失败就要从头再来，或者任务经常要停下来等编辑补充材料，保存进度、恢复任务就很有价值了。用 LangGraph 可以复用这部分机制，自己仍然要决定哪些结果可以沿用，状态保存多久，以及外部调用重复执行会有什么影响。

Java 项目里也可以对照 [Spring AI Alibaba Graph 和 LangGraph 的核心概念](../agent/workflow-graph-loop.md#框架概念对照)。名字相近的节点和边容易理解，具体到并行写入冲突、检查点怎么保存、恢复时从哪儿开始执行，还得看各自框架的实现。

## 总结

程序执行到一半退出了，重启后要不要从头再来？拿审稿来说，先分清楚这次是**继续审同一版稿件，还是开始审新一版**。

文字审核超时，技术审核的意见已经保存，恢复时就可以只重跑文字审核。稿件改成第 2 版，旧意见还在 `reviews` 里，两项审核却都得重新做。检查点能帮我们找回进度，哪些意见对当前稿件有效，要由汇总节点按版本判断。

等编辑确认时还要记住，`Command(resume=...)` 能把决定传回去，调用 `interrupt()` 的节点会从头执行。写在它前面的通知可能再发一次，通知服务得能识别重复请求。
