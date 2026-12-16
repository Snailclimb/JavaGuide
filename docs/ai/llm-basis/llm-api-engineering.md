---
title: 大模型 API 调用工程实践：流式输出、重试、限流与结构化返回
description: 系统拆解 AI 应用调用大模型 API 的生产链路，覆盖业务请求、Prompt 组装、模型网关、流式输出、重试、限流、结构化返回、观测与 Java 后端落地。
category: AI 应用开发
head:
  - - meta
    - name: keywords
      content: 大模型 API,LLM API,流式输出,Streaming,SSE,WebSocket,重试,限流,结构化返回,JSON Schema,AI 应用开发
---

假设用户提交问题后等了 8 秒，页面还没有内容，于是刷新重试。此时后端需要判断：旧请求仍在生成，还是已经中断？新请求应订阅旧任务，还是创建一次新的模型调用？如果直接再调一次供应商 API，就可能产生两份结果和两笔费用。

**刷新页面会不会多花一次调用费？** 得看后端能否认出这是同一次提问，以及旧任务有没有继续执行。我们先从一次请求的处理过程说起。

如果你对 Token、上下文窗口等概念还不熟悉，建议先看 [LLM 运行机制](./llm-operation-mechanism.md) 和 [大模型提示词工程](../agent/prompt-engineering.md)。

## 一次生产级 LLM 调用包含哪些阶段？

用户看到“没有返回”，故障却不一定在模型：可能是上下文组装失败，也可能是网关缓冲了增量，或者前端没处理结束事件。排查时需要沿请求经过的系统逐段检查：

```mermaid
flowchart LR
    User["用户请求"]:::client
    App["业务服务"]:::business
    Prompt["Prompt 组装"]:::business
    Gateway["模型网关"]:::gateway
    Provider["供应商 API"]:::external
    Stream["流式事件"]:::infra
    Parser["增量解析"]:::infra
    Sink["前端/落库/观测"]:::success

    User --> App --> Prompt --> Gateway --> Provider --> Stream --> Parser --> Sink

    classDef client fill:#00838F,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef business fill:#E99151,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef gateway fill:#7B68EE,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef external fill:#607D8B,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef infra fill:#9B59B6,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef success fill:#4CA497,color:#FFFFFF,stroke:none,rx:10,ry:10

    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

请求到达业务入口时，先校验身份、租户、套餐、功能权限和请求大小。校验通过后，才把 System Prompt、用户输入、历史消息、RAG 证据、工具 Schema 与输出约束组装成模型输入。Token 预算要针对组装后的内容估算，并给输出留出空间；不够时再裁剪历史、压缩上下文，或选择上下文容量足够的模型。

组装好的请求交给 `LLMGateway` 或共享客户端层。它负责选择供应商、模型和区域，并应用 API Key、限流桶、超时与重试配置。业务模块共用这一层，才能对同一种供应商错误采用一致的处理方式。

供应商可能返回完整响应，也可能通过 SSE、WebSocket 或普通 HTTP 响应体逐步返回。解析层需要识别 delta、finish reason、tool call、usage、拒答和异常中断；结构化结果还要经过 JSON 校验。增量片段和进行中的状态可以持续保存；结束后再汇总用量与成本，确认正常结束并通过结果校验后，才能将回答标记为完整。涉及创建工单等业务操作时，还得根据业务服务的结果判断任务是否成功。

排查时，用 traceId 与 providerRequestId 找到这次请求，再看 TTFT、总耗时、重试次数、429 次数和解析失败率。这样可以区分故障发生在输入准备、供应商调用还是结果处理阶段。

![LLM 网关示意图](https://oss.javaguide.cn/github/javaguide/ai/llm/llm-gateway-overview.png)

## 同步返回和流式返回有什么区别？

比如模型生成一段 800 个 Token 的回答。等这 800 个 Token 全部生成完再返回，用户得一直等着。改成流式输出，收到第一段文字就可以显示了。

这里说的“同步返回”指大家常用的同步调用、一次性取回完整结果的写法。严格来说，**同步和异步描述的是调用方式，流式和非流式描述的是结果怎么返回**。比如你完全可以在后台异步执行一个任务，等任务完成后一次性取回整份报告。

| 对比项               | 一次性返回             | 流式返回                                     |
| -------------------- | ---------------------- | -------------------------------------------- |
| 什么时候可以展示文字 | 收到完整回答后         | 收到第一段可展示的文字后                     |
| 怎么解析 JSON        | 直接解析完整响应       | 先缓存片段或使用增量解析器，完整校验后再使用 |
| 连接中断             | 可能没有收到结果       | 可能已经展示了一部分，还要处理重连和去重     |
| 常见用途             | 短文本分类、后台批处理 | 聊天、长文生成、进度通知                     |

流式输出能让用户更早看到回答。至于整段话生成得快不快、要花多少钱，还得看模型的生成速度和实际用量。

<!-- markdownlint-configure-file {"MD033":{"allowed_elements":["span"]}} -->
<!-- 保留旧版小节的锚点，兼容已分享的链接。 -->

<span id="sse、websocket-和-http-chunked-这三种流式协议怎么选"></span>

## SSE 和 WebSocket 怎么选？HTTP chunked 又是什么？

- **SSE（Server-Sent Events）** 适合服务端持续往浏览器推送内容，比如一段段返回模型生成的文字。浏览器可以通过 `EventSource` 接收 `text/event-stream` 格式的响应。
- **WebSocket** 支持双向通信。比如语音助手一边接收用户上传的音频，一边返回合成的语音，还要处理用户插话，就可以考虑用 WebSocket。

![SSE、WebSocket 与 HTTP chunked 的区别](https://oss.javaguide.cn/github/javaguide/ai/llm/llm-api-engineering-streaming-protocols.webp)

**用了 SSE，还能用 HTTP chunked 吗？** 当然可以！[chunked](https://www.rfc-editor.org/rfc/rfc9112.html#section-7.1) 是 HTTP/1.1 的一种传输编码。服务端可以把 SSE 事件放在响应体里，再分块传输。一个事件可能跨好几个块，一个块里也可能有多个事件。

假设按顺序读到了下面两段文本，`\n` 代表换行符。

```text
第一次读取：data: 订单已
第二次读取：发货\n\ndata: 正在配送\n\n
```

如果每读一次就当成一条完整的消息，第一次只拿到“订单已”，第二次读到的内容里既有第一条的结尾，又有完整的第二条。按 [SSE 事件格式](https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation)解析，才会得到两条完整的消息，“订单已发货”和“正在配送”。

### SSE 协议的事件边界

SSE 通常通过 HTTP 响应承载，媒体类型是 `text/event-stream`，消息格式是一份 UTF-8 文本事件流。每个事件由若干行字段组成，事件之间用**空行**分隔；换行可以是 `\n`、`\r\n` 或单独的 `\r`，所以事件分隔常见写法是 `\n\n` 或 `\r\n\r\n`。

常用字段如下：

| 字段    | 作用                                           |
| ------- | ---------------------------------------------- |
| `data`  | 业务载荷；允许多行 `data:`，客户端会按规范拼接 |
| `event` | 自定义事件名；浏览器默认事件类型是 `message`   |
| `id`    | 事件 ID，可用来标识重连后从哪里继续            |
| `retry` | 建议的重连间隔（毫秒）                         |

**空行才是事件分隔符**。单个换行只是结束当前字段行，不会直接结束事件。服务端手写 `data:` 时如果没有给正文每一行加字段前缀，客户端可能丢掉后续行；额外写入空行还会提前结束事件。Markdown 列表和代码块很容易触发这些情况。

小 G 在[《SpringAI 智能面试平台+RAG 知识库》](https://javaguide.cn/zhuanlan/interview-guide.html)的知识库问答里用的就是 SSE。模型一边生成，浏览器一边展示。

### Spring Boot + Spring AI 的 SSE 写法

Java 侧常见做法是 **`Content-Type: text/event-stream`**，再用响应式流往外推。Spring 提供了 `ServerSentEvent<T>`，避免手写 `data:` 和 `\n\n` 拼串出错：

```java
@GetMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public Flux<ServerSentEvent<String>> stream() {
    return Flux.interval(Duration.ofMillis(500))
        .map(seq -> ServerSentEvent.<String>builder()
            .id(Long.toString(seq))
            .event("token")
            .data("片段-" + seq)
            .retry(Duration.ofSeconds(3))
            .build());
}
```

和大模型对接时，增量源头通常是 SDK 或框架暴露的流式接口。以 Spring AI 为例，`ChatClient` 侧启用流式后拿到 `Flux<String>`，再映射成 SSE 推给前端：

```java
Flux<String> tokens = chatClient.prompt()
    .system(systemPrompt)
    .user(userPrompt)
    .stream()
    .content();
