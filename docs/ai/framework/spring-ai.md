---
title: Spring AI 核心概念与工作原理
description: 从 Spring 生态中的接口抽象讲起，介绍 Spring AI 如何通过 ChatModel 适配不同厂商的模型，ChatClient 和 Advisor 如何组织请求、执行工具、接入 RAG 和管理会话记忆。
category: AI 应用开发
tag:
  - Spring AI
  - Java AI
  - RAG
head:
  - - meta
    - name: keywords
      content: Spring AI,ChatClient,ChatModel,Advisor,Tool Calling,ChatMemory,Session Memory,VectorStore,RAG,Spring AI Alibaba,LangChain4j,LangChain
---

用过 Spring Data 的同学应该对 `findById`、`save` 这两个方法比较熟悉。它们都定义在 [`CrudRepository` 接口](https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html)里。至于根据 ID 查一条记录时，底层具体怎么查，得看用的是哪种数据存储和相应的实现。

假如我们要在 Spring Boot 项目里接入几家厂商的大模型，能不能也用一套接口来调用它们呢？

## 什么是 Spring AI？

**[Spring AI](https://docs.spring.io/spring-ai/reference/index.html) 是 Spring 生态中用于开发 AI 应用的框架。** 拿聊天模型来说，各家 API 接收的参数和返回的消息格式有差别，Spring AI 把它们封装在 `ChatModel` 接口的不同实现里。业务代码可以用同一种方式发送消息、获取回答。

除了模型调用，Spring AI 还提供了工具调用、向量存储、检索增强和会话记忆等组件。

同一个项目里经常能看到 Spring Boot、模型厂商的 SDK 和 Spring AI。拿一次聊天请求来说，三者各有分工。

- **Spring Boot** 负责应用的自动配置。以聊天模型为例，引入相应的 Starter 并提供必要配置后，可以在业务代码中注入 [`ChatClient.Builder`](https://docs.spring.io/spring-ai/reference/chatclient/basics.html)。
- **模型厂商的 SDK** 封装了调用自家模型 API 的细节。部分 Spring AI 模型适配器底层就使用了厂商的 SDK。
- **Spring AI** 提供 `ChatModel` 等接口来适配不同模型。业务代码可以通过 `ChatClient` 组织消息、指定工具、配置检索和记忆。

**Spring AI 和 Spring AI Alibaba 有什么关系？** [Spring AI Alibaba](https://github.com/alibaba/spring-ai-alibaba) 构建在 Spring AI 之上，提供了 Agent Framework 和 Graph 等能力。给模型提供一个查订单的工具，用 Spring AI 就可以了。需要把资料收集、并行审核、等待补充凭证等环节编排成图时，可以再了解 [Spring AI Alibaba 的图编排机制](./spring-ai-alibaba.md)。两个项目有各自的版本号，选依赖时要看对应关系。

> 下文以 Spring AI 2.1.1 为例。维护 1.x 项目时要留意工具调用循环的变化，使用过 `ChatMemory` 的同学还要留意 2.1 引入的会话记忆 API。

## Spring AI 在这次请求里负责什么？

假设商城客服收到了这样一个问题。

> 我上周买的耳机一直没拆封，现在还能退吗？

我们已经通过 `ChatClient.Builder` 创建了 `chatClient`。先不加检索、记忆和工具，看看怎么把用户的问题 `question` 发给模型。

```java
String answer = chatClient
    .prompt()
    .user(question)
    .call()
    .content();
```

**执行到哪一行才会调用大模型呢？**

在这个例子中，`call()` 指定同步调用，执行到 `content()` 才会发起调用并获取回答。具体见 [ChatClient 的返回值说明](https://docs.spring.io/spring-ai/reference/chatclient/responses.html)。

### ChatClient 和 ChatModel 有什么区别？

如果只想把一个 Prompt 发给聊天模型，直接调用 `chatModel.call(prompt)` 就可以了。这个方法接收一个 `Prompt`，返回一个 `ChatResponse`。

前面 `ChatClient` 的 `call()` 还要接着调 `content()`，这里的 `ChatModel.call(prompt)` 却已经拿到响应了。**两个方法名字一样，所在的接口和返回值都不同。**

| 组件           | 在这次问答中做了什么                                                    |
| -------------- | ----------------------------------------------------------------------- |
| `Prompt`       | 把系统消息、用户问题等消息和模型调用选项放在一起                        |
| `ChatModel`    | 由具体实现把 Prompt 转成相应厂商的请求，再把返回结果转成 `ChatResponse` |
| `ChatResponse` | 包含模型生成的结果和响应元数据，结果中可能有文本，也可能有工具调用请求  |
| `ChatClient`   | 在调用模型前后组织消息、执行 Advisor，并按调用方需要的形式返回结果      |

举个例子，所有售后问题都要带上商城的客服规则，用户追问时还要补上之前的对话。如果每个 Service 都直接调 [ChatModel](https://docs.spring.io/spring-ai/reference/models/chat.html)，这些消息就得由应用自己组织。使用 `ChatClient`，可以配置默认的系统消息，再通过 Advisor 统一处理会话记忆。

假设补上历史消息后，模型就能直接回答这次追问。顺着请求和响应各走一遍，你会发现，同一组 Advisor 在来回两个方向上的执行顺序刚好相反。

![ChatClient 通过 Advisor 链把请求交给 ChatModel，模型响应沿相反方向返回，最终由 content() 提取文本](./images/spring-ai/chat-client-round-trip.svg)

### 除了字符串，还能返回什么？

只想把回答展示给用户，用 `content()` 即可。想知道模型报告的 Token 用量或停止原因，可以改用 `chatResponse()`。如果还需要按用户意图把问题分给不同的客服，就可以考虑结构化输出。

假设我们想把咨询退货条件和提交退货申请的用户区分开，其他问题先归到 `OTHER`。

```java
enum Intent {
    ASK_POLICY,
    APPLY_RETURN,
    OTHER
}

record Label(Intent type) {}

var result = chatClient
    .prompt()
    .system("区分咨询与申请")
    .user(question)
    .call()
    .entity(Label.class);
```

`entity()` 怎么知道要返回什么样的 JSON 呢？

默认情况下，Spring AI 根据目标类型生成格式说明，连同问题一起发给模型，再把模型返回的文本转换成 Java 对象。模型可能漏字段，也可能多说几句，导致转换失败。模型和适配器支持时，可以用 `useProviderStructuredOutput()` 让供应商按 Schema 约束输出。还可以启用 `validateSchema()`，校验失败时带上错误信息重新请求模型。两种方式可以组合使用，详见 [Spring AI 结构化输出](https://docs.spring.io/spring-ai/reference/structured-output/index.html)。

如果启用了校验重试，一次 `entity()` 就可能对应多次模型请求。校验通过，能说明这次分类分对了吗？

假如模型把“我上周买的耳机还能退吗”分成了 `APPLY_RETURN`，这个值完全符合 `Intent` 的定义，校验照样能通过。但用户只问了“还能退吗”，怎么就给人家提交了退货申请呢？**字段类型正确、意图识别正确和用户确认操作，是三件不同的事。**

用 [LangChain4j 把回答解析成枚举](./langchain4j.md#模型回答-发票-能转换成-invoice-吗)，或者在 [LangChain 里用 Pydantic 校验结果](./langchain.md#结构化输出能保证模型答对吗)，同样会碰到这个问题。

## Advisor 是什么？

Spring AI 的 [Advisor](https://docs.spring.io/spring-ai/reference/advisors/index.html) 可以在请求发给模型之前补充消息，在拿到回答之后保存记录。多个 Advisor 串成一条链，每个 Advisor 都能决定是否继续调用下一个。

这和 Servlet Filter 很像。Filter 调用 `chain.doFilter()`，等下游处理完返回，还可以处理响应。Advisor 也可以直接返回结果，或者多次调用后面的 Advisor。

### Advisor 顺序为什么会影响结果？

**`getOrder()` 越小，越早处理请求，越晚处理响应。** 如果 B 检索时需要 A 补充的消息，A 就得排在 B 前面。

假设有 A、B 两个 Advisor，A 的 `getOrder()` 返回 10，B 返回 20。两者都把请求往下传，模型只调用一次，执行顺序就是下面这样。

```text
A 处理请求
  → B 处理请求
    → 调用模型
  ← B 处理响应
← A 处理响应
```

把 A 和 B 换成读取历史消息和检索政策，就能看出顺序的重要性了。

用户第一句说“我买的是入耳式耳机”，第二句问“拆封了还能退吗”。如果先拿第二句话检索，再补上第一轮对话，模型最后虽然知道用户买了什么，检索出来的却可能是手机的退货政策。

**把记忆 Advisor 放到检索 Advisor 前面就行了吗？** 假设记忆 Advisor 已经补上了第一轮对话。下面两种写法，检索器实际拿到的查询词一样吗？

![只取最后一句时查询里没有商品名，结合历史改写后，查询里多了入耳式耳机这个条件](https://oss.javaguide.cn/github/javaguide/ai/framework/history-query-rewrite.webp)

左边的检索组件只取最后一条用户消息，调整顺序后查的还是“拆封了还能退吗”。右边先结合历史消息，把问题改写为“入耳式耳机拆封后的退货条件”。排查时，可以先看**实际送去检索的那句话**里有没有商品名。

### 政策检索怎么接入？

如果采用向量检索，先把退货规定切成片段，连同对应的向量等信息存入向量库。Spring AI 用 `EmbeddingModel` 表示把文本等输入转换成向量的模型，用 `VectorStore` 提供文档写入、相似度检索等操作。具体原理可以看 [RAG 基础概念](../rag/rag-basis.md)。

![建索引时将原文分块并向量化，回答问题时检索相关片段交给模型](https://oss.javaguide.cn/github/javaguide/ai/rag/rag-index-and-retrieval-explainer.webp)

把检索到的退货规定补充到模型请求里，常用的 Advisor 有两个。

- **`QuestionAnswerAdvisor`** 根据用户问题从 `VectorStore` 检索相关文档，把查到的内容补充到发给模型的消息里。
- **`RetrievalAugmentationAdvisor`** 可以分别配置查询转换、文档检索和上下文补充等步骤。比如上面那个问题，需要结合前文改写检索词，就可以在检索前加上查询转换的步骤。

假设商城同时经营自营店和第三方店铺，两家店对耳机的退货规定不一样。只搜“耳机退货”，相似度最高的条款可能来自另一家店。应用还要根据订单确定店铺、商品类型和适用的政策版本，限定检索范围。

## 工具调用是怎么实现的？

用户只说了“上周买的”。如果退货期限从签收时算起，模型读完规定，还得知道这笔订单是哪天签收的。我们可以把 `OrderService` 里的查单方法封装成工具。

假设 `orderTools` 对象有一个用 `@Tool` 标注的 `getOrder` 方法。可以通过 `.tools(orderTools)` 把它提供给当前请求。这里单独看工具调用，先不加检索。

```java
String answer = chatClient
    .prompt()
    .user("订单 A 签收几天？")
    .tools(orderTools)
    .call()
    .content();
```

### 工具调用是不是模型直接操作数据库？

**不会。** 发给模型的是工具名称、用途和参数说明。模型选中 `getOrder`，返回工具名和订单编号。具体执行哪个 Java 方法，由应用这边处理。

在 Spring AI 2.x 中，`ChatClient` 默认注册的 `ToolCallingAdvisor` 负责组织[工具调用循环](https://docs.spring.io/spring-ai/reference/tools/loop.html)。`ToolCallingManager` 查找对应的 `ToolCallback`，通过它执行查询。默认情况下，工具结果会交回模型，模型可以生成回答，也可以继续请求调用工具。

订单号可以从用户问题里提取，当前用户的身份怎么传呢？如果把 `userId` 也交给模型填，订单服务又直接相信这个值，用户就有可能查到别人的订单。

Spring AI 提供了 [ToolContext](https://docs.spring.io/spring-ai/reference/tools/reference.html)。服务端从登录态取得用户身份，放在工具执行时使用的上下文里。这些数据不会作为工具参数发给模型。Python 的 LangChain 也可以把身份放在运行时上下文里，由工具通过 [`runtime.context`](https://docs.langchain.com/oss/python/langchain/tools) 读取。两种写法都要在查询时检查当前用户能不能查看订单 A。

### 直接调用 ChatModel 也会执行工具吗？

在 Spring AI 2.x 中，直接调用 [ChatModel](https://docs.spring.io/spring-ai/reference/tools/chatmodel.html) 拿到工具调用请求后，需要由调用方继续处理。维护 1.x 项目时要注意，原来放在各个 `ChatModel` 实现里的工具调用循环，在 2.x 中交给了 `ChatClient` 的 Advisor。

订单详情页已经选定了订单，每次判断退货资格都得查签收时间，后端直接调用 `orderService` 就能省掉一次模型调用。换成首页的通用客服，用户可能只想了解退货政策，这时候再让模型按需选择工具。

## 为什么用户只问了一次，向量库却查了两次？

在这个例子中，检索 Advisor 默认排在工具调用 Advisor 后面。程序把查单结果交回模型时，又走了一遍检索逻辑，所以向量库也查了两次。

还是判断耳机能不能退。我们给 `ChatClient` 提供一个查签收时间的工具，用 `QuestionAnswerAdvisor` 检索退货规定，两个 Advisor 都用默认顺序。先不考虑缓存、重试和查询改写。一次问答可能留下这样一组调用记录。

| 调用了什么         | 调用次数 |
| ------------------ | -------- |
| 客服接口           | 1 次     |
| 大模型             | 2 次     |
| 订单查询接口       | 1 次     |
| 向量数据库检索接口 | 2 次     |

第一次调用模型，模型要求查订单。拿到订单数据后，再调一次模型生成回答。把两个 Advisor 的执行顺序展开，就能看到这两次检索分别发生在哪儿了。

```text
ChatClient
└─ ToolCallingAdvisor
   ├─ 第一轮
   │  ├─ 检索退货政策
   │  └─ 模型要求查订单
   ├─ 执行订单查询工具
   └─ 第二轮（带上查到的订单）
      ├─ 再次检索退货政策
      └─ 模型给出回答
```

`ToolCallingAdvisor` 拿到工具执行结果后，会再调用一次排在它后面的 Advisor。**检索 Advisor 恰好排在它后面，所以也跟着执行了两次。**

如果你去看这两个 Advisor 的默认顺序值，会发现检索 Advisor 是 0，`ToolCallingAdvisor` 是 `Ordered.HIGHEST_PRECEDENCE + 300`。0 怎么还排在后面？

这里加 300 的起点是 `Integer.MIN_VALUE`。加完还是一个很小的负数，自然排在 0 前面。两种常用检索 Advisor 默认都在工具循环内，详见 [Spring AI 的 RAG 文档](https://docs.spring.io/spring-ai/reference/rag/index.html)。

那把检索 Advisor 的顺序值设得比 `ToolCallingAdvisor.DEFAULT_ORDER` 小，放到工具循环外，检索一次不就行了？

![模型调用两轮时，放在工具循环内的检索执行两次，放在循环外的检索只执行一次](./images/spring-ai/advisor-retrieval-loop.svg)

这取决于**第二次检索时，查询条件有没有变化**。

- 用户已经选好商品，店铺和政策版本都已确定，两轮需要的条款一样，可以考虑把检索放到循环外。
- 第一次只知道用户买了耳机，查完订单才知道是哪家店。此时更合适的做法可能是先查订单，再按店铺检索。即使保留两次检索，也得让第二次检索用上新查到的店铺信息。

模型能看到工具返回的店铺信息，检索器用的店铺过滤条件却还得由应用生成。排查时要看第二次检索到底用了哪些条件。

对照一下 [LangChain4j 的同步 AI Services 调用](./langchain4j.md#工具执行完-还要再检索一次吗)。同样是查一次订单、调两次模型，代理在进入工具循环前就把资料补到了用户消息里，所以只做了一次检索增强。

## ChatMemory 能当完整聊天记录吗？

不能。比如会话窗口只保留最近 10 条消息，更早的消息已经被淘汰了，用户往上翻时还想看到它们。

原来的 `ChatMemory` 负责选择后续模型调用需要保留的消息，`ChatMemoryRepository` 负责存取这些消息。要让用户翻看完整的聊天记录，应用还得另外保存。

从 Spring AI 2.1.0 开始，[`ChatMemory` 和 `MessageChatMemoryAdvisor` 等已标记为弃用](https://docs.spring.io/spring-ai/reference/memory/chat-memory.html)，计划在 3.0.0 移除。新项目可以了解一下 Session Memory。它用事件日志保存会话，再从中选出本轮要发给模型的内容。使用 JDBC 存储的老项目迁移时要注意，新组件不会自动读取旧表里的聊天记录，详见[迁移说明](https://docs.spring.io/spring-ai/reference/upgrading/session-memory.html)。

**刚才查到的订单，下一轮对话还能读到吗？**

还得看记忆组件放在工具循环的什么位置。沿用前面两次模型调用、一次查单的例子，比较两种配置各自的默认顺序。

- 旧的 `MessageChatMemoryAdvisor` 默认在**工具循环外**，只看到用户的提问和最终回复。也可以调整到循环内，这时还要看所用的存储能否保存工具消息。
- 新的 [SessionAdvisors](https://docs.spring.io/spring-ai/reference/memory/session/chat-client.html) 把工作分给了两个 Advisor。`SessionTurnAdvisor` 在**工具循环外**，负责整轮会话的开始和收尾。`SessionMemoryAdvisor` 在**工具循环内**，每次调用模型时都会读取会话内容、记录消息，中间的工具请求和结果也能保存下来。

假设订单接口返回了签收时间和快递公司，模型最后只答了一句“已经签收两天了”。用户接着问“哪家快递送的”，这时得看上轮的哪条消息？

![按默认顺序，MessageChatMemoryAdvisor 只记录用户提问和最终回复，SessionMemoryAdvisor 还能记录查单请求和包含快递公司的工具结果](./images/spring-ai/session-memory-messages.svg)

快递公司的名字只出现在工具结果里。按旧组件的默认顺序，上次回答时模型明明看到了这个名字，这次从记忆里读出来的却只有一问一答。

如果连“已经签收两天了”这句回答也找不到，先检查两次请求用的是不是同一个会话 ID。会话 ID 用来定位对话，服务端仍要校验当前用户能否访问这段对话。

即使上次的工具结果还在，用户问“我的退货申请现在通过了吗”，也应该重新查售后系统。昨天保存的“审核中”回答不了今天的进度。

### 把检索移到工具循环外，旧规定怎么也跟着回来了？

假设昨天的退货规定是签收后 7 天内可以申请，今天商城把期限延长到了 15 天。知识库里只剩下新版，为什么这次发给模型的消息里，两版规定都有？

我们把 `QuestionAnswerAdvisor` 和前面介绍的 `SessionAdvisors` 放在一起，只看第一轮调用模型时，`SessionMemoryAdvisor` 读到的是哪条用户消息。

| 检索 Advisor 的顺序                     | 先执行哪一个？     | 记忆组件读到的用户消息 |
| --------------------------------------- | ------------------ | ---------------------- |
| 默认值 0                                | 先读取会话，再检索 | 用户原来的问题         |
| `ToolCallingAdvisor.DEFAULT_ORDER - 50` | 先检索，再读取会话 | 补充了退货规定的问题   |

`SessionMemoryAdvisor` 的默认顺序是 `Ordered.HIGHEST_PRECEDENCE + 1000`。把[检索提前到工具循环外](https://docs.spring.io/spring-ai/reference/rag/index.html)，检索 Advisor 也就排到了记忆组件前面。只要记忆组件照常保存这条用户消息，昨天查到的规定就可能随历史消息一起回来。今天替换知识库里的原文，改不了昨天存下来的消息。

[LangChain4j 里也有类似的情况](./langchain4j.md#检索到的文档放在哪里)。排查时除了看今天检索到了什么，还可以翻翻昨天存下来的用户消息和模型回复，看看旧规定是从哪儿带进来的。

## 流式回答和任务完成有什么区别？

`chatClient.prompt().user(question).stream().content()` 返回的是 `Flux<String>`。应用可以把陆续收到的文本发给页面。普通文本可以边生成边显示，如果要把整段 JSON 转成 Java 对象，得先收齐内容，再做转换和校验。

**换成 `stream()`，查订单的方法也会变成非阻塞的吗？** 不会。按照 [ChatClient 的实现说明](https://docs.spring.io/spring-ai/reference/chatclient/index.html)，流式调用中执行阻塞工具时，Spring AI 会把这部分工作安排到 Reactor 的 `boundedElastic` 调度器。订单接口要等两秒才能返回，依赖这个结果的回答还是得等。

还有一种情况，页面已经显示“正在提交退货申请”，用户随后关掉了页面。申请到底提交成功没有？要按申请编号查业务记录。对于需要后台继续执行的长任务，可以把任务编号交给客户端，后续查询进度，具体见 [AI 应用系统设计](../system-design/ai-application-architecture.md#同步、流式、异步三种交互模式怎么选)。

## 回答出错时，先看哪些记录？

假设助手把不支持退货的订单回答成了“可以退”，只看这句话，很难知道错在哪里。可以沿着这次请求往前查。

- 订单查询返回的是下单时间还是签收时间？是否查到了用户选中的那笔订单？
- 两次检索分别用了什么查询词、店铺和政策版本？送给模型的条款是哪一份？
- 如果订单和条款都对，业务系统的资格判断是什么？模型解释的时候有没有漏掉例外条件？

[Spring AI 的可观测性组件](https://docs.spring.io/spring-ai/reference/observability/index.html)可以记录 `ChatClient`、Advisor、模型和向量存储等操作。默认情况下，Prompt、回答正文、工具参数和结果不会随观测数据一起导出。排查上面的问题时，应用可以另外记录脱敏后的订单标识、政策编号和业务判断结果，再按同一条 [Trace](../system-design/ai-observability.md) 查找。

## Spring AI、LangChain4j 和模型 SDK 怎么选？

只给工单做一次分类，用模型 SDK 就能满足要求，我会先用 SDK。已有 Spring Boot 项目里，问答、摘要、客服等多个入口都要复用消息处理、检索和工具管理，可以考虑 Spring AI。如果希望用 Java 接口声明输入和返回值，让框架生成代理对象，也可以看看 [LangChain4j 的 AI Services](https://docs.langchain4j.dev/tutorials/ai-services/)。

两种框架都能复用现有的 Java 服务，调用方看到的接口差别比较大。具体可以对照 [LangChain4j 如何生成接口代理](./langchain4j.md#没有写实现类-接口的方法是谁执行的)和 [Java、Python 项目的框架选型](./ai-framework-selection.md#java-和-python-项目怎么选框架)。

## 总结

Spring AI 用 `ChatModel` 统一了不同厂商的聊天模型接口。在此基础上，`ChatClient` 通过 Advisor 把历史消息、知识库检索和工具调用组织到一次问答里。

用户只问了一次，向量库却查了两次，原因就藏在 **Advisor 的执行顺序**里。检索 Advisor 放在工具循环里，每轮调用模型前都会经过它。移到循环外，几轮调用就可以复用同一份资料。

调整顺序前，我会先看两件事。查完订单以后，检索条件会不会变？这次查到的条款，会不会跟着用户消息一起存进会话？
