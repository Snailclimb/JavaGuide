---
sitemap: false
head:
  - - meta
    - name: robots
      content: noindex, nofollow
---

# AI 内容规划 TODO

最近整理：2026-12-19

配套素材索引为本地 `MATERIALS.md`，该文件被 Git 忽略，不属于普通提交内容。写新文章前先查素材索引和现有正文，避免重复检索、重复讲解。

## 已完成或已补齐（2026-11-06）

| 内容                                                   | 状态                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| `llm-basis/llm-evaluation.md`                          | 已有通用评测体系；本轮补合成问题、参考答案核验与语义去重                    |
| `system-design/llm-gateway.md`                         | 已有模型网关、调用治理与成本管理                                            |
| `system-design/llm-security.md`                        | 安全正文与专题入口已存在，从旧待办移出                                      |
| `system-design/ai-observability.md`                    | 正文已存在；补 AI 总览入口，并按 2.0.2 官方文档修正流式 Span 限制的适用范围 |
| `rag/rag-evaluation.md`                                | 正文与子专题、侧栏、AIGuide 入口已存在，本轮补 AI 总览入口                  |
| `agent/workflow-graph-loop.md`                         | 补售后申请的等待、分支、状态与恢复案例                                      |
| `agent/loop-engineering.md`                            | 补重复修改的证据比较、回退与重新规划                                        |
| `agent/multi-agent.md`                                 | 已有通信、并发、检查点、接管与恢复，本轮复用，不重复扩写                    |
| `agent/skills.md`                                      | 补任务绑定版本、资源一致性、撤销与来源冲突案例                              |
| `agent/context-engineering.md`                         | 补压缩前后材料、失败摘要与静态核验                                          |
| `interview-questions/agent-project-interview-guide.md` | 已有项目表达、稳定性与失败复盘，本轮继续复用                                |
| `system-design/ai-application-architecture.md`         | 补 Java/Python 服务职责、异步任务过程与取消语义                             |
| `system-design/ai-voice.md`                            | 已有语音链路和面试题入口                                                    |
| `framework/README.md`、`framework/spring-ai.md`        | 新增框架专题与售后问答案例，弱化代码，按 Spring AI 2.0.2 文档说明行为       |
| `rag/embedding-reranker.md`                            | 新增候选约束、独立对照、逐题比较与更换依据，不提供虚构实测结论              |
| 面试题与导航                                           | 将本轮问题关联到正文小节；同步 AI 总览、子专题、侧栏和 AIGuide README       |

本轮完成主干内容补强与导航整理，不代表所有历史文章的版本相关事实均已重新核验。教学案例采用静态内容审阅，未运行模型评测或性能实验。

## 后续选题

P0 优先整理，P1 为后续选题，P2 为选题储备。标注「补充」的内容并入已有文章，其余文件名为拟定路径。

### AI 应用框架

建议把「Java AI 框架」改为「AI 应用框架」，保留 `framework/` 路径。先用一篇总览讲清 Java 和 Python 开发者都关心的框架概念与选型。具体框架按「一个框架一篇综述」规划，单个机制或常见疑问放在文内小节。

写法参考 [AI Agent 核心概念](./agent/agent-basis.md)。从一个熟悉的问题引出主题，围绕读者会追问的几个问题组织小节。先给结论，再用同一个例子串起核心概念、工作原理和适用场景，最后回到开头的问题。图表和短代码只用来解释容易混淆的地方，不安排项目实战分享、安装配置教程或双语言示例工程。

#### P0 总览篇《AI 应用框架核心概念与选型》

计划文件为 `framework/ai-framework-selection.md`。开头沿用商城售后助手。查退货政策、查用户订单、提交退货申请都能出现在同一个对话框里，为什么有的步骤直接调接口就够了，有的需要检索，还有的要等用户确认？

建议按以下小节展开。

1. **什么是 AI 应用框架？** 从直接调用模型 SDK 说起。随着模型、知识库和工具增多，哪些重复工作值得交给框架？引入框架又增加了哪些依赖和排障成本？
2. **AI 应用框架有哪些核心组件？** 用一张图串起模型接口、消息、结构化输出、检索器、会话记忆和工具。用「拆封了还能退吗」说明历史消息、政策条款和订单事实各自提供什么信息。
3. **用户只问了一次，为什么模型可能被调用多次？** 用查订单的过程表区分模型提出工具请求、框架分发调用、业务服务校验权限和模型根据结果作答。顺带解释工具失败后谁决定重试或停止。
4. **什么时候需要 Agent 和工作流？** 对照订单详情页直接查单、对话中由模型选择工具、提交申请后等待审批三种流程。引出状态、分支和检查点，解释恢复执行与防止重复建单的区别。
5. **Java 和 Python 项目怎么选框架？** 按任务列出直接用 SDK、引入应用框架和使用图编排的适用条件与代价。对照两种语言的代表性方案，说明哪些可以组合使用。开源项目清单复用 [Java AI 开源项目选型](../open-source-project/machine-learning.md)。
6. **总结**。回到开头的三个需求，逐一说明哪些交给框架、哪些保留在业务服务里，以及需求变复杂后何时值得调整选型。