```

上面第一段代码每隔 500 毫秒生成一条模拟消息，会一直发到订阅取消。第二段的 `tokens` 才来自模型接口。这里的变量名容易让人误解，`Flux<String>` 每次发出的是一段文本，不能按收到的字符串个数统计 Token 用量。

### 模型正文包含换行时怎么处理

手写原始 SSE 文本时，每一行正文都要带 `data:` 前缀，空行才表示一个事件结束。浏览器会把同一事件的多行 `data:` 用换行拼起来。

使用 Spring `ServerSentEvent` 和对应的消息编码器时，不要先把正文里的 `\n` 替换成字面量 `\\n`。手工替换会改变业务文本，还要求前端再做一轮容易冲突的反转义。把原始字符串交给编码器即可：

```java
.map(chunk -> ServerSentEvent.<String>builder()
    .event("token")
    .data(chunk)
    .build())
```

如果链路中间要经过自研网关或非 SSE 客户端，可以把每个增量封装成 JSON，例如 `{"sequence":12,"delta":"第一行\n第二行"}`，再由 JSON 编码器处理转义。两种方案都要测试 LF、CRLF、空行、代码块以及断流时的半个事件。

### Nginx 与网关的流式配置

如果后端日志显示每隔几百毫秒就发出一条消息，浏览器却等了几秒才一次收到一批，可以检查 Nginx 或其他网关有没有缓冲响应。

可以只对流式接口关闭响应缓冲。以下面的 Nginx 配置为例。

```nginx
location = /chat/stream {
    proxy_pass http://backend;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 300s;
    proxy_set_header Connection "";
    add_header Cache-Control no-cache;
}
```

这里的 [`proxy_read_timeout 300s`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout) 限制的是 Nginx 两次从上游读取数据之间的等待时间。只要上游持续返回数据，整次响应就可能超过 300 秒。要限制任务的总耗时，应用还得单独设置截止时间。

### 流式异常的四类场景

收到若干 delta 后连接关闭，可能是用户主动取消，也可能是超时或网络中断。这些原因决定了是否保留片段、是否继续生成，以及能否重连补发，需要分别记录。

![流式调用中取消、TTFT 超时、连接断开和客户端重连的处理分支](https://oss.javaguide.cn/github/javaguide/ai/llm/llm-api-engineering-streaming-exceptions.webp)

**用户取消。**

用户点击“停止生成”时，后端应尽量取消上游模型请求，停止解析和后续语音合成，并记录取消状态。已经提交的写操作仍需要查询业务结果。

**刷新页面也要取消任务吗？** 如果生成任务只服务于当前连接，断开后可以取消。如果支持刷新后继续查看生成结果，页面断开时只取消本次订阅，后台任务继续运行。下次连接时，校验用户对任务的访问权限，再按消息 ID 恢复订阅。

**超时。**

超时至少分三层：

- 连接超时：连不上供应商。
- TTFT 超时：连接上了，但迟迟没有第一段可展示的文字。心跳包和开始事件都不算正文。
- 总时长超时：一直有输出，但超过业务可接受时间。

三者要分开记录。TTFT 超时通常指向模型排队、上下文过长或供应商抖动；总时长超时可能只是用户让模型写太长。

**断流。**

连接关闭时，检查已记录的 `finish_reason` 或最后事件状态。缺少正常结束标记，即使已经收到大部分文字，也应记为 `INTERRUPTED`。前端可以保留片段并显示“已中断，可重新生成”，后端则不能把它当作完整答案落库。

**重连。**

`EventSource` 自动重连只能重新建立连接。客户端漏掉的片段能否补发，要看服务端是否保存了事件序号和增量内容；后续还能否继续生成，则要看原供应商调用是否仍在运行。如果供应商侧流已经断开，通常无法从原来的 Token 位置恢复。

更稳的做法是：

- 服务端为每个流式响应生成 `messageId` 和递增 `sequence`。
- 已发送片段写入短期缓存。
- 前端重连时先补发已缓存片段。
- 如果生成已经完成，直接返回完整结果。如果生成中断且无法恢复，标记为已中断，提示用户是否重新生成。

## 哪些错误能重试，哪些不能重试？

决定是否重试之前，除了看错误码，还要考虑两个问题。

1. **请求贵**：失败请求也可能消耗配额，甚至已经消耗了部分 Token。
2. **输出非确定**：即使 Prompt 一样，第二次返回也可能和第一次不同。

![从生成幂等 Key、原子占位、调用模型到退避重试和最终落库的处理流程](https://oss.javaguide.cn/github/javaguide/ai/llm/llm-api-engineering-retry-idempotency.webp)

### 错误类型对照表

| 类型             | 示例                                | 是否建议重试 | 处理方式                                   |
| ---------------- | ----------------------------------- | ------------ | ------------------------------------------ |
| 网络瞬断         | 连接重置、DNS 抖动、读超时          | 可以         | 指数退避 + 抖动，限制最大次数              |
| 供应商 5xx       | 500、502、503、504                  | 可以         | 短暂重试，超过阈值切换模型或降级           |
| 供应商过载       | Anthropic 529、类似 overloaded 错误 | 可以         | 慢重试，必要时熔断该供应商                 |
| 429 限流         | RPM、TPM、RPD、并发限制超出         | 谨慎         | 优先看 `Retry-After` 和限流头，排队或降级  |
| 流式中断         | 未收到正常结束事件                  | 视场景       | 用户可见任务不自动重试，后台任务可幂等重试 |
| 400 参数错误     | Schema 不合法、字段缺失、上下文超限 | 不建议       | 修请求，不要重试同一 payload               |
| 401/403 鉴权错误 | API Key 无效、权限不足              | 不建议       | 告警并停用对应 Key                         |
| 安全拒答         | 内容策略拒绝                        | 不建议       | 进入业务拒答流程                           |
| 解析失败         | JSON 不完整、字段类型错误           | 可有限重试   | 带失败原因二次修复，最多 1-2 次            |

OpenAI 官方限流文档建议对 rate limit error 使用随机指数退避，同时提醒失败请求也会计入每分钟限制；Anthropic 官方错误文档中明确列出了 429 rate limit、500 api error、504 timeout、529 overloaded 等错误类型。接入其他供应商时也需要按其错误码区分可重试、不可重试和过载状态。

### 指数退避和抖动

指数退避会随着失败次数增加等待时间，直到达到最大等待时间或最大重试次数。抖动（Jitter）再给等待时间加一段随机量，避免所有请求同时重试，把刚恢复的系统再次打进限流。

一个实用公式：

```text
sleep = min(maxDelay, baseDelay * 2^retryCount + random(0, jitter))
```

假设一次请求最多允许等 15 秒，第一次调用已经花了 14 秒，退避时间还有 2 秒。这次就不该再等了。即使还没达到最大重试次数，也要看剩余时间够不够下一次尝试。

### 幂等 Key 和去重机制

回到开头的问题。用户刷新页面后，怎样让两次请求共用一个生成任务呢？

可以在第一次发送前为这条消息分配 `messageId`，重发时沿用它。服务端根据可信的用户身份和消息 ID 生成幂等键。

```text
tenantId:userId:conversationId:messageId
```

**先查一次数据库，没有记录就发请求，能防止重复调用吗？** 两个请求同时进来，都可能查不到记录。可以给幂等键加上唯一约束，先尝试插入记录，插入成功的请求才有资格发起调用。

重复请求到达时，先检查请求内容是否和原来一致。同一个键对应不同的请求内容，应当拒绝。内容一致时，再看原任务的状态。

- 已经成功，返回保存的结果。
- 正在生成，订阅原任务。
- 确认失败且允许重试，通过条件更新取得执行权，再创建一次新的调用尝试（attempt）。
- 结果还不确定，先查询原任务的执行情况。尤其是已经调用过写接口时，要核对业务系统的记录。

用户主动要求“再生成一个答案”时，可以给这次生成分配新的标识。注意，重新生成回答不代表用户又申请了一次退款。退款这类操作还需要单独的业务幂等键。

### 响应重复的处理

重试后的响应可能重复、冲突或部分重叠。

对聊天类应用，建议把一次用户消息下的多次模型调用区分为：

- `message_id`：业务消息 ID，对用户可见。
- `attempt_id`：模型调用尝试 ID，对系统可见。
- `provider_request_id`：供应商请求 ID，用于排查。
- `stream_sequence`：增量片段序号，用于去重和补发。

落库时，只允许一个 attempt 成为 `final`。其他 attempt 保留为诊断记录，不参与用户上下文。这样既能排查问题，又不会污染下一轮 Prompt。

## 为什么要限流？如何限流？

假设供应商给你的额度是每分钟 100 次调用。平时每分钟有 80 条用户消息，突然有 30 条各重试了一次。如果这些请求都在同一个统计窗口内，供应商收到的就是 110 次调用。

**限制用户提问次数，还得限制实际发给供应商的请求次数。** 一条消息可能引起多轮工具调用，重试也会再次消耗配额。

### 限流的四层架构

| 层级     | 限制对象                     | 核心目的                     | 常见策略                       |
| -------- | ---------------------------- | ---------------------------- | ------------------------------ |
| 用户级   | 单个用户或账号               | 防止滥用、误操作、脚本刷接口 | 每分钟请求数、每日 Token 上限  |
| 租户级   | 企业、团队、项目             | 控制套餐成本和公平性         | 月度配额、并发上限、优先级队列 |
| 模型级   | 某个模型或模型族             | 避免热门模型被打满           | 模型维度令牌桶、降级到备用模型 |
| 供应商级 | OpenAI、Anthropic、Gemini 等 | 保护外部依赖和 API Key       | 全局 RPM、TPM、并发、熔断      |

```mermaid
flowchart TB
    subgraph User["用户层"]
        U1["单用户/账号"]:::client
        U2["每分钟请求数"]:::info
        U3["每日 Token 上限"]:::info
    end

    subgraph Tenant["租户层"]
        T1["企业/团队/项目"]:::business
        T2["月度配额"]:::info
        T3["并发上限"]:::info
    end

    subgraph Model["模型层"]
        M1["指定模型/模型族"]:::gateway
        M2["令牌桶"]:::info
        M3["降级备用模型"]:::info
    end

    subgraph Provider["供应商层"]
        P1["OpenAI/Anthropic\n/Gemini"]:::external
        P2["全局 RPM/TPM"]:::info
        P3["熔断器"]:::info
    end

    User --> Tenant --> Model --> Provider

    classDef client fill:#00838F,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef business fill:#E99151,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef gateway fill:#7B68EE,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef external fill:#607D8B,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef success fill:#4CA497,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef info fill:#95A5A6,color:#FFFFFF,stroke:none,rx:10,ry:10

    style User fill:#F5F7FA,stroke:#005D7B,stroke-width:2px,rx:10,ry:10
    style Tenant fill:#F5F7FA,stroke:#005D7B,stroke-width:2px,rx:10,ry:10
    style Model fill:#F5F7FA,stroke:#005D7B,stroke-width:2px,rx:10,ry:10
    style Provider fill:#F5F7FA,stroke:#005D7B,stroke-width:2px,rx:10,ry:10

    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

