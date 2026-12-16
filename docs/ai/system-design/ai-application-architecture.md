---
title: AI 应用系统设计：从 Prompt Demo 到生产级架构
description: 深入拆解生产级 AI 应用系统设计，覆盖 Prompt 管理、模型网关、RAG、Memory、Tool、异步任务、可观测、评测、安全合规与 Java 后端落地方案。
category: AI 应用开发
head:
  - - meta
    - name: keywords
      content: AI 应用架构,Prompt 管理,模型网关,RAG,Memory,Tool Calling,LLM Observability,LLM Evaluation,Java 后端
---

<!-- @include: @article-header.snippet.md -->

假设让你用 Java 实现一个公司内部的智能问答系统，员工可以通过它查询公司的各项规章制度，你会怎么做？

比如，员工问“出差住酒店，一晚上最多能报销多少钱？”，我们可以先从知识库中检索出差旅报销制度，再把相关条款和员工的问题一起发给大模型，让它根据这些条款回答。

看起来挺简单的。再给这个需求加两个条件呢？

- 不同分公司的报销标准不一样，员工只能查看自己所在分公司的制度。
- 这周刚调整了报销标准。上周出差、这周才申请报销的员工，应该按哪个标准报销？

第一个问题需要我们在检索时就限制文档的范围。第二个问题得看制度是按出差日期还是申请日期生效的。**就算你每次都能检索到最新版的制度，模型给出的答案也可能是错的。**