#### 各框架综述

每篇都应让读者了解框架的定位、主要抽象、组件如何协作、常见误区以及同类方案的取舍。以下列出各篇的内容重点和适合放在文内的问题。

**P0 · Spring AI 核心概念与工作原理**（补充 [framework/spring-ai.md](./framework/spring-ai.md)）

- Spring AI 与 Spring Boot、模型厂商 SDK、Spring AI Alibaba 分别是什么关系？哪些能力可以直接复用已有的 Spring 服务？
- `ChatClient`、`ChatModel`、Prompt 和 Advisor 如何配合？把「Spring AI 如何组织一次模型请求」放在这里，串起同步调用、流式返回与结构化输出。
- 会话记忆、向量存储和检索增强如何协作？为什么补了历史消息，检索仍可能找错政策？哪些工具消息会进入记忆？
- 工具如何注册、选择和执行？直接调用业务方法与交给模型选择工具各适合什么场景？最后比较 Spring AI、LangChain4j 和直接使用 SDK 的取舍。

**P0 · LangChain 核心概念与工作原理**（`framework/langchain.md`）

- 以 Python 生态为主，说明 LangChain 与模型 SDK、Pydantic、LangGraph 的关系。哪些需求直接使用模型 SDK 就可以满足？
- 模型、消息、工具、结构化输出和中间件如何协作？模型生成的结果满足类型约束，为什么仍可能答错？
- 检索、短期记忆和 Agent 循环各自解决什么问题？固定流程和由模型决定下一步有什么区别？
- 什么时候使用现成的 Agent 抽象，什么时候需要直接控制底层执行流程？用这个问题衔接 LangGraph 篇。

**P0 · LangGraph 核心概念与执行机制**（`framework/langgraph.md`）

- 什么是 LangGraph？它与 LangChain、普通工作流和 Agent 有什么关系？哪些任务值得用图表示？
- State、Node 和 Edge 如何描述任务？图编译后如何执行？用审核与修改解释顺序、条件分支、循环和终止条件。
- 多个节点并行更新同一字段时怎么办？解释执行步骤、状态合并规则和子图的职责。
- LangGraph 如何保存状态、暂停和恢复任务？把线程标识、检查点、人工介入和节点重新执行放在同一节，说明恢复后为什么仍可能产生重复操作。
- 哪些场景普通业务代码就够了？哪些场景值得承担持久化、并发协调和故障恢复的成本？通用图概念复用 [Workflow、Graph 与 Loop](./agent/workflow-graph-loop.md)。

#### P1 其他 Java 框架综述