Gemini 官方限流文档把限流维度拆成 RPM、输入 TPM、RPD，并说明限制按项目而不是单个 API Key 应用；OpenAI 官方文档也展示了请求数、Token 数、剩余额度等 rate limit header。具体数值和模型关系变化很快，生产系统不要把文档里的静态数字写死，要从控制台、响应头或配置中心动态管理。

### 为什么 Token 预算比请求数更重要

传统 API 限流通常按 QPS。大模型 API 只按 QPS 不够。

两个请求的成本可能差很多：

- 请求 A：输入 500 Token，输出 100 Token。
- 请求 B：输入 80K Token，输出 8K Token。

它们都是 1 次请求，但对模型推理、供应商配额和账单的压力完全不是一个量级。

所以限流至少要同时看：

- **RPM**：每分钟请求数。
- **TPM**：每分钟 Token 数。
- **并发数**：正在生成的请求数量。
- **上下文大小**：单请求输入 Token。
- **最大输出**：`max_tokens` 或类似参数。
- **日/月预算**：租户或用户总成本。

可以用 `input_tokens + reserved_output_tokens` 估算本次调用需要预留的容量。上游配额要按供应商的限流规则计算，比如只限制输入 Token 时，就不能直接把输入输出之和当作它的实际扣减量。内部成本预算可以先预留，收到用量明细后再结算。

