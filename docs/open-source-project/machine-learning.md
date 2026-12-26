---
title: Java 优质开源 AI 项目
description: 从模型接入、Agent 与工作流编排、JVM 模型推理三个方向比较 Java AI 开源项目，说明 Spring AI Alibaba 的维护状态，并结合 AI 模拟面试 2.0 和 PaiAgent 介绍实际用法。
category: 开源项目
icon: "mdi:robot-outline"
---

给现有的 Spring Boot 应用加一个简历评分接口，后端需要把简历和评分要求发给模型，再把回复转成页面能展示的分数和建议。给知识库做问答，还要从自己的资料里检索证据。要让助手查资料、调用工具、等人工确认后继续执行，就得考虑谁来保存进度、决定下一步。三种需求都用大模型，选框架时要看的能力各不相同。

| 你要做什么                                               | 可以先看                                        | 用什么验证                                                 |
| -------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------- |
| 在 Java 服务里接入模型、返回结构化数据或做知识库问答     | Spring AI、LangChain4j                          | 用一份真实输入跑通，检查返回的字段，或核对答案引用的原文。 |
| 编排多步任务、调用工具、跨步骤保存状态                   | Spring AI Alibaba、LangGraph4j、AgentScope Java | 让任务在中间一步暂停，看恢复后能否接着运行。               |
| 在自己的 Java 进程中加载模型推理，或用现有数据训练分类器 | DJL、Smile                                      | 用一批已知结果的样本测准确率、延迟和内存占用。             |

## 模型接入与知识库问答

### Spring AI

