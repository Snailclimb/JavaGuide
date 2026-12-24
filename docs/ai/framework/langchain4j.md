---
title: LangChain4j 核心概念与工作原理
description: 介绍 LangChain4j 和 LangChain 的关系，结合 AI Services 的动态代理机制，讲清 Java 接口如何生成模型请求、解析结构化输出，以及会话记忆、RAG、工具调用和异常处理如何配合。
category: AI 应用开发
tag:
  - LangChain4j
  - Java AI
  - AI Services
head:
  - - meta
    - name: keywords
      content: LangChain4j,AI Services,AiServices,ChatModel,Java 动态代理,结构化输出,ChatMemory,MemoryId,RAG,Tool Calling,Spring AI
---

**LangChain4j 是 LangChain 官方提供的 Java 版本吗？**

[LangChain4j](https://docs.langchain4j.dev/intro/) 和 [LangChain](./langchain.md) 是两个独立维护的开源项目。两者都提供了调用大模型、管理会话记忆、检索文档和执行工具等能力。LangChain4j 专门为 Java 开发者设计，很多功能都可以通过接口和注解来声明。

比如，用 LangChain4j 的 **AI Services** 和大模型对话，可以先定义这样一个接口。

```java
interface Assistant {
    String chat(String message);
}
```

用过 MyBatis 的同学应该对这种写法比较熟悉。给 Mapper 接口的方法配好 SQL，我们就能调用这个方法查询数据库。给 `Assistant` 接口配好大模型，我们就能调用 `chat` 方法和模型对话。两种情况下，我们都不用自己写接口的实现类。

## ChatModel 和 AI Services 有什么区别？

如果只想把一句话发给模型，直接用 [ChatModel](https://docs.langchain4j.dev/tutorials/chat-and-language-models/) 就可以了。假设 `model` 是已经配置好的 `ChatModel`，`message` 是用户的提问。

```java
String reply = model.chat(message);
```

`chat(String)` 用起来很方便，不过如果你还想知道模型为什么停止生成、这次用了多少 Token，光看返回的字符串就不够了。

用 `chat(ChatRequest)` 这个重载方法，可以把消息列表、可用的工具、期望的输出格式等一起组织成请求。拿到的 `ChatResponse` 里有模型返回的 `AiMessage`，还可以从响应元数据里读取模型厂商提供的 Token 用量、结束原因等信息。

有了 `model.chat(message)`，我们为什么还要定义一个 `Assistant` 接口呢？

如果参数和返回值都是 `String`，确实看不出能省多少事。假如我们希望调用方传入一段文字，拿到一个枚举值或者一个 Java 对象列表呢？这时候就得告诉模型按照什么格式回答，再把模型的回答转换成相应的 Java 类型。

这些工作可以交给 [AI Services](https://docs.langchain4j.dev/tutorials/ai-services/)。**AI Services 在内部也会调用 ChatModel。** 它会根据 Java 方法的声明和传入的参数组装请求，再把模型的回复转换成方法声明的返回值。

![直接调用 ChatModel 时应用可以自己组装请求，AI Services 则把 Java 方法调用转换成模型请求，再把回复解析成方法的返回值](https://oss.javaguide.cn/github/javaguide/ai/framework/chat-model-ai-services.webp)

左边的 `chat(ChatRequest)` 把 `ChatResponse` 交给调用方处理。右边调用方拿到的可以直接是枚举值或对象列表。

## 没有写实现类，接口的方法是谁执行的？

LangChain4j 生成了一个实现 `Assistant` 接口的代理对象。调用 `assistant.chat(message)` 时，代理会把这次方法调用转换成模型请求。

```java
Assistant assistant = AiServices.builder(Assistant.class)
    .chatModel(model)
    .build();

String reply = assistant.chat(message);
```

这个 `assistant` 和 MyBatis 里的 Mapper 一样，用到了[动态代理](../../java/basis/proxy.md#_3-1-jdk-动态代理机制)。以 LangChain4j 1.25.0 的默认实现为例，在 [DefaultAiServices](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/DefaultAiServices.java#L227-L258) 里可以看到熟悉的 `Proxy.newProxyInstance`。

`build()` 返回的就是这个代理对象。等你调用 `assistant.chat(message)`，代理的 `InvocationHandler` 就能拿到这次调用对应的 `Method` 和实参数组 `args`。

- 通过 `Method` 可以拿到方法和参数上的注解，知道提示词里哪些地方要填数据。
- 通过 `args` 可以拿到用户传进来的消息。
- 通过 `Method.getGenericReturnType()` 可以拿到返回类型。即使方法返回的是 `List<String>`，也可以读到列表里的元素类型。

你看，**还没调用大模型，代理就已经知道最后要给调用方返回什么类型了**。它当然可以在准备请求时就用上这个信息。

## Java 方法的参数怎么变成消息？

`Assistant.chat` 只有一个字符串参数，直接拿来当用户消息就行。给工单分类时，每次都要告诉模型按什么规则分。我们可以把这条固定指令写在接口上，调用时只传用户的留言。

```java
interface TicketRouter {

    @SystemMessage("判断用户的主要诉求。")
    @UserMessage("用户留言：{{text}}")
    String classify(@V("text") String text);
}
```

`@SystemMessage` 给出模型要遵循的要求。`@UserMessage` 定义用户消息的模板。参数上的 `@V("text")` 把这个参数和模板里的 `{{text}}` 对应起来。

和创建 `Assistant` 一样，把 `TicketRouter.class` 和 `model` 交给 `AiServices` 就能得到代理对象 `router`。调用 `router.classify("发票抬头写错了，能重开吗？")` 时，代理替换完变量，模型就能收到下面两条消息。

| 消息类型      | 消息内容                             |
| ------------- | ------------------------------------ |
| SystemMessage | 判断用户的主要诉求。                 |
| UserMessage   | 用户留言：发票抬头写错了，能重开吗？ |

如果直接把方法参数当作用户消息，不需要再加“用户留言”这几个字，`@UserMessage` 也可以标在参数上。

有个容易弄混的地方。Java 代码里带 `@` 的 `@UserMessage` 是 `dev.langchain4j.service` 包里的注解。最后放进请求的 `UserMessage` 是 `dev.langchain4j.data.message` 包里的消息对象。前者告诉代理怎么组装后者。

如果方法里还有一个会话 ID，要不要也把它填进提示词里？这个参数是给框架找对话记录用的，可以用后面要介绍的 `@MemoryId` 单独标记。

## 改了返回类型，模型请求为什么也跟着变了？

**代理在发请求之前就能读到方法的返回类型，因而能告诉模型按什么格式作答。** 比如，`classify` 返回的是字符串。假如模型有时回答“发票”，有时回答“发票问题”，还有一次回答“建议转给负责发票的同事”，你一看就知道该转给谁，写 `switch` 的同学可就犯难了。

既然分类是固定的，干脆定义一个枚举，把 `TicketRouter` 里 `classify` 的返回类型从 `String` 改成 `Category`。

```java
enum Category {
    AFTER_SALES, INVOICE, OTHER
}
```

这时，调用方拿到的就是一个枚举值。

```java
TicketRouter router = AiServices.builder(TicketRouter.class)
    .chatModel(model)
    .build();

Category category = router.classify("发票抬头写错了，能重开吗？");
```

方法上的注解没改，传进去的用户留言也没改。大模型又看不到 Java 接口，光改个返回类型，它怎么知道只能从这三个分类里选呢？

代理拿到 `Method` 时就能读到返回类型 `Category`。发送请求前，它可以告诉模型有哪些分类可选。等回复回来，还得用这个类型把结果转成枚举值。

![代理用注解和实参构造消息，用 Category 指定回答格式，再把模型返回的文本解析为枚举值](./images/langchain4j/ai-services-proxy.svg)

我们用一个模拟的 `ChatModel` 接收代理构造的 `ChatRequest`，对比一下修改前后的请求。下面都以同步、非流式调用为例。

### 模型怎么知道可以选哪些分类？

先让模拟模型不声明支持 JSON Schema。

返回类型为 `String` 时，收到的是上面那两条消息。改成 `Category` 以后，系统消息没变，用户消息末尾却多了一段格式要求。把这段话翻译成中文，大意如下。

```text
用户留言：发票抬头写错了，能重开吗？

请严格从下面的枚举值中选择一个回答。
AFTER_SALES
INVOICE
OTHER
```

这段要求是 [EnumOutputParser](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/output/EnumOutputParser.java#L28-L78) 根据枚举类型生成的。以后业务上要把物流问题单独分出去，多加一个 `SHIPPING`，这份候选列表也会跟着变。

不过，模型光看枚举名能分清“快递把耳机摔坏了，帮我换一副”该找谁吗？物流和售后都沾点边。如果商城按用户希望解决的问题分流，要求换货就归售后，这条分类规则还得告诉模型。

### 支持 JSON Schema 的模型也要追加这段提示词吗？

不一定。假设我们把模型的 JSON Schema 能力打开，还是调用同一个返回 `Category` 的方法。这次再检查 `UserMessage`，刚才那几个枚举值不见了。

这次格式要求放在了 `ChatRequest` 的 `responseFormat` 里。在这个例子里，LangChain4j 生成了一个 JSON 对象的 Schema，其中有个必填字段 `value`，可选值就是上面的三个枚举常量。符合这个要求的一份回答如下。

```json
{ "value": "INVOICE" }
```

LangChain4j 会根据模型声明的能力和方法的返回类型[决定怎样构造请求](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/DefaultAiServices.java#L430-L448)。模型支持并启用了这项能力，框架也能为返回类型生成相应的 Schema，就可以把格式要求单独放进请求参数。否则，像上面的枚举，就可以通过提示词告诉模型怎么回答。

![JSON 语法、字段类型和生成时的约束分别起什么作用](https://oss.javaguide.cn/github/javaguide/ai/llm/structured-output-function-calling-three-layer-constraint.webp)

能返回合法的 JSON，和一定能返回包含 `value` 的对象，还有一段距离。具体可以看[《结构化输出与 Function Calling》](../llm-basis/structured-output-function-calling.md#生成阶段的三层约束对比)。

### 模型回答“发票”，能转换成 INVOICE 吗？

不能。默认解析器能把 `invoice` 识别为 `INVOICE`，却不会自动把“发票”翻译成枚举常量名。

我们让模拟模型返回几种不同的内容，看看同一个 `classify` 方法能拿到什么。前几行采用文本方式，最后一行采用上面的 JSON Schema。

| 模型返回的内容        | 解析结果  |
| --------------------- | --------- |
| `INVOICE`             | `INVOICE` |
| `invoice`             | `INVOICE` |
| 发票                  | 解析失败  |
| 应该转到 INVOICE      | 解析失败  |
| `OTHER`               | `OTHER`   |
| `{"value":"INVOICE"}` | `INVOICE` |

LangChain4j 的枚举解析器按枚举常量名匹配，比较时忽略大小写。所以，小写 `invoice` 在这里能通过。如果我们直接用 `Category.valueOf("invoice")` 做转换，Java 则会抛出 `IllegalArgumentException`。

**那“发票”为什么连 `OTHER` 都没匹配上？**

`OTHER` 也是一个得由模型明确选出来的分类。解析器找不到匹配的常量时，会抛出 `OutputParsingException`。如果调用方把这个异常统一处理成 `OTHER`，以后看到“其他”类别的工单突然多了，就很难分辨是用户问了很多新问题，还是模型换了一种回答格式。

**那模型返回了合法的枚举值，工单就一定分对了吗？** 比如用户说“耳机左边没声音了，能换吗？另外，发票抬头也写错了，怎么改？”

模型返回 `AFTER_SALES`，解析能通过，换货也确实归售后管。可 `Category classify(String text)` 只允许返回一个分类，发票问题就漏掉了。两件事都得处理时，还得考虑让接口返回多个分类，以及[拿到多个诉求后怎么安排后续任务](./spring-ai-alibaba.md#多个-agent-是怎么协作的)。

## AI Services 怎么记住前面的对话？

用户问完订单 A 的发票怎么改，接着问“那另一单呢？”

如果前面只提过 A，把全部聊天记录发给模型，它也不知道“另一单”是哪一单。用户先前说过“我有两笔订单 A 和 B”，这段历史才帮得上忙。

### 每个会话都要创建一个 AI Service 吗？

不用。假设我们给客服定义了下面这个接口。

```java
interface Support {

    String reply(
        @MemoryId String id,
        @UserMessage String text
    );
}
```

和前面的 `@V` 不同，`@MemoryId` 标记的参数可以用来找这次对话的记忆。配置 `chatMemoryProvider` 以后，第一次遇到某个 ID，框架可以通过它创建一份 `ChatMemory`。后续再用这个 ID 调用方法，就能取回相应的记忆。

```java
Support support = AiServices.builder(Support.class)
    .chatModel(model)
    .chatMemoryProvider(id ->
        MessageWindowChatMemory.withMaxMessages(12))
    .build();
```

假设同一个用户同时开了两个客服窗口，左边在问订单 A 的发票，右边在问订单 B 的换货。你会直接把用户 ID 当成这里的 `id` 吗？

如果这么做，两个窗口就会共用一份记忆。右边刚问完换货，左边接着问“那需要提供什么材料”，模型完全有可能告诉他要上传耳机的故障照片。想让两个窗口各聊各的，可以给每次会话分配独立的 ID，并在服务端校验这个会话归谁所有。

![同一用户的两个窗口用用户 ID 时共用一份记忆，分别用会话 ID 时各自保留发票和换货记录](./images/langchain4j/chat-memory-identity.svg)

还有两个细节值得注意。

- 给 `chatMemory(...)` 直接传一个记忆实例，使用的是一份共享记忆。配置了 `chatMemoryProvider`，方法却没用 `@MemoryId` 指定 ID，默认会用 `"default"`。同一个方法的不同调用仍然可能共用记忆。
- 给不同会话分配 ID 解决了记忆隔离问题。同一个会话里，用户上一条消息还没处理完，又发来一条，AI Services [不会自动把两次调用排好队](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/AiServices.java#L87-L110)。假如后一条消息依赖上一条的回答，应用可以按会话串行处理。

### 最多保留 12 条消息，能记住 6 轮问答吗？

先不算系统消息。假如用户问一句，模型直接答一句，一轮占两条消息，12 条刚好能放 6 轮。要是每次回答前都得查一次订单呢？

![暂不计系统消息，普通问答每轮占 2 条消息，每轮查一次订单还要记录工具请求和结果，12 条消息只能放下 3 轮这样的问答](https://oss.javaguide.cn/projects/shared/message-window-tool-rounds.webp)

用户在聊天窗口里看到的还是一问一答。翻一下会话记忆，提问和回答之间还多了两条消息。一条是模型发出的查单请求，另一条是工具返回的查询结果。这样一轮就占了 4 条消息，**12 条只能放下 3 轮**。如果窗口里还有系统消息，它也要占位置。

[MessageWindowChatMemory](https://docs.langchain4j.dev/tutorials/chat-memory/) 按消息条数管理窗口，超出限制就要淘汰旧消息。如果某条模型消息因为窗口限制被移除了，和它配对的工具结果也得一起处理。否则，模型只看到工具返回“已开票”，连当时查的是哪笔订单都不知道了。

一条消息里可以只有“好的”，也可以有好几页发票说明。如果更关心这些内容占用多少 Token，可以用 `TokenWindowChatMemory`，配合 Token 估算器管理窗口。要让用户在页面上翻到几个月前的对话，还得另外保留[聊天记录](../agent/agent-memory.md)。

## RAG 和工具调用是怎么配合的？

还是订单 A 的发票。电子发票和纸质发票的更正流程不同，客服得从知识库查更正规定，再从发票服务查出 A 开的是哪种发票。我们看看这两份信息分别在什么时候交给模型。

### 检索到的文档放在哪里？

采用默认的内容注入方式，检索到的文档片段会加进用户消息。给 AI Service 配置 `ContentRetriever`，就可以根据问题检索相关资料。要是还需要根据历史消息改写问题、从多个知识库检索、对结果重新排序，可以进一步配置 [RetrievalAugmentor](https://docs.langchain4j.dev/tutorials/rag/)。

假设检索到了电子发票和纸质发票的更正规定，第一次调用模型时，模型就能同时看到用户的问题和这两段规定。

**用户下一次问“那另一单呢”，上次查到的规定还在吗？**

如果同时配了会话记忆，LangChain4j 1.25.0 的 AI Services 默认会把增强后的用户消息存进记忆。只要这条消息还在窗口里，再次调用时就可能把上次检索到的材料也带上。

假设上一轮查到的发票更正规定是 V1，后来商城把规定更新到了 V2。这次明明检索到了 V2，模型怎么还在引用 V1？

![知识库更新为 V2 后，上一轮用户消息仍可能保留 V1，本次调用模型时两个版本可能一起出现](https://oss.javaguide.cn/github/javaguide/ai/framework/retrieved-content-in-memory.webp)

第一次提问后，图里蓝色的 V1 就有了两份。知识库里的那份换成了 V2，会话记忆里的那份还在。排查时可以翻一翻上一轮的 `UserMessage`，看看旧规定是不是跟着历史消息一起发给了模型。

把 [`storeRetrievedContentInChatMemory`](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/AiServices.java#L1699-L1718) 设成 `false`，当前请求仍然能用上检索结果，写入记忆的则是原来的用户消息。这个开关只影响之后写进去的消息。已经存下来的 V1 还可能出现在旧的用户消息或模型回答里。用 Spring AI 的同学可以对照一下[检索和会话记忆的执行顺序](./spring-ai.md#把检索移到工具循环外-旧规定怎么也跟着回来了)。

### 工具执行完，还要再检索一次吗？

在这里，AI Services 只在进入工具调用循环前做一次检索增强。工具执行完，框架把结果加到已有的消息里，再交给模型。

把查询发票的 Java 方法标上 `@Tool`，再把包含这个方法的对象注册给 AI Services，框架就能把工具的名称、用途和参数要求交给模型。

假设模型在第一轮要求查订单 A 的发票，工具查到的是电子发票，第二轮模型直接回答。我们把这次 `reply` 调用拆开来看。

| 执行阶段       | 发生了什么？                         |
| -------------- | ------------------------------------ |
| 检索增强       | 把两类发票的更正规定补充到用户消息里 |
| 第一次调用模型 | 模型要求查询订单 A 的发票类型        |
| 执行工具       | 程序校验权限，查到 A 开的是电子发票  |
| 第二次调用模型 | 模型根据电子发票的更正规定回答用户   |

这次我们只调用了 1 次 `support.reply`，**检索增强执行了 1 次，模型调用了 2 次**。

看一下同步调用的顺序就明白了。代理先对用户消息做[检索增强](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/DefaultAiServices.java#L812-L863)，再进入[工具调用循环](https://docs.langchain4j.dev/tutorials/tools/)。

模型返回的 `AiMessage` 里包含一个 `ToolExecutionRequest`，说明要调哪个工具、查哪笔订单。程序查到结果以后，把它包装成 `ToolExecutionResultMessage`。把这两条消息追加到原来的消息列表里，就可以继续调用模型了。第一轮检索到的材料还在。

假设第一次检索只找到了纸质发票的规定，等查完订单才知道用户开的是电子发票，怎么办？可以把按发票类型查询规定也做成工具，让模型接着查。如果每次都必须根据票种查对应的规定，直接由程序先查票种，再按票种检索就行了。

这里说的一次检索增强，内部完全可能查询多个知识库。排查耗时时，`RetrievalAugmentor` 执行了几次和检索接口收到了几次请求，要分开统计。

再看 [Spring AI 里两次检索的例子](./spring-ai.md#为什么用户只问了一次-向量库却查了两次)。同样是调两次模型、执行一次工具，那里的检索 Advisor 默认在工具循环里，每次调用模型前都要经过它。这里的检索增强在进入循环前就做完了。

## 接口调用抛异常，工具执行成功了吗？

**光看异常判断不了。** 如果工具已经执行完，代理却在解析最后一条模型回复时出错，调用方同样会收到异常。排查时，先把工具的执行记录和接口返回值分开看。

如果客服只返回一个 `String`，调用方能看到回答，却不容易知道它参考了哪些资料、查了哪些订单。把前面的返回类型换成 `Result<String>`，就可以在一次成功的调用里拿到更多信息。

- `content()` 是最终回答。
- `sources()` 可以查看这次检索增强返回的资料。
- `toolExecutions()` 可以查看工具调用及执行结果。
- `tokenUsage()` 可以查看模型返回的 Token 用量统计。

`sources()` 里同时有电子发票和纸质发票的规定，模型仍然可能套错条款。要判断回答有没有依据，还得把结论和原文逐条核对。这一点和 [LlamaIndex 的 `source_nodes`](./llamaindex.md#拿到-source-nodes-就能证明回答有依据吗) 很像。

**如果把分类方法改成返回 `Result<Category>`，模型回答“发票”，能不能先拿到 Result，再看看哪里出错了？**

拿不到。看一下[封装返回值的代码](https://github.com/langchain4j/langchain4j/blob/1.25.0/langchain4j/src/main/java/dev/langchain4j/service/DefaultAiServices.java#L2045-L2058)，代理先把最终回复解析成 `Category`，再把它和工具记录等信息一起放到 `Result` 里。第一步就抛了 `OutputParsingException`，调用方收不到这个返回对象。

给返回 `Result<Category>` 的分类接口注册一个查单工具，用模拟模型做个简单的验证。第一轮让它要求查订单，第二轮固定回答“发票”。调用方捕获到解析异常时，查询方法上的计数器已经是 1 了。

这里还得分清几种失败。

- 调用模型时请求超时，重试后仍然失败，调用方要处理模型调用异常。
- 工具里的 Java 方法抛出异常，可以通过 `toolExecutionErrorHandler` 决定是让调用失败，还是把处理过的错误信息交给模型继续回答。比如发票服务暂时不可用，就不能返回“未开票”。
- 模型正常返回了内容，最后转换成 Java 对象时失败，得检查原始回复和返回类型的要求。

如果工具只是查订单，重调一次会多查一遍。假如另一个 AI Service 用工具提交发票重开申请，再把模型的回答转换成 Java 对象，解析异常发生时，申请可能已经提交成功了。直接重试整个方法，就有可能多提交一份申请。可以先用业务申请编号核对处理结果，并由发票服务保证重复提交时不会多建一张单。

## LangChain4j 和 Spring AI 怎么选？

假设项目里有好几个地方要给客服留言分类，我希望调用方只需要关心 `Category classify(String text)`，提示词和输出转换都放在这个接口背后。这样的需求，LangChain4j 的 AI Services 用起来很方便。

如果项目本来就在用 Spring Boot，每次请求要根据入口选择不同的模型、工具和检索策略，我会看看 [Spring AI 的 ChatClient](./spring-ai.md#chatclient-和-chatmodel-有什么区别)。借助它的链式 API 和 Advisor，可以在组织请求时决定这次加上哪些处理。

LangChain4j 也能在 Spring Boot 里用，Spring AI 的 `ChatClient` 同样可以封装到一个 Java 服务里。比较这两种写法时，可以拿一个已有的业务方法试试。哪些信息在声明接口时就能确定，哪些信息每次请求都要变？再看看用哪种写法更容易读懂、排查问题。

## 总结

同一个 `classify` 方法，返回类型从 `String` 换成 `Category`，模型收到的请求也跟着变了。原因在于 **AI Services 的代理在调用模型之前就能读到方法声明**。它根据注解和实参组装消息，用返回类型约束输出，最后再把回复解析成 Java 对象。

一次接口调用里还可能发生检索和工具调用。遇到 `OutputParsingException`，能确定的是最后的回复没能按要求解析。要不要重试整个方法，得先弄清楚前面的工具执行到了哪一步。