### 常见限流策略对比

| 策略       | 适合场景               | 优点                     | 缺点                      |
| ---------- | ---------------------- | ------------------------ | ------------------------- |
| 固定窗口   | 简单后台任务、管理接口 | 实现简单，容易统计       | 窗口边界容易突刺          |
| 滑动窗口   | 用户级请求限制         | 边界更平滑               | 实现和存储成本更高        |
| 令牌桶     | 模型调用、Token 预算   | 支持一定突发，工程上常用 | 参数需要调优              |
| 漏桶       | 严格平滑出流量         | 输出稳定，适合保护供应商 | 突发体验差                |
| 并发信号量 | 流式生成、长任务       | 能限制同时占用连接       | 不控制单个请求 Token 成本 |
| 优先级队列 | 多租户、多套餐         | 能保护高优先级请求       | 需要处理饥饿和超时        |

生产系统通常会组合这些策略：

- 用户级：滑动窗口 + 日 Token 上限。
- 租户级：令牌桶 + 月度预算
- 模型级：令牌桶 + 并发信号量
- 供应商级：全局令牌桶 + 熔断器
- 流式请求：并发信号量 + 总时长限制

关于限流算法的详细介绍，可以参考这篇文章：[服务限流详解](https://javaguide.cn/high-availability/limit-request.html)。

### 收到 429 应该怎么处理

HTTP 429 表示请求过多。后端处理 429 时，建议按这个顺序：

1. **读取 `Retry-After` 或供应商 rate limit header**：有明确恢复时间就尊重它。
2. **标记限流维度**：是请求数打满，还是 Token 打满，还是日配额耗尽。
3. **短请求可排队**：例如后台摘要任务可以进延迟队列。
4. **用户交互请求少重试**：用户等不起时，直接提示稍后再试或切换轻量模型。
5. **供应商连续 429 时熔断**：不要让所有请求继续撞墙。

一个典型降级链路：

```text
优先模型可用 -> 正常调用
优先模型 429 -> 切备用同级模型
备用模型也限流 -> 切轻量模型并缩短输出
仍不可用 -> 排队或返回"当前请求繁忙"
```

这里要避免一个误区：降级不是偷偷变差。如果轻量模型会影响答案质量，要在业务层明确标记，例如“当前为快速模式，复杂问题建议稍后重试”。

## 为什么要结构化返回？

很多业务一开始这样写 Prompt：

```text
请分析用户问题，输出 JSON，字段包括 intent、confidence、answer。
```

然后后端直接 `JSON.parse()`。

这在 Demo 阶段很常见，但生产环境会遇到各种边缘情况：

- 模型在 JSON 前加了一句“好的，以下是结果”。
- 字段缺失。
- 枚举值乱写。
- 数字返回成字符串。
- 流式返回时只拿到半个对象。
- 安全拒答时压根不是业务 Schema。

结构化返回要解决的是程序能否稳定消费模型输出，而不只是结果看起来像 JSON。

### JSON Mode、JSON Schema 和 Structured Output 的区别

| 方式                        | 约束强度 | 工程价值                      | 风险                           |
| --------------------------- | -------- | ----------------------------- | ------------------------------ |
| 普通自然语言                | 几乎没有 | 适合展示型回答                | 不适合程序解析                 |
| Prompt 要求 JSON            | 弱       | 简单、跨模型                  | 容易混入解释文本或缺字段       |
| JSON Mode                   | 中       | 通常能保证语法是 JSON         | 不一定符合业务字段 Schema      |
| JSON Schema                 | 强       | 明确字段、类型、必填、枚举    | 不同供应商支持子集不同         |
| Structured Outputs          | 更强     | 供应商在解码或 SDK 层增强约束 | 受模型、SDK、Schema 子集限制   |
| Function Calling / Tool Use | 面向动作 | 适合让模型选择工具和参数      | 不是最终自然语言答案的万能替代 |

![JSON Mode 保证语法，JSON Schema 定义契约，Structured Outputs 在生成阶段应用契约](https://oss.javaguide.cn/github/javaguide/ai/llm/structured-output-function-calling-three-layer-constraint.webp)

OpenAI 官方 Structured Outputs 文档强调可以让输出遵循开发者提供的 JSON Schema，并提供 `strict` 相关配置；Gemini 官方文档说明 structured output 使用 `response_format` 和 JSON Schema，且支持的是 JSON Schema 的子集；Anthropic 官方文档也提供 Structured Outputs 和 Strict tool use，二者解决的问题并不完全一样。具体模型、字段、Schema 子集变化较快，仍然以官方文档最新展示为准。

### 普通 JSON 和结构化输出的工程差异

普通自然语言返回像“人写给人看的说明”，结构化返回像“服务写给服务的接口”。

举个意图识别场景：

```json
{
  "intent": "refund_request",
  "confidence": 0.86,
  "entities": {
    "order_id": "202605080001",
    "reason": "商品破损"
  },
  "need_human_review": false
}
```

有了 Schema，后端可以做这些事：

- `intent` 只能是有限枚举。
- `confidence` 必须是数字。
- `order_id` 可以为空，但类型必须稳定。
- `need_human_review` 必须存在。
- 解析失败时可以进入修复或人工兜底流程。

Schema 把模型生成的 JSON 变成了可校验的数据契约。

### 结构化输出失败后如何兜底

结构化输出仍然可能失败。失败不一定是供应商能力问题，也可能是 Schema 太复杂、上下文冲突、输出被截断、安全策略拒答。

本地先用 Jackson、JSON Schema 和 Bean Validation 检查语法、字段与类型，再根据失败原因选择处理路径：

- **格式错误**：原始内容足以确定字段值时，可以尝试轻量修复，限定为格式调整，不重新生成业务内容。缺少依据的值不能靠修复补出来。
- **输出截断**：核对停止原因和生成预算，调整请求后有限重试；不能把补齐括号当成恢复了缺失内容。
- **Schema 过于复杂**：可以拆成多个小对象，或先分类再抽取字段，但必须使用下游已约定的备用契约。
- **安全拒答或无法可靠恢复**：记录失败，按业务规则转人工或使用规则兜底，不进入自动格式修复。

自动修复和重新生成都要受重试次数与总截止时间约束。得到的新结果仍需校验；使用备用 Schema 时，按该契约校验，并让下游识别对应结果。

```mermaid
flowchart TB
    Start([本地校验未通过]):::client
    Reason{判断失败原因}:::business
    Repair["格式错误且字段值有依据\n限定范围修复格式"]:::business
    Retry["输出截断\n调整预算或停止条件后重试"]:::business
    Fallback["Schema 过于复杂\n按约定的备用契约重新生成"]:::business
    Validate["重新校验\n语法、字段、类型与对应 Schema"]:::info
    Check{校验是否通过？}:::business
    Success([返回通过校验的结果]):::success
    Fail([记录失败\n按业务规则兜底或转人工]):::danger

    Start --> Reason
    Reason -->|可恢复的格式错误| Repair
    Reason -->|截断且允许重试| Retry
    Reason -->|支持备用契约| Fallback
    Reason -->|安全拒答、依据不足或预算耗尽| Fail
    Repair --> Validate
    Retry --> Validate
    Fallback --> Validate
    Validate --> Check
    Check -->|通过| Success
    Check -->|未通过| Fail

    classDef client fill:#00838F,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef business fill:#E99151,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef success fill:#4CA497,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef danger fill:#C44545,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef info fill:#95A5A6,color:#FFFFFF,stroke:none,rx:10,ry:10
    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

修复后仍不符合契约的结果，应停在解析层。原始文本可以按业务规则展示给用户，但不能作为已经校验的参数传给下游。

## Java 后端怎么落地 LLM 调用？

这段 Java 伪代码不绑定具体 SDK。Token 预算、限流、重试、流式解析、幂等和观测都收口在同一个网关中：

```java
public interface LLMClient {
    LLMResponse chat(LLMRequest request);

    void stream(LLMRequest request, StreamHandler handler);
}

public interface StreamHandler {
    void onStart(String messageId);

    void onDelta(String messageId, long sequence, String delta);

    void onComplete(String messageId, LLMUsage usage);

    void onError(String messageId, Throwable error);
}

public final class LLMGateway {
    private final LLMClient client;
    private final RateLimiter rateLimiter;
    private final IdempotencyStore idempotencyStore;
    private final TokenEstimator tokenEstimator;
    private final Observation observation;

    public LLMGateway(
            LLMClient client,
            RateLimiter rateLimiter,
            IdempotencyStore idempotencyStore,
            TokenEstimator tokenEstimator,
            Observation observation) {
        this.client = client;
        this.rateLimiter = rateLimiter;
        this.idempotencyStore = idempotencyStore;
        this.tokenEstimator = tokenEstimator;
        this.observation = observation;
    }

    public LLMResponse chatWithRetry(BusinessCommand command) {
        String idemKey = command.idempotencyKey();
        LLMRequest request = buildRequest(command);
        TokenBudget budget = tokenEstimator.estimate(request);
        String requestFingerprint = command.requestFingerprint();
        IdempotencyClaim claim = idempotencyStore.claim(idemKey, requestFingerprint);

        if (claim.isCompleted()) {
            return claim.toResponse();
        }
        if (!claim.isOwner()) {
            throw new LLMException("Request with the same idempotency key is already running");
        }
        RetryPolicy retryPolicy = RetryPolicy.defaultPolicy();

        for (int attempt = 0; ; attempt++) {
            // 每次尝试都占用上游配额，重试也不例外
            try {
                rateLimiter.acquire(command.tenantId(), request.model(), budget);
            } catch (RuntimeException ex) {
                idempotencyStore.markStopped(idemKey, requestFingerprint, ex);
                throw ex;
            }
            String attemptId = java.util.UUID.randomUUID().toString();
            long startNanos = System.nanoTime();

            try {
                idempotencyStore.startAttempt(idemKey, requestFingerprint, attemptId);
                LLMResponse response = client.chat(request.withAttemptId(attemptId));

                ParsedAnswer parsed = parseAndValidate(response.content(), command.schema());
                idempotencyStore.markSuccess(idemKey, attemptId, response, parsed);
                observation.recordSuccess(request, response.usage(), startNanos, attempt);
                return response;
            } catch (LLMException ex) {
                observation.recordFailure(request, ex, startNanos, attempt);

                if (attempt == retryPolicy.maxRetries() || !retryPolicy.canRetry(ex, attempt)) {
                    idempotencyStore.markFailed(idemKey, attemptId, ex);
                    throw ex;
                }

                try {
                    sleep(retryPolicy.nextDelay(ex, attempt));
                } catch (LLMException interrupted) {
                    idempotencyStore.markStopped(idemKey, requestFingerprint, interrupted);
                    throw interrupted;
                }
            }
        }
    }

    public void stream(BusinessCommand command, StreamHandler downstream) {
        String idemKey = command.idempotencyKey();
        LLMRequest request = buildRequest(command).enableStream();
        String messageId = command.messageId();
        TokenBudget budget = tokenEstimator.estimate(request);
        String requestFingerprint = command.requestFingerprint();
        IdempotencyClaim claim = idempotencyStore.claim(idemKey, requestFingerprint);
        if (!claim.isOwner()) {
            downstream.onError(messageId,
                    new LLMException("Duplicate or conflicting idempotency key"));
            return;
        }

        try {
            rateLimiter.acquire(command.tenantId(), request.model(), budget);
        } catch (RuntimeException ex) {
            idempotencyStore.releaseClaim(idemKey, requestFingerprint);
            downstream.onError(messageId, ex);
            return;
        }

        StreamBuffer buffer = new StreamBuffer(messageId);
        String attemptId = java.util.UUID.randomUUID().toString();
        idempotencyStore.startAttempt(idemKey, requestFingerprint, attemptId);

        client.stream(request.withAttemptId(attemptId), new StreamHandler() {
            @Override
            public void onStart(String ignored) {
                downstream.onStart(messageId);
            }

            @Override
            public void onDelta(String ignored, long sequence, String delta) {
                if (buffer.seen(sequence)) {
                    return;
                }
                buffer.append(sequence, delta);
                idempotencyStore.appendDelta(attemptId, sequence, delta);
                downstream.onDelta(messageId, sequence, delta);
            }

            @Override
            public void onComplete(String ignored, LLMUsage usage) {
                String fullText = buffer.fullText();
                try {
                    ParsedAnswer parsed = parseAndValidate(fullText, command.schema());
                    idempotencyStore.markSuccess(idemKey, attemptId, fullText, parsed, usage);
                } catch (Exception ex) {
                    idempotencyStore.markFailed(idemKey, attemptId, ex);
                    downstream.onError(messageId, ex);
                    return;
                }
                downstream.onComplete(messageId, usage);
            }

            @Override
            public void onError(String ignored, Throwable error) {
                idempotencyStore.markInterrupted(idemKey, attemptId, buffer.fullText(), error);
                downstream.onError(messageId, error);
            }
        });
    }

    private LLMRequest buildRequest(BusinessCommand command) {
        return LLMRequest.builder()
                .model(command.model())
                .systemPrompt(command.systemPrompt())
                .userPrompt(command.userPrompt())
                .context(command.context())
                .responseSchema(command.schema())
                .timeout(command.timeout())
                .metadata("tenantId", command.tenantId())
                .metadata("messageId", command.messageId())
                .build();
    }

    private ParsedAnswer parseAndValidate(String content, JsonSchema schema) {
        try {
            return ParsedAnswer.fromJson(content, schema);
        } catch (Exception ex) {
            throw new NonRetryableLLMException("Structured output validation failed", ex);
        }
    }

    private void sleep(Duration duration) {
        try {
            Thread.sleep(duration.toMillis());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new LLMException("Retry sleep interrupted", ex);
        }
    }
}
```

上面的伪代码只演示生成任务，省略了订阅重连、总体截止时间、进程中断后的恢复和实际用量结算。流式分支假设 SDK 只在正常结束时触发 `onComplete`，断流和截断由适配器转入 `onError`。

`claim` 必须落到 Redis `SET NX`、数据库唯一约束或带条件的原子更新，不能用“先查询、再写入”代替。幂等键还要绑定请求指纹；同一个键对应不同请求时应返回冲突，而不是历史结果。

这段实现中，业务入口只接触 `LLMGateway`。发送前先估算 Token 并扣限流桶；重试产生新的 attempt，但仍归属于同一条业务消息的幂等记录。同步响应直接进入结果处理，流式响应还需记录 `sequence`，以便重连补发时去重。结构化解析失败应写入失败状态，不能将未通过校验的数据当成业务结果保存。

接入项目时，还需要把网关配置接上 API Key 池、供应商路由、模型优先级与降级策略。Prompt 版本号随请求记录，响应内容经过安全审查，成本根据 usage 计算；traceId 与 providerRequestId 要能关联查询。

流式链路要验证两个方向：取消信号能否从客户端传到供应商请求，生成片段能否按约定的 SSE 事件边界到达前端。换行处理必须与前端一致，网关需要关闭缓冲，并按生成时长配置读超时。

## 没有指标就没有稳定性

同样是“成功”，可能一次首字很快、随后生成缓慢，另一次却在输出前等待了很久。单个成功标记无法区分两者，需要分别记录首字时间、完成时间以及调用中的错误与用量：

| 指标                | 含义                | 用途                              |
| ------------------- | ------------------- | --------------------------------- |
| TTFT                | 首个 Token 返回时间 | 判断排队、上下文过长、供应商抖动  |
| E2E Latency         | 端到端完成时间      | 判断用户体验和 SLA                |
| Input Tokens        | 输入 Token          | 成本分析、上下文膨胀排查          |
| Output Tokens       | 输出 Token          | 成本分析、异常长回答排查          |
| Retry Count         | 重试次数            | 识别供应商不稳定或策略过激        |
| 429 Rate            | 限流比例            | 判断配额和限流桶是否合理          |
| Parse Failure Rate  | 结构化解析失败率    | 判断 Schema、Prompt、模型适配问题 |
| Cancel Rate         | 用户取消比例        | 判断响应太慢或生成太长            |
| Provider Error Rate | 供应商错误率        | 路由、降级、熔断依据              |

日志里建议带上这些字段：

```text
trace_id
tenant_id
user_id
conversation_id
message_id
attempt_id
model
provider
prompt_version
input_tokens
output_tokens
ttft_ms
latency_ms
retry_count
finish_reason
error_type
provider_request_id
```

用户反馈“刚才 AI 没返回”时，可以先用业务消息找到各次 attempt，再沿 providerRequestId 查询供应商请求。TTFT 和最后一个事件能帮助区分“始终没开始输出”与“输出中途断开”。

## 面试问题

### 1. 大模型 API 调用的完整链路是什么

可以按请求的去向来回答：业务入口完成用户、租户、权限和参数校验，上下文层组装 System Prompt、历史消息、RAG 证据、工具定义与输出 Schema，网关再根据 Token 预算执行路由、限流、超时和重试。

供应商返回之后，工作还没有结束。同步结果或流式增量需要解析，结构化输出需要校验，回答、状态和 usage 需要回写。TTFT、总耗时、错误码、重试次数与 Token 成本都挂在这条业务请求下，才能追溯首次失败和后续 attempt。

### 2. Streaming 为什么能改善体验

Streaming 让用户更早看到第一段文字，但模型生成第一个 Token 的速度未必有变化。它不保证总生成时间变短，也不天然减少 Token 成本。后端需要额外处理取消、超时、断流、重连、半成品 JSON 和增量落库。

### 3. SSE 和 WebSocket 怎么选

如果只是服务端向浏览器推模型文本，SSE 更简单，天然适合单向增量输出；落地时别忘了 **`text/event-stream` 对换行与事件边界敏感**，以及反向代理缓冲可能导致多条消息一次性到达。如果客户端也要频繁向服务端发数据，例如语音流、实时控制、多人协作、插话打断，WebSocket 更适合。HTTP chunked 更偏底层传输机制，业务层仍要自己定义消息边界和事件类型。

### 4. 哪些大模型 API 错误可以重试

网络瞬断、连接重置、部分 5xx、504、供应商过载通常可以有限重试；429 要结合 `Retry-After`、限流头、排队和降级处理；400 参数错误、401/403 鉴权错误、内容安全拒答通常不能重试。结构化解析失败可以做 1-2 次格式修复，但不要无限重试。

### 5. 哪些大模型调用需要做幂等

纯文本生成不一定要求业务幂等，但重试仍可能产生重复费用和多个候选结果。涉及落库、扣费、发通知或工具写操作时，必须防止同一业务请求被执行多次。可以用业务消息 ID 生成幂等 Key，并绑定请求指纹；多次模型调用 attempt 挂在同一条业务消息下，只允许一个 attempt 成为最终结果。

### 6. 限流为什么不能只按 QPS

因为大模型 API 的成本和压力主要由 Token 决定。一个 500 Token 请求和一个 80K Token 请求都是 1 次请求，但资源消耗差异很大。生产限流要同时看 RPM、TPM、并发数、上下文大小、最大输出和租户预算。

### 7. JSON Mode 和 Structured Outputs 有什么区别

JSON Mode 约束 JSON 语法。JSON Schema 用来描述字段类型、必填项和枚举值等，Structured Outputs 可以在生成阶段应用模型支持的约束。Function Calling 或 Tool Use 更适合让模型产出工具调用参数。不同供应商支持的 Schema 子集不同，落地前要查官方文档并写兼容层。

### 8. 流式结构化返回怎么处理

一个 delta 可能只含半个字段，此时直接 `JSON.parse()` 会失败。增量阶段先展示文本或保存片段，收到正常结束事件后再组装完整对象、执行 Schema 校验。供应商提供结构化流式事件或 SDK accumulator 时，可以使用官方累积器；否则需要自行维护 buffer、sequence 和结束状态。

## 上线前检查

上线门禁至少覆盖四条失败链路：客户端取消能否传到供应商；可重试错误是否受总截止时间和原子幂等记录约束；RPM、TPM、并发与租户预算是否同时生效；结构化输出解析失败后是否进入明确失败状态。

观测记录要能串起 `messageId`、`attemptId` 和 `providerRequestId`，并保存 TTFT、总耗时、usage、结束原因与解析结果。缺少其中任一段，断流、重复执行和账单异常都会变得难以复现。

## 参考资料

- [OpenAI Streaming API responses](https://developers.openai.com/api/docs/guides/streaming-responses)
- [OpenAI Structured model outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [OpenAI Rate limits](https://developers.openai.com/api/docs/guides/rate-limits)
- [Anthropic Streaming Messages](https://platform.claude.com/docs/en/build-with-claude/streaming)
- [Anthropic Errors](https://platform.claude.com/docs/en/api/errors)
- [Anthropic Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Gemini Structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)
- [Gemini Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [MDN Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [MDN EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
- [Spring `ServerSentEvent` Javadoc](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/http/codec/ServerSentEvent.html)
- [MDN 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429)
- [MDN Transfer-Encoding](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Transfer-Encoding)