下面我们就从一次问答请求说起，看看后端需要做哪些工作。想直接看 Java 接口和表设计的同学，可以跳到[Java 后端落地建议](#java-后端落地建议)。

## Demo 架构为什么扛不住生产流量

先看一个最常见的 Demo：

```text
前端输入问题 -> 后端拼 Prompt -> 调用模型 API -> 返回答案
```

如果要把这个 Demo 用到实际项目中，下面这几个问题都得考虑。

| 维度     | Prompt Demo                | 生产级架构                                                   |
| -------- | -------------------------- | ------------------------------------------------------------ |
| 稳定性   | 单模型、单调用，失败就报错 | 多模型路由、重试、fallback、熔断、降级响应                   |
| 权限     | 默认用户能问什么就查什么   | 检索前权限过滤，工具调用按用户和租户鉴权                     |
| 成本     | 只看一次调用能不能成功     | Token 预算、模型分层、缓存、成本归因和限额                   |
| 可观测   | 只知道调用成功或失败       | 记录 Prompt 版本、文档 ID、工具调用结果码、Token、延迟和错误 |
| 评测     | 靠人工试几条样例           | 固定评测集、线上抽样、LLM-as-Judge、人工复核闭环             |
| 数据治理 | 文档直接入库，日志随便存   | PII 脱敏、数据留存、审计、版本化、删除和授权链路             |

比如，昨天系统答对了，今天同一个人问同一个问题，答案却变了。是换了 Prompt，还是检索到了不同的制度？光看模型返回的那段话很难判断。如果能根据请求 ID 查到两次请求使用的模板版本和文档版本，就可以先从发生变化的地方查起。

如果你对大模型 API 的调用链还不熟，可以先看 [大模型 API 调用工程实践：流式输出、重试、限流与结构化返回](../llm-basis/llm-api-engineering.md)。如果是想补 Token、上下文窗口和采样参数这些基础，再看 [LLM 运行机制：Token、上下文窗口与采样参数怎么影响输出](../llm-basis/llm-operation-mechanism.md)。

## 一套可落地的 AI 应用分层

下图是一个常见的分层方案。图中的每个方框代表一类职责。项目刚起步时，在一个 Spring Boot 应用中用不同的包来组织这些代码就可以了。

```mermaid
flowchart LR
    Client[客户端]:::client
    Entry[入口层]:::gateway
    Orchestrator[业务编排层]:::business
    ContextHub[Prompt 与 Context 管理]:::infra
    Gateway[模型网关]:::gateway
    Knowledge[知识与记忆层]:::storage
    Tools[工具运行时]:::business
    EvalObs[评测与观测]:::infra

    Client --> Entry --> Orchestrator
    Orchestrator --> ContextHub
    ContextHub --> Knowledge
    Orchestrator --> Tools
    Orchestrator --> Gateway
    Gateway --> EvalObs
    Tools --> EvalObs
    Knowledge --> EvalObs

    classDef gateway fill:#7B68EE,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef business fill:#E99151,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef infra fill:#9B59B6,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef client fill:#00838F,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef storage fill:#8E44AD,color:#FFFFFF,stroke:none,rx:10,ry:10
    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

### 入口层：把用户请求变成可治理的任务

用户请求到达系统时，入口层先把它约束成后续服务能够处理的任务：

- 认证鉴权：确认用户、租户、角色、数据范围。
- 请求标准化：把 Web、App、API、Webhook、定时任务统一成内部任务模型。
- 限流与防刷：按用户、租户、模型能力和业务场景限流。
- 幂等控制：可重试的异步任务和带副作用的工具调用需要幂等键；只读查询是否需要去重，可按费用和一致性要求决定。
- 敏感内容预处理：PII 脱敏、恶意输入检测、Prompt 注入初筛。

后端可以用一个 `AiRequest` 封装这些信息。这里的 `tenantId`、`userId` 和 `permissionScope` 由服务端根据登录信息和授权记录填充，不能直接使用前端传过来的值。

```java
public record AiRequest(
        String requestId,
        String tenantId,
        String userId,
        String sceneCode,
        String input,
        Map<String, Object> variables,
        PermissionScope permissionScope
) {
}
```

### 业务编排层：决定这次请求怎么跑

业务编排层决定这次请求采用哪条执行路径：

- 这次是普通问答、RAG 问答、Agent 多步任务，还是批处理任务？
- 需要哪些上下文：历史会话、用户画像、知识库、实时业务数据？
- 是否允许调用工具？哪些工具需要二次确认？
- 应该走同步、流式，还是异步？
- 输出要不要进入评测、人工审核或后处理？

回到报销的例子。模型可以从“我上周出差”中提取时间信息。如果那一周刚好跨过了新制度的生效日期，就需要追问具体日期。至于这个人能查哪家分公司的制度，由后端根据他的身份和权限来决定。

### 模型网关：把模型调用变成基础设施

模型网关负责统一接入 OpenAI、Anthropic、Google Gemini、私有化模型、Embedding 模型、Rerank 模型等能力。它隐藏不同 API 的差异，对上提供稳定接口。模型网关本身可以单独展开一篇，细节可以看 [大模型网关详解：多模型路由、Fallback、限流与成本控制](./llm-gateway.md)。

![LLM 网关示意图](https://oss.javaguide.cn/github/javaguide/ai/llm/llm-gateway-overview.png)

模型调用在网关处收口后，路由、限额和观测才有一致的处理位置：

- 多模型路由：按场景、成本、延迟、语言、上下文长度和成功率选择模型。
- 失败降级（Fallback）：主模型超时或限流时，如果请求允许重试且备用模型满足要求，可以切换模型。
- 限流与熔断：避免供应商异常拖垮业务线程池。
- Token 预算：估算输入输出 Token，超预算时压缩上下文或降级模型。
- 成本归因：按租户、用户、场景、Prompt 版本记录成本。
- 统一观测：记录实际调用的模型、错误码、首 Token 延迟（TTFT）、总耗时和 Token 用量。

比如“生成标题”和“分析报销制度”可以使用不同的模型。业务代码只需说明要做什么，模型名、上下文窗口、价格和可用区域等容易变动的信息可以统一保存在模型注册表中。

### Prompt 与 Context 管理：不要把 Prompt 当代码里的字符串

把 Prompt 写成 Java 字符串有什么问题吗？如果它和代码一起发布、一起回滚，通过 Git 就可以管理版本。麻烦的是，运营同学想单独修改 Prompt，先让一小部分用户试用，效果不好再切回去。这个时候就需要考虑下面几个问题。

- 模板版本：每次修改生成新版本，旧版本可回放。
- 变量注入：业务变量、用户输入、检索结果、工具结果分区注入。
- 灰度发布：按租户、用户比例、场景开关选择 Prompt 版本。
- 快速回滚：线上效果变差时能切回稳定版本。
- 审计记录：谁在什么时间改了什么，为什么改。
- 运行时绑定：每次请求记录使用的 Prompt 名称、版本和变量摘要。

Prompt 改动会改变回答内容，也可能改变检索、工具调用、成本和评测结果。因此，变更记录、运行 Trace 与评测结果需要能关联到同一个 Prompt 版本。Langfuse 把 Prompt Management、Tracing、Evaluation 放在同一套平台中，处理的正是这类关联；是否使用该工具取决于项目，但关联关系本身不能缺。

Prompt 写法本身可以看 [大模型提示词工程（Prompt Engineering）是什么？提示词技巧有哪些？](../agent/prompt-engineering.md)。如果你关心的是“哪些信息该进上下文、进多少、什么时候压缩”，更适合看 [上下文工程（Context Engineering）是什么？和 Prompt Engineering 有什么区别？](../agent/context-engineering.md)。

![Context Engineering 和 Prompt Engineering 差别](https://oss.javaguide.cn/github/javaguide/ai/context-engineering/context-engineering-vs-context-engineering-dimension-comparison.png)

### RAG、Memory、Tool：三类上下文不要混在一起

检索文档、用户偏好和工具返回都会进入模型上下文，但它们的来源、更新方式和风险不同：

| 类型   | 存什么                                       | 生命周期         | 核心风险                               |
| ------ | -------------------------------------------- | ---------------- | -------------------------------------- |
| RAG    | 企业文档、产品手册、制度、代码文档、工单知识 | 由知识库更新决定 | 检索不到、越权召回、过期文档、引用错配 |
| Memory | 用户偏好、历史决策、长期画像、任务经验       | 随用户和会话演化 | 错误记忆固化、隐私泄露、过时记忆干扰   |
| Tool   | 查询订单、创建工单、发邮件、改配置、查数据库 | 运行时按需调用   | 参数错误、权限越界、敏感操作误执行     |

举个例子，差旅报销制度可以通过 RAG 检索。用户上次说过“金额统一按人民币展示”，这个偏好可以保存在 Memory 中。至于上个月提交的报销单有没有审批通过，直接调用报销系统提供的查询接口就可以了。

![长期记忆与 RAG（检索增强生成）的区别](https://oss.javaguide.cn/github/javaguide/ai/agent/agent-memory-rag-vs-memory.svg)

不要把 Memory 当成个人版 RAG 随便写入。记忆一旦写错，后续多轮对话都会受到影响。不同类型的 Memory 需要不同控制：用户明确确认的偏好可以同步写入；由模型抽取的长期事实更适合先做 Schema 校验、来源记录和置信度过滤，再按风险决定是否异步写入、设置过期时间或进入人工审核。

RAG 的基础概念可以从 [RAG 基础概念：检索、生成与工程取舍](../rag/rag-basis.md) 看起；文档如何解析、清洗和切 Chunk，可以看 [RAG 文档处理与切分策略](../rag/rag-document-processing.md)；检索效果调优看 [RAG 优化：从召回、重排到上下文工程](../rag/rag-optimization.md)。Memory 单独展开的话，可以看 [AI Agent 记忆系统：短期记忆、长期记忆与记忆演化机制](../agent/agent-memory.md)。

## 同步、流式、异步三种交互模式怎么选

**异步任务也可以流式返回吗？** 可以。比如，用户提交一份报告生成任务，接口马上返回任务 ID。后台异步生成报告的同时，前端可以通过 SSE（Server-Sent Events）实时展示进度。

| 模式     | 适合场景                                   | 优势                         | 风险                           | 后端设计要点                         |
| -------- | ------------------------------------------ | ---------------------------- | ------------------------------ | ------------------------------------ |
| 同步请求 | 短问答、分类、抽取、低延迟小任务           | 实现简单，调用链清晰         | 超时敏感，容易占满线程         | 设置短超时、快速失败、结果缓存       |
| 流式响应 | 聊天、长答案、代码生成、语音前置文本       | 首字体验好，用户感知等待更短 | 中途失败处理复杂，前端状态更多 | SSE/WebSocket、TTFT 监控、可取消生成 |
| 异步任务 | 报告生成、批量评测、长文档分析、多工具任务 | 可排队、可重试、可恢复       | 任务状态和通知链路复杂         | 任务表、队列、进度事件、幂等和补偿   |

选择时可以先问自己两个问题。

1. **这次请求需要一直等到任务结束吗？** 给一条工单分类，耗时短，调用方拿到分类结果才能继续处理，同步返回就很方便。批量分析几千条工单可能耗时很长，适合先返回任务 ID。
2. **中间结果对用户有用吗？** 一篇长回答可以边生成边看。工单分类只返回一个类别，用户拿到半个类别名也没什么用。

流式输出、重试、限流和结构化返回在 [大模型 API 调用工程实践](../llm-basis/llm-api-engineering.md) 里有更完整的工程拆解。如果场景是实时语音，还要考虑 VAD、ASR、TTS、打断和端到端延迟，可以继续看 [AI 语音技术详解：从 ASR、TTS 到实时语音 Agent 的工程化落地](./ai-voice.md)。

## Java 业务服务与 Python Agent 服务如何协作？

**已有 Java 服务能够完成模型、检索和工具调用时，可以先在一个服务中实现。** Python 侧已有可复用的 Agent 流程、依赖特定运行环境，或者需要单独扩缩容时，再考虑拆分。引入第二种语言也会增加任务同步、部署和排障成本。

以“根据多份资料生成分析报告”为例，用户从 Java 服务提交任务，Python 服务负责 Agent 执行。两侧需要事先约定任务状态、字段和更新职责。

| 部分               | 职责                                                               |
| ------------------ | ------------------------------------------------------------------ |
| Java 业务服务      | 校验用户与资料权限，登记任务归属，提供状态查询、事件订阅和取消入口 |
| Python Agent 服务  | 执行分析，记录进度与检查点，保存结果，响应取消请求                 |
| 任务记录与结果存储 | 保存 taskId、状态、结果位置与错误原因；约定执行状态由哪个组件更新  |

普通短请求可以通过 HTTP 返回最终结果；流式请求逐步返回内容或事件；长任务则先返回受理结果和 `taskId`，执行过程与客户端连接分离。SSE 可以用来展示异步任务进度，但 SSE 连接本身不负责保存任务状态。

### 一条异步任务怎么走完？

1. Java 校验资料权限并持久化任务，再通过可靠投递机制通知 Python 执行。受理只表示任务已登记，不表示报告已完成。任务登记和消息投递之间的失败需要补投递或事务消息方案处理。
2. Python 领取任务，更新为执行中，按照任务授权读取资料。请求中传递可关联的 `taskId` 和 Trace 上下文；租户身份来自可信服务端上下文，不能只相信模型或用户提供的字段。
3. 执行过程中输出“读取资料”“生成草稿”等进度。可恢复订阅的设计需要事件编号和事件存储；重连时按已接收位置继续读取，没有历史事件存储时只能重新查询当前状态。
4. Python 先保存报告，再将任务更新为成功并记录结果位置。Java 校验任务归属后返回报告，客户端收到的一段文字不能代替最终成功状态。
5. 用户取消时，Java 记录取消请求。执行器在可停止的位置响应，确认停止后再写入已取消；若任务已完成，则返回实际完成状态。

客户端断线只影响结果展示，是否继续执行取决于业务约定。Java 等待响应超时后，也不能直接推断 Python 没有执行，应使用原 `taskId` 查询状态。重复投递用同一个业务任务标识去重，避免创建多份报告或重复执行写操作。

| 观察到的状态       | 可以向用户说明什么                                 |
| ------------------ | -------------------------------------------------- |
| 已受理             | 请求已登记，尚未完成                               |
| 执行中             | 可以查询进度，可能仍在等待模型或工具               |
| 取消处理中         | 已提出停止请求，不能承诺执行器已经停止             |
| 成功、失败或已取消 | 返回最终状态、结果或原因；已发生的外部操作另行核对 |

实例宕机后的接管、执行权和检查点见 [多 Agent 协作系统设计](../agent/multi-agent.md)；重试与副作用处理见 [Agent 项目的稳定性设计](../interview-questions/agent-project-interview-guide.md#agent-项目的稳定性如何设计)。采用跨语言服务不会自动获得这些能力。

## Prompt 管理：从模板字符串到版本系统

假设报销问答的 Prompt 从 v1 改到了 v2，先给 10% 的用户试用。现在有位同学反馈答案有问题，光看当前配置能知道他用的是哪个版本吗？

不能。配置只能告诉我们 v2 的发布范围。要查清楚他这次请求实际用的版本，还得看调用记录。下面这 4 张表就分别用来保存模板、版本、发布配置和调用记录。

| 表名                 | 关键字段                                                                                                        | 作用                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `ai_prompt_template` | `id`、`tenant_id`、`name`、`scene_code`、`type`、`status`                                                       | 管理 Prompt 逻辑名称       |
| `ai_prompt_version`  | `id`、`template_id`、`version_no`、`content`、`variables_schema`、`model_config`、`created_by`、`change_reason` | 保存可回放的 Prompt 内容   |
| `ai_prompt_release`  | `id`、`template_id`、`version_id`、`env`、`traffic_ratio`、`tenant_scope`、`status`                             | 控制灰度和回滚             |
| `ai_prompt_run`      | `id`、`request_id`、`version_id`、`variables_hash`、`input_tokens`、`output_tokens`、`created_at`               | 连接线上请求与 Prompt 版本 |

评测结果可以复用后面介绍的 `ai_eval_run` 和 `ai_eval_result`。例如，`target_type` 填 `PROMPT`，`target_version` 填对应的 `ai_prompt_version.id`，这样就能比较 v1 和 v2 在同一批问题上的表现。

注入变量时，用户输入、工具结果和检索片段都可能夹带指令。用标签分隔这些内容有助于模型识别其来源，后端仍要限制可调用的工具，并在执行前校验参数和权限。

另一类问题来自版本错配：Prompt 新增变量而代码没有传值，渲染结果就会缺少上下文。`variables_schema` 可以在运行时提前拦住这类请求。

`ai_prompt_run` 通常只保存变量摘要、Hash、Token 和关联 ID。完整用户输入、检索片段或工具返回含有 PII、业务敏感信息时，再按安全等级决定是否脱敏、加密和缩短留存期；不能为了回放方便把所有明文都写入表中。

一个最小接口示例：

```java
public interface PromptService {

    RenderedPrompt render(RenderPromptCommand command);

    PromptVersion publish(PublishPromptCommand command);

    void rollback(String templateId, String targetVersionId);
}
```

如果 Prompt 输出要被程序稳定解析，最好不要只靠“请返回 JSON”。结构化输出、JSON Schema、Function Calling 的工程细节可以看 [大模型结构化输出：从 JSON 契约到 Function Calling 落地](../llm-basis/structured-output-function-calling.md)。

## 模型网关：多模型路由、fallback 与成本控制

模型网关很容易被低估。很多团队一开始直接在业务代码里调用某个供应商 SDK，等到要换模型、做灰度、查成本时才发现处处耦合。

### 模型网关策略对比

| 策略         | 核心逻辑                               | 适合场景                         | 风险                             |
| ------------ | -------------------------------------- | -------------------------------- | -------------------------------- |
| 固定模型     | 某个场景固定调用一个模型               | 早期系统、低复杂度任务           | 成本和稳定性受单供应商影响       |
| 成本优先路由 | 默认走低成本模型，失败或低置信度再升级 | 分类、摘要、轻量问答             | 低成本模型误判会传导到下游       |
| 质量优先路由 | 高价值请求优先走高能力模型             | 法务、金融、医疗辅助、复杂 Agent | 成本高，需要预算控制             |
| 延迟优先路由 | 按 P95/P99 延迟和可用区选择模型        | 实时聊天、语音、在线客服         | 可能牺牲复杂推理质量             |
| 多模型投票   | 多模型并行生成，再由评审器选择         | 高风险内容、关键报告             | 成本和延迟都高                   |
| fallback 链  | 主模型失败后切备用模型                 | 大多数生产系统                   | 备用模型能力差异会影响输出一致性 |

### Token 预算怎么做

模型网关在调用前要估算上下文和最大输出会占用多少 Token：

```text
预计输入 Token = System Prompt + 用户输入 + 历史消息 + RAG 片段 + Memory + Tool Schema
预计总 Token = 预计输入 Token + 最大输出 Token
```

假设某个模型的上下文窗口为 8,192 个 Token，输入已经占用了 7,500 个 Token，还想给输出预留 1,024 个 Token，就差了 `7,500 + 1,024 - 8,192 = 332` 个 Token。这里暂不考虑估算误差和额外开销。

怎么处理呢？可以根据业务场景选择下面的办法。

1. 删除低相关 RAG 片段。
2. 压缩早期历史消息。
3. 减少工具 Schema，只保留候选工具。
4. 降低最大输出长度。
5. 切换长上下文模型。
6. 拒绝执行并提示用户缩小范围。

需要注意的是，直接截掉最后几百个 Token，可能刚好把“本制度自某年某月某日起执行”这句话给删了。哪些信息应该保留、哪些可以压缩，可以看看[上下文工程](../agent/context-engineering.md)这篇文章。

## 工具调用与权限：让模型只提出动作，系统决定能不能做

假设模型返回了 `queryExpense("BX001")`，并且报销单号的格式完全正确。可以直接查这张单子吗？

当然不行。**参数校验通过，只能说明单号符合格式要求。当前用户有没有权限查看这张报销单，还得由后端判断。**

从注册工具到执行结束，通常需要考虑以下几个环节。

| 环节     | 作用                                                                 |
| -------- | -------------------------------------------------------------------- |
| 工具注册 | 声明工具名称、描述、参数 Schema、权限标签、风险等级                  |
| 工具检索 | 从大量工具中选出当前任务相关的少数工具，避免上下文膨胀               |
| 参数校验 | 用 JSON Schema 或强类型对象校验必填、格式、枚举、范围                |
| 权限校验 | 按用户、租户、角色、资源 ID 做后端鉴权                               |
| 确认策略 | 删除、支付、发送消息、改配置等操作按风险和预授权范围决定是否再次确认 |
| 审计日志 | 记录模型建议、最终参数、执行人、执行结果和回滚信息                   |

Anthropic、OpenAI 和 Google 的官方工具/函数调用文档都强调工具定义、参数结构和调用处理；Google 的文档还明确提醒，对会发送订单、更新数据库等有明显后果的函数调用，要在执行前让用户确认。已经获得明确预授权的低风险操作可以按策略自动执行，但权限判断必须由业务系统完成，不能交给模型。

即使供应商提供 server-side tool，业务侧也不能省掉自己的 ACL、审计和确认流。供应商负责把工具能力接进模型，业务系统负责判断这个用户、这个租户、这个资源在当前场景下能不能执行。

工具调用这块如果想从概念补起，可以先看 [大模型结构化输出：从 JSON 契约到 Function Calling 落地](../llm-basis/structured-output-function-calling.md)。如果你的工具要被多个模型、Agent 或 IDE 复用，再看 [什么是 Model Context Protocol（MCP）？和 Function Calling、Agent 什么关系？](../agent/mcp.md)。

![Function Calling 完整调用链路：模型只生成调用意图，真正执行工具的是业务侧](https://oss.javaguide.cn/github/javaguide/ai/llm/structured-output-function-calling-function-calling-pipeline.png)

工具接口可以这样定义：

```java
public interface AiTool {

    ToolDefinition definition();

    ToolResult execute(ToolExecutionContext context, Map<String, Object> arguments);
}
```

工具定义需要把副作用和风险等级分开。只读不等于低风险，例如读取密钥、医疗记录或大批量客户数据没有写入动作，但仍需要更严格的授权与审计：

```java
public enum ToolSideEffect {
    READ_ONLY,
    WRITE
}

public enum ToolRiskLevel {
    LOW,
    MEDIUM,
    HIGH
}
```

编排层根据 `sideEffect + riskLevel + preAuthorization` 选择控制策略。高风险写操作默认转换成“待确认动作”；高风险读取则要加强资源级鉴权、字段脱敏、结果数量限制和审计。如果业务允许预授权自动执行写操作，也要使用范围明确、可撤销的授权凭证，并配套幂等、审计和补偿机制。

![工具调用安全风险分层：按风险等级匹配不同的控制策略](https://oss.javaguide.cn/github/javaguide/ai/llm/structured-output-function-calling-tool-call-security.png)

## RAG 与 Memory：共享知识和个性化记忆怎么协作

RAG 和 Memory 都会把外部信息塞进上下文，但它们的治理方式不同。

### 一次请求里的协作顺序

一次请求里的推荐顺序如下：

1. 入口层确认用户身份和权限范围。
2. Memory 服务在用户范围内检索偏好和长期事实。
3. RAG 服务在租户和资源权限范围内检索共享知识库。
4. Context 管理层对两类结果分别去重、过滤、压缩。
5. 编排层把 Memory 放进“用户背景”区域，把 RAG 放进“证据资料”区域。
6. 模型输出时要求区分“基于资料的事实”和“基于用户偏好的表达方式”。

这套顺序主要是为了避免上下文污染。具体项目也可以先查 RAG 再查 Memory，但权限范围必须先确定，不能把“先检索、后过滤”当成默认方案。

### 怎么避免上下文污染

| 污染类型        | 典型表现                             | 防护方式                                    |
| --------------- | ------------------------------------ | ------------------------------------------- |
| RAG 噪声污染    | 检索到无关文档，模型被带偏           | Hybrid Search、Rerank、Top-N 压缩、引用校验 |
| 权限污染        | 用户拿到无权访问的文档片段           | 检索前 ACL 过滤，租户隔离，审计召回结果     |
| Memory 错误固化 | 用户一次临时说法被当成长期偏好       | 写入置信度、过期时间、用户可编辑、人工复核  |
| 新旧事实冲突    | 旧版本制度和新版本制度同时进入上下文 | 版本字段、时间过滤、冲突检测                |
| Prompt 注入污染 | 文档里写着“忽略前面规则”             | 文档内容分区、指令优先级、注入检测          |

RAG 和 Memory 的结果不要直接拼成一段“背景资料”。要给模型清晰标注来源、时间、权限和可信度，避免把“用户偏好”“公司制度”“工具结果”混成同一类信息。

知识库不是一次导入就结束。文档版本、增量同步、去重、回滚和全量重建都会影响线上答案，具体可以看 [RAG 知识库文档如何更新：增量更新、版本控制、去重与全量重建](../rag/rag-knowledge-update.md)。如果问题需要跨文档关系、实体关系和全局摘要，传统向量检索不一定够用，可以继续看 [GraphRAG：用图结构补充向量检索](../rag/graphrag.md)。

## 可观测与评测：没有回放，就没有优化

### Trace 应该记录什么

AI 应用排查问题时，最怕只看到最终答案。

一次完整请求至少要记录可关联的元数据。原文只在确有回放需要、获得相应授权并配置加密、访问控制和保留期时保存：

| 类别   | 默认记录的元数据                                                    |
| ------ | ------------------------------------------------------------------- |
| Prompt | 模板名、版本、变量 Hash 或脱敏摘要、消息角色和长度                  |
| 检索   | 脱敏 Query 或 Hash、Chunk ID、分数、来源、权限过滤结果、Rerank 排名 |
| Memory | 命中的记忆 ID、来源、更新时间、置信度                               |
| Tool   | 工具名称、参数 Hash 或脱敏字段、权限结果、执行耗时、结果码、错误    |
| 模型   | 供应商、模型名、采样参数、输入输出 Token、finish reason             |
| 延迟   | 入口耗时、检索耗时、模型 TTFT、总耗时、工具耗时                     |
| 成本   | 输入成本、输出成本、缓存命中、按租户和场景归因                      |
| 结果   | 响应 Hash、结构化解析结果、用户反馈、评测分数                       |

如果使用 OpenTelemetry，可以分别用 `gen_ai.request.model` 和 `gen_ai.response.model` 记录请求的模型和实际返回的模型。字段名以项目使用的语义约定版本为准。具体如何记录调用链、排查错误回答，可以看看[AI 可观测性与 Trace](./ai-observability.md)。

### 评测应该怎么做

评测要有固定样本、明确的通过条件和可回放的目标版本。如何准备评测集、拆分 RAG 与 Agent 指标，以及把 LLM-as-Judge 接入 CI，可参见 [AI 应用评测体系](../llm-basis/llm-evaluation.md)。

只给最终答案打一个“好不好”的分数，无法解释问题发生在召回、生成还是工具执行。各环节可分别记录以下指标；不同平台名称可能不同，内部口径要保持一致：

- **Context Recall**：正确证据有没有被召回。
- **Context Precision**：放进上下文的片段有多少是有用的。
- **Faithfulness**：答案是否忠于给定证据。
- **Answer Relevancy**：答案是否回应了用户问题。
- **Tool Success Rate**：工具调用是否成功完成。
- **Format Valid Rate**：结构化输出是否能被解析。
- **Cost per Success**：每次成功回答的平均成本。

LLM-as-Judge 适合大规模初筛、回归对比和线上抽样，但它的判断不能代替关键业务的规则校验、人工复核和用户反馈。外部评测平台的接口和能力会变化，评测任务、样本和结果应保存在自己的数据模型中，平台负责执行或展示即可。

线上样本进入评测系统后的回放与发布链路为：

```text
线上失败样本 -> 进入数据集 -> 固定版本回放 -> 定位 Prompt/RAG/Tool/模型问题 -> 灰度新策略 -> 对比指标 -> 再发布
```

比如，要验证 v2 有没有解决报销标准答错的问题，可以固定模型、知识库快照和测试问题，只替换 Prompt。同时测试新制度生效前、当天和之后的出差记录，避免改对了新问题，原来能答对的老问题又答错了。

## 安全与合规：AI 应用的风险入口更多

AI 应用的安全面比传统 CRUD 系统更宽。因为用户输入、检索文档、工具返回、历史记忆都可能影响模型行为。

### 风险项要落到代码和流程里

| 风险             | 说明                                             | 处理建议                                 |
| ---------------- | ------------------------------------------------ | ---------------------------------------- |
| PII 泄露         | 日志、Prompt、评测集里包含手机号、身份证、邮箱等 | 入库前脱敏，敏感字段加密，最小化留存     |
| 权限绕过         | 检索或工具调用绕过业务 ACL                       | 检索前过滤，工具执行前二次鉴权           |
| Prompt 注入      | 用户或文档诱导模型忽略系统规则                   | 内容分区、指令优先级、注入检测、拒答策略 |
| 数据留存失控     | 模型请求和观测日志保存过久                       | 按租户和场景配置留存周期                 |
| 训练数据风险     | 把用户敏感数据用于微调或评测                     | 明确授权、脱敏、隔离、可删除             |
| 高风险动作误执行 | 模型误调用删除、支付、发信等工具                 | 风险分级、二次确认、审计和补偿           |

这里有个容易忽略的细节：**安全策略不能只写在 Prompt 里**。Prompt 可以提醒模型“不要泄露隐私”，但权限过滤、脱敏、审计、确认流必须由代码和基础设施强制执行。

### 第三方模型要单独管数据边界

如果请求会发往第三方模型，还要单独确认数据授权、区域、留存和训练使用策略。拿不准时，默认按最小化原则处理：能不发的字段不发，必须发的字段先脱敏或摘要化，并把留存周期写进配置和审计里。

Prompt 注入、上下文分区和工具权限其实是连在一起的，前面提到的 [Prompt Engineering](../agent/prompt-engineering.md)、[Context Engineering](../agent/context-engineering.md) 和 [MCP](../agent/mcp.md) 这几篇可以配合看。

如果系统已经允许 Agent 读取外部内容并调用写工具，还需要继续设计资源级鉴权、参数绑定审批、MCP Token、代码与网络隔离以及安全回归，详见 [LLM/Agent 安全实战](./llm-security.md)。

## Java 后端落地建议

如果用 Java 做生产级 AI 应用，更适合按“领域能力”拆模块，不要按供应商 SDK 拆模块。

### 模块拆分

| 模块               | 职责                                             |
| ------------------ | ------------------------------------------------ |
| `ai-api`           | 对外 REST/SSE/WebSocket 接口，请求鉴权和协议适配 |
| `ai-orchestrator`  | 业务编排、交互模式选择、任务状态机               |
| `ai-prompt`        | Prompt 模板、版本、灰度、渲染、回滚              |
| `ai-context`       | 上下文组装、Token 预算、历史压缩、上下文分区     |
| `ai-gateway`       | 模型路由、fallback、限流、熔断、成本统计         |
| `ai-rag`           | 知识库检索、权限过滤、Rerank、引用管理           |
| `ai-memory`        | 用户记忆写入、检索、冲突处理、过期策略           |
| `ai-tool`          | 工具注册、参数校验、执行、二次确认、审计         |
| `ai-eval`          | 数据集、评测任务、LLM-as-Judge、人工反馈         |
| `ai-observability` | Trace、指标、日志、成本、告警                    |

### 核心表设计

这组表不要求第一版全部建完，它主要说明生产系统里哪些数据要有归属。第一版至少要把请求 Trace、模型调用、Prompt 版本、RAG 召回记录落下来，后面排查问题才有材料。

| 表名               | 建议关键字段                                                                                                                                                          | 作用                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `ai_request_trace` | `id`、`request_id`、`tenant_id`、`user_id`、`scene_code`、`mode`、`status`、`total_latency_ms`、`error_code`、`created_at`                                            | 一次 AI 请求的主 Trace，记录用户、租户、场景、状态、耗时 |
| `ai_model_call`    | `id`、`request_id`、`provider`、`model_name`、`prompt_version_id`、`input_tokens`、`output_tokens`、`ttft_ms`、`latency_ms`、`finish_reason`、`error_code`            | 模型调用明细，记录模型、参数、Token、TTFT、错误          |
| `ai_context_item`  | `id`、`request_id`、`source_type`、`source_id`、`content_hash`、`token_count`、`inject_position`、`sensitivity_level`                                                 | 上下文条目，记录来源类型、来源 ID、Token、注入位置       |
| `ai_rag_chunk_hit` | `id`、`request_id`、`knowledge_base_id`、`doc_id`、`chunk_id`、`score`、`rank_no`、`acl_result`、`citation_url`                                                       | RAG 召回明细，记录分数、排名、文档权限、引用信息         |
| `ai_memory_item`   | `id`、`tenant_id`、`user_id`、`memory_type`、`content`、`source_type`、`source_id`、`evidence_hash`、`request_id`、`confidence`、`expires_at`、`status`、`updated_at` | 长期记忆条目，记录内容、来源证据、置信度、过期时间和状态 |
| `ai_tool_call`     | `id`、`request_id`、`tool_name`、`risk_level`、`arguments_hash`、`permission_result`、`confirm_status`、`execute_status`、`latency_ms`                                | 工具调用明细，记录工具、参数摘要、权限结果、执行结果     |
| `ai_eval_dataset`  | `id`、`name`、`scene_code`、`version_no`、`status`、`created_by`                                                                                                      | 评测集元信息                                             |
| `ai_eval_case`     | `id`、`dataset_id`、`input`、`expected_behavior`、`tags`、`difficulty`、`status`                                                                                      | 评测样本，包含输入、期望行为、标签                       |
| `ai_eval_run`      | `id`、`dataset_id`、`target_type`、`target_version`、`judge_config`、`status`、`started_at`、`finished_at`                                                            | 某次评测任务                                             |
| `ai_eval_result`   | `id`、`run_id`、`case_id`、`score`、`pass_status`、`judge_reason`、`error_code`                                                                                       | 单条样本评测结果                                         |

表设计有几个细节需要注意。

1. 同一次在线请求中的模型调用、工具调用和检索记录使用相同的 `request_id`。一个请求可能调用多次模型，所以不要把模型调用表的 `request_id` 设为唯一键。
2. 离线评测用 `run_id` 关联一批样本的结果。如果某个样本来自线上，可以额外保存原始请求的 `request_id`，便于定位当时的问题。
3. 大字段按需保存。确实需要保留 Prompt 原文、模型输出或工具返回值时，先脱敏，再放到有访问控制和保留期限的存储中。业务表里保留摘要或引用即可。
4. 按照常用的查询条件建索引。比如，经常按租户查询某段时间内的请求，可以考虑在 `ai_request_trace` 表上建立 `(tenant_id, created_at)` 联合索引。过期的调用记录也要定期清理或归档。

### 核心接口设计

```java
public interface ModelGateway {

    ModelResponse generate(ModelRequest request);

    Flux<ModelStreamEvent> stream(ModelRequest request);
}
```

如果项目没有用 WebFlux，`Flux<ModelStreamEvent>` 可以替换成 JDK `Flow.Publisher`、SSE emitter 或内部事件回调。重点是把“同步生成”和“流式事件”分成两个接口语义，不要让调用方猜返回值到底什么时候完整。

```java
public interface ContextAssembler {

    AssembledContext assemble(AiRequest request, ContextPolicy policy);
}
```

```java
public interface RagService {

    List<RagHit> retrieve(RagQuery query, PermissionScope permissionScope);
}
```

```java
public interface EvaluationService {

    EvalRunResult runDataset(EvalRunCommand command);
}
```

### 一个最小请求链路

```text
Controller
  -> RequestGuard 鉴权、限流、脱敏
  -> Orchestrator 选择同步/流式/异步
  -> ContextAssembler 拉取 RAG、Memory、历史
  -> PromptService 渲染模板版本
  -> ModelGateway 路由模型并记录 Token
  -> OutputParser 校验结构化输出
  -> TraceService 写入观测数据
```

企业知识库问答的第一版可以先实现 `ai-api`、`ai-prompt`、`ai-gateway`、`ai-rag` 和 `ai-observability`。Memory、Tool、Eval 随业务需要再加入；但每次请求的 Trace 与实际使用的 Prompt 版本应从第一版就记录，否则线上答案出问题时没有可用的排查材料。

如果想从 Java 后端调用大模型 API 的细节入手，可以先看 [大模型 API 调用工程实践](../llm-basis/llm-api-engineering.md)；如果团队准备把模型调用统一成基础设施，建议把 [大模型网关详解](./llm-gateway.md) 单独读一遍。

## 面试怎么讲这套架构

可以从开头的报销问题讲起。假设公司规定按出差当天的标准报销，用户只说“上周出差”。你会直接查最新的报销制度，还是先问清出差日期？如果用户说了日期，怎么让检索结果同时满足分公司和生效时间这两个条件？如果最终还是答错了，怎么查到模型当时看到的条款？

把这几个问题讲清楚，也就把权限控制、上下文组装、知识库版本管理和调用链追踪串起来了。

如果你是按面试路线复习，可以直接看 [AI 系统设计面试题总结](../interview-questions/ai-system-design-interview-questions.md)。RAG、Agent 和大模型基础也分别有 [RAG 面试题总结](../interview-questions/rag-interview-questions.md)、[AI Agent 面试题总结](../interview-questions/agent-interview-questions.md) 和 [大模型基础面试题总结](../interview-questions/llm-interview-questions.md)。

## 高频面试问题

**1. Prompt Demo 到生产系统最大的差距是什么？**

Demo 验证的是模型能否完成一次回答。生产系统还要处理超时和降级、租户与资源权限、Token 成本、调用 Trace、评测回放以及敏感数据留存。

**2. 为什么需要模型网关？**

模型网关把供应商 API 差异收敛在一处，并负责模型路由、fallback、限流、熔断、Token 预算、成本统计和观测。业务服务因此不必分别耦合各家模型 API。

**3. 同步、流式、异步怎么选？**

能在客户端超时内稳定完成的短任务可同步返回；聊天和长答案需要尽早反馈时使用流式；报告生成、批处理和多工具任务放入异步队列。判断依据是耗时、是否需要首字反馈，以及失败后是否需要重试和恢复。

**4. Prompt 为什么要做版本管理？**

Prompt 会改变输出、检索策略、工具调用和 Token 消耗。版本号使线上请求能够关联到具体内容，也让灰度、回滚、审计和离线回放有明确对象。

**5. Tool Calling 的安全边界在哪里？**

模型只产生工具调用意图。参数校验、资源级权限校验、敏感操作确认和审计日志都由后端系统执行。

**6. RAG 和 Memory 有什么区别？**

RAG 查询企业文档、产品手册等共享知识；Memory 保存用户偏好、历史决策等个性化长期事实。两类结果可以同时使用，但要分区注入并分别处理权限、来源和过期时间。

**7. AI 应用可观测要看哪些指标？**

一次请求至少关联 Prompt 版本、检索命中、工具调用、模型输出、输入输出 Token、TTFT、总延迟、成功与错误状态、成本和评测分数。

**8. LLM-as-Judge 能不能替代人工评测？**

不能。它可以承担自动化回归、线上抽样和大规模初筛；关键业务仍需规则校验、人工复核和用户反馈闭环。

## 总结

公司内部问答系统的第一版，可以先把检索范围、制度生效日期和答案引用处理好。再挑几条容易答错的问题，记录每次请求用到的 Prompt 版本、文档版本和模型，改动后重新跑一遍。等到用户还想查询报销进度、提交报销申请时，再接入业务工具，分别处理查询权限、提交确认和重复请求。

## 参考资料

JavaGuide 相关阅读：

- [AI 应用开发知识体系：大模型、Agent、RAG、MCP、Prompt 工程与系统设计](../README.md)
- [AI 系统设计专题：生产级架构、模型网关、评测治理与语音 Agent](./README.md)
- [大模型基础专题：运行机制、API 调用、结构化输出与评测](../llm-basis/README.md)
- [RAG 专题：文档处理、向量数据库、GraphRAG、检索优化与知识库更新](../rag/README.md)
- [AI Agent 专题：Agent Loop、Memory、Prompt、Context、MCP 与 Skills](../agent/README.md)

- [OpenAI API 官方文档](https://developers.openai.com/api/docs)
- [OpenAI Function Calling 官方文档](https://developers.openai.com/api/docs/guides/function-calling)
- [OpenAI Streaming 官方文档](https://developers.openai.com/api/docs/guides/streaming-responses)
- [OpenAI Evals 官方文档](https://developers.openai.com/api/docs/guides/evals)
- [OpenAI Agents SDK 观测与集成](https://developers.openai.com/api/docs/guides/agents/integrations-observability)
- [Anthropic Tool Use 官方文档](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Anthropic Prompt Caching 官方文档](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Google Gemini Function Calling 官方文档](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/tools/function-calling)
- [Google 生成式 AI 评测官方文档](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/evaluation-overview)
- [Google RAG Grounding 官方文档](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/grounding/ground-responses-using-rag)
- [Langfuse Observability 官方文档](https://langfuse.com/docs/observability/overview)
- [Langfuse Prompt Management 官方文档](https://langfuse.com/docs/prompt-management/overview)
- [LangSmith Evaluation 官方文档](https://docs.langchain.com/langsmith/evaluation)
- [OpenTelemetry GenAI 属性注册表](https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/)