1. **LangChain4j 核心概念与工作原理**（`framework/langchain4j.md`）。介绍模型接口、AI Services、会话记忆、工具和 RAG。以一个 Java 接口方法为线索，解释参数怎样组成消息、模型输出怎样映射为返回对象、异常怎样传递。最后比较声明式接口与 Spring AI `ChatClient` 的取舍。
2. **Spring AI Alibaba 核心概念与架构**（`framework/spring-ai-alibaba.md`）。梳理与 Spring AI 的关系、Agent 与 Graph 的分工、工具和上下文管理、单 Agent 与多 Agent 编排。把状态合并、人工中断和恢复作为工作流小节，与 LangGraph 的比较复用[已有 API 对照](./agent/workflow-graph-loop.md#框架概念对照)。

#### P2 其他框架综述储备

1. **LlamaIndex 核心概念与工作原理**（`framework/llamaindex.md`）。围绕文档如何变成可追溯的回答，串起数据摄取、节点、索引、检索器、查询引擎和答案合成。比较 LlamaIndex、LangChain 与自行组合检索组件的适用场景。
2. **OpenAI Agents SDK 核心概念与运行机制**（`framework/openai-agents-sdk.md`）。从 Agent、Runner、工具和会话讲到运行循环、任务移交、输入输出检查、人工审批和追踪。用同一任务比较移交控制权与把另一个 Agent 当作工具调用的区别。
3. **AgentScope Java 核心概念与架构**（`framework/agentscope-java.md`）。梳理模型、消息、Agent、工具和记忆之间的关系，再讲多 Agent 协作、执行状态与中断。结合 Java 后端已有的服务和工作流说明适用范围。

#### 选题合并与阅读入口

- Python 生态入门并入总览和 LangChain 篇，工具调用循环并入总览和各框架的执行机制小节。通用参数校验复用[结构化输出与 Function Calling](./llm-basis/structured-output-function-calling.md)。
- 框架升级后的消息顺序、工具调用次数、取消与恢复行为，放入 [AI 应用评测体系](./llm-basis/llm-evaluation.md#接入-ci-的自动化回归)的回归测试小节。
- 文章就绪后再调整[框架专题入口](./framework/README.md)。总览之后，Java 读者可从 Spring AI 或 LangChain4j 开始，Python 读者可从 LangChain 开始。需要显式编排时再读 Spring AI Alibaba 或 LangGraph。

### 其他专题

| 优先级 | 选题                                  | 核心内容                                                                                            | 计划文件                                               |
| ------ | ------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| P1     | 大模型怎么选？                        | 用同一批任务比较回答质量、工具调用准确性、首 Token 延迟和单次成功任务成本，说明样本与结论的适用范围 | `llm-basis/llm-model-selection.md`                     |
| P1     | 大模型推理为什么慢、为什么占显存？    | 区分预填充与逐 Token 生成，说明模型权重、量化、KV Cache、批处理和并发如何影响延迟与吞吐量           | `llm-basis/llm-inference.md`                           |
| P1     | 托管模型 API 与自部署推理服务怎么选？ | 比较数据边界、硬件容量、流量波动和运维成本，说明 Ollama、vLLM 等方案的适用场景及接口兼容性          | `system-design/llm-serving.md`                         |
| P2     | 多模态模型如何理解图像、音频和视频？  | 解释输入表示、分辨率、采样和上下文预算对识别效果与成本的影响                                        | `llm-basis/multimodal-llm.md`                          |
| P2     | 多模态 RAG 如何找回表格与图片证据？   | 比较文本摘要检索与多模态检索，分析跨页表格、图文关联丢失和原文定位问题，避开已有文档解析内容        | `rag/rag-multimodal.md`                                |
| P2     | Prompt、RAG、微调与蒸馏怎么选？       | 区分补充知识、调整行为和降低推理成本等目标，比较数据要求、更新频率与验证依据                        | `rag/finetune-vs-rag.md`                               |
| P2     | AI 文档抽取如何发现漏读和错填？       | 比较 OCR、版面解析与视觉模型的适用范围，说明字段来源、缺失值和跨字段核验                            | `system-design/document-extraction.md`                 |
| P2     | Text-to-SQL 生成的查询能直接执行吗？  | 讨论表结构选择、业务指标歧义、查询权限、资源限制和结果核验                                          | `system-design/text-to-sql.md`                         |
| P2     | AI 报表如何保证数字和结论一致？       | 区分指标计算与文字解读，讨论聚合口径、数据来源、图表选择和结论追溯                                  | `system-design/ai-reporting.md`                        |
| P2     | 工单分类正确就能自动分派吗？          | 补充分类结果、业务规则与转人工条件的关系，复用已有工单示例                                          | 补充 `llm-basis/structured-output-function-calling.md` |
| P2     | AI 长任务断线或取消后会怎样？         | 补充任务状态与事件订阅的区别、重复投递、取消竞态及恢复后的结果核对                                  | 补充 `system-design/ai-application-architecture.md`    |
| P2     | AI 应用中的缓存怎么选？               | 区分 Prompt 缓存、结果缓存和语义缓存，分析租户隔离、知识更新与相似问法误命中                        | `system-design/ai-caching.md`                          |
| P2     | MCP 协议进阶                          | 对照协议修订版本与扩展状态，先确认现有 MCP 和安全文章尚未覆盖的能力                                 | `agent/mcp-advanced.md`                                |
| P2     | AI 应用的数据合规边界                 | 按地区、业务和数据流核对官方法规及平台条款，明确结论适用范围                                        | `system-design/ai-compliance.md`                       |

## 维护规则

1. 新增文章后，同步检查 AI 总览、子专题 README、侧栏、面试题、AIGuide README、本地素材索引和本文。
2. 现有章节已经回答的问题，优先补精确链接。工具调用与 Agent 评测继续复用现文，不另建同义专题。
3. 写面向读者的文章时不要链接内部维护文档；内部维护文档保留 `sitemap: false` 和 `noindex, nofollow`。
4. 模型、平台能力、价格、上下文窗口、API 参数等易变信息写入前重新核对官方文档，记录适用版本与核对日期。
5. 完成一项后从待办移入已完成。Git 跟踪文件与被忽略的本地维护文件分别检查，不能只依赖 Git diff。