[Spring AI](https://spring.io/projects/spring-ai) 是 Spring 官方的 AI 应用框架。如果项目已经使用 Spring Boot，可以从一个现有的 Service 入手。用 `ChatClient` 分别传入评审规则和简历正文，再用 `entity()` 按 Java 类型读取评分。格式校验能检查回复是否符合字段约定，五项明细加起来是否等于总分，还要由业务代码核对。

做知识库问答时，应用可以通过 `VectorStore` 找到与问题相关的文档片段，把片段随问题交给模型。可以在测试手册里写一条专用规则，例如“演练账号的有效期为 9 天”，然后问助手账号多久到期。如果检索结果里没有这段规则，先查文档切分和检索条件。如果已经找到了原文，回答却给出别的天数，再查传给模型的上下文。用同一份材料就能分别检验检索和回答两个环节。

### LangChain4j

[LangChain4j](https://docs.langchain4j.dev/) 提供模型接入、工具调用和检索增强生成（RAG）等能力。在普通 Java、Spring Boot 或 Quarkus 项目里，都可以用它的 AI Services 把模型调用声明为 Java 接口。比如把简历评分定义为一个接收正文、返回评分对象的方法，调用方就能像使用其他业务接口一样使用它。

在 Spring AI 和 LangChain4j 之间选时，可以拿同一个功能试写：团队想直接控制每次请求里的系统消息、用户消息和返回值，可以先看 Spring AI 的 `ChatClient`。希望用接口签名表达一组 AI 服务，可以先看 LangChain4j 的 AI Services。两者都能接多种模型，仍要用计划上线的模型验证工具调用和结构化输出。

### Solon AI 与 Agents-Flex

[Solon AI](https://github.com/opensolon/solon-ai) 可以嵌入已有 Java 应用，提供聊天、文档切分、检索和重排等组件。已有 Solon 服务要给产品手册加问答，可以先用它跑通从导入文档到返回相关片段的过程。

[Agents-Flex](https://github.com/agents-flex/agents-flex) 的核心模块支持 Java 8，可用于普通 Java 或 Spring Boot 应用。维护旧系统时，先确定需要聊天、Embedding 还是流式输出，再核对相应模块及模型适配器的 JDK 要求。只验证核心包能启动，还不足以判断整套依赖能否接入。

## Agent 与工作流编排

以报告审核为例，提交、审核、发布的顺序由业务规定，退回时还要记住哪一版报告需要修改。这样的流程适合画成带状态的图。审核中如果要查资料，查哪个系统、查完是否还要补证据，可以交给能调用工具的 Agent。一套应用里可以同时用两种方式：把“等待人工批准”写成固定步骤，把“收集证据”交给其中一个节点。

### Spring AI Alibaba

[Spring AI Alibaba](https://github.com/alibaba/spring-ai-alibaba) 建在 Spring AI 之上。项目提供 Graph 和 Agent Framework：前者适合把检索、审核、生成等步骤及其流转条件写成图，后者提供能调用工具的 Agent。以知识库助手为例，业务可以规定“生成答案前必须检索”，也可以把检索注册成工具，让 Agent 根据当前问题决定是否调用。

**维护状态（2026 年 12 月 1 日核对）：主项目仍在发布正式版。** 11 月 27 日发布的 [v2.0.3.0](https://github.com/alibaba/spring-ai-alibaba/releases/tag/v2.0.3.0) 对应 Spring AI 2.0.3。11 月 29 日发布的 [v2.1.0.1](https://github.com/alibaba/spring-ai-alibaba/releases/tag/v2.1.0.1) 对应 Spring AI 2.1.0 和 Spring Boot 4.2.0，还改进了长工作流的恢复能力。确实已经归档的是[旧 Admin 仓库](https://github.com/spring-ai-alibaba/spring-ai-alibaba-admin#readme)，其 README 说明源码已迁入主仓库。跟旧教程接依赖时，先查项目使用的 Spring AI 和 Spring Boot 版本，再对照相应发布说明。

![Spring AI Alibaba 的 Agent 框架、Graph 与底层模型集成](https://oss.javaguide.cn/github/javaguide/open-source-project/ai/springai-alibaba-architecture-new.png)

### AgentScope Java

[AgentScope Java](https://github.com/agentscope-ai/agentscope-java) 适合下一步动作取决于工具返回结果的任务。比如排查一次订单延迟，助手先查状态，得知库存已扣减后，再决定查发货记录还是支付回调。`ReActAgent` 可以在模型判断和工具执行之间循环。试用时最好看一次完整的工具调用记录，确认它查了什么、何时结束、遇到需要人工确认的操作会怎样处理。

### LangGraph4j 与 Embabel Agent

[LangGraph4j](https://github.com/langgraph4j/langgraph4j) 用节点、状态和条件边表达任务流程，可搭配 Spring AI 或 LangChain4j。如果团队能画出审核流程，并明确规定“退回补材料后要重新审核”，这条规则就适合写成图上的一条边。

[Embabel Agent](https://github.com/embabel/embabel-agent) 从另一端入手：开发者声明有哪些动作、各自需要和产生哪些对象，以及最终要得到什么。框架据此规划执行路径。例如，目标是生成一份经过审核的报告，已有初稿和从零开始所需的步骤就可以不同。

## JVM 模型推理与机器学习

### Deep Java Library（DJL）

[DJL](https://github.com/deepjavalibrary/djl) 提供在 Java 中加载、训练和运行深度学习模型的 API。要在服务内部给图片分类，可以先用选定的推理引擎加载模型，跑一张已知标签的图片，再测批量推理。落地时除了看 Java 接口，还要确认模型格式、引擎和部署机器上的本地依赖能配合使用。

### Smile

[Smile](https://github.com/haifengl/smile) 提供分类、回归、聚类等机器学习算法。如果已有带标签的表格数据，比如每笔订单的金额、下单频率和风险标签，可以用 Smile 训练分类模型，留出一批样本检验误判率。这类项目的起点是特征、标签和评估数据。

## 实战

<!-- markdownlint-disable-next-line MD033 -->

<span id="智能面试平台"></span>

### AI 模拟面试 2.0

[interview-guide](https://github.com/Snailclimb/interview-guide) 用 Spring Boot 和 Spring AI 实现简历评分、模拟面试和知识库问答。读源码可以跟一份首次上传的简历走一遍。后端先提取正文，把原件存入 RustFS，再把正文和对象键写入 PostgreSQL。Redis Stream 投递评分任务后，消费者按简历 ID 取出正文、调用模型，最后保存报告。在同一项目里看知识库问答，还能看到 pgvector 检索文档片段的用途。

![AI 模拟面试 2.0 的前端、后端、模型服务与存储架构](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/interview-guide-architecture-diagram.png)

### AI 工作流编排系统

[PaiAgent](https://github.com/itwanger/PaiAgent) 提供可视化流程编辑器，使用 Spring AI 对接模型，支持自研 DAG 引擎和 LangGraph4j 状态图引擎。可以先在画布上把输入、模型和输出节点连起来，运行后对照节点间传递的数据，再去看执行引擎怎样确定顺序。一张流程图就能把模型调用和任务编排两层代码串起来。

![PaiAgent 的可视化编辑器、工作流引擎与模型接入架构](https://oss.javaguide.cn/github/javaguide/open-source-project/ai/paiagent-architecture-diagram.jpg)

## 总结

给已有 Java 服务加简历评分或知识库问答，可以先从 Spring AI 或 LangChain4j 入手，拿一份简历核对评分字段，或拿一条手册规则核对答案出处。等到任务需要跨步骤保存进度，再看编排框架：业务规定的审批顺序适合写进工作流，依赖工具结果的下一步可以交给 Agent。如果手上的任务是用标注数据训练分类器，或在自己的机器上运行模型，则应从 Smile 的算法或 DJL 的推理引擎入手。

读实战源码也可以沿用这个思路。想弄清模型回复怎样变成业务数据，就在 interview-guide 里跟一份简历走到评分入库。想弄清多个步骤怎样协作，就在 PaiAgent 里跟一份输入走到最后一个节点。选定框架后，再用项目实际的 JDK、Spring Boot 版本和一份能核对结果的样本跑通这条路径。
