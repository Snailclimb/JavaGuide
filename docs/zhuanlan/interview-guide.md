---
title: 大模型实战项目 + Agent实战项目：Spring AI 面试平台与 RAG 知识库
description: 用 Java 25、Spring Boot 4.1 和 Spring AI 2.0 开发 InterviewGuide，结合开源代码学习简历评分、文字与语音面试、RAG 检索评测、Redis Stream 任务重试和多用户数据隔离。
category: CGuide
star: 5
head:
  - - meta
    - name: keywords
      content: InterviewGuide,Spring AI实战,Java AI项目,大模型实战项目,AI模拟面试,RAG知识库,语音面试,Agent Skills,Redis Stream,简历分析
---

<!-- markdownlint-disable-next-line MD033 -->
<CGuideBookCard book-id="interview-guide" />

假设你在简历里写了“用 `CompletableFuture` 并行查询多个服务，缩短了接口响应时间”。面试官看完，很可能接着问你，线程池多大？其中一个服务超时了，接口还能返回吗？

**InterviewGuide 2.0** 可以根据简历里的项目经历出题。你可以打字回答，也可以直接和 AI 面试官语音对话。遇到答不好的问题，还能把自己的复习笔记上传到知识库，针对薄弱的部分再练一场。

![AI 面试官根据简历中的并行查询经历出题](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-mock-interview.png)

前后端代码都已开源，可以从 [GitHub](https://github.com/Snailclimb/interview-guide) 或 [Gitee](https://gitee.com/SnailClimb/interview-guide) 下载。配套图文教程在 CGuide 的[《AI 模拟面试项目实战（2.0 版）》](https://cguide.cn/books/interview-guide/)。

## 项目介绍

项目使用 **Java 25、Spring Boot 4.1 和 Spring AI 2.0**。如果你写过 Spring Boot 接口，会用 SQL 查数据，可以先挑一个感兴趣的功能来做。

- **简历评分**。上传 PDF 或 Word 简历，查看分项评价和修改建议，再把报告导出为 PDF。2.0 接入了 Spring Security，支持多账号登录，用户只能访问自己的简历。
- **模拟面试**。选择岗位方向，或者粘贴职位描述，结合简历生成面试题。面试结束后，查看每道题的回答、评分和改进建议。
- **知识库问答与专项面试**。上传学习笔记，核对回答引用的原文。还可以把笔记转成题库，审核参考答案和追问，再按方向和难度组题。
- **面试安排**。从面试邀请中提取公司、岗位、时间和会议链接，放到日历里管理。

## 配套教程内容安排

| 章节             | 跟着源码解决的问题                                                               |
| ---------------- | -------------------------------------------------------------------------------- |
| 简历评分         | 文档怎么解析？模型返回的评分格式不对怎么办？任务重试后，旧结果还能写进数据库吗？ |
| 模拟面试与知识库 | 怎么同时考察简历和岗位要求？语音面试怎么追问？如何验证 RAG 找到了正确的原文？    |
| 项目经历与面试题 | 怎么介绍项目来源、解释技术选型、用测试结果说明自己做过的改动？                   |

[查看完整教程目录](https://cguide.cn/books/interview-guide/#book-toc)

## 系统架构

前端用 React 和 TypeScript，后端用 Spring Boot。以简历上传为例，RustFS 保存原件，PostgreSQL 保存简历正文和分析结果，Redis Stream 把评分任务交给后台处理。上传接口返回后，用户可以先离开页面，稍后再回来查看报告。

![InterviewGuide 系统架构](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/interview-guide-architecture-diagram.png)

### 评分任务超时后，旧结果会覆盖新结果吗？

假设第一次评分迟迟没有返回，系统回收了这个任务，另一个消费者接手重试。此时两次模型调用处理的是同一份简历，单靠简历 ID 区分不了哪个结果应该保存。

项目会给每次执行分配一个 `attemptId`。可以对照 [ResumePersistenceService](https://github.com/Snailclimb/interview-guide/blob/master/app/src/main/java/interview/guide/modules/resume/service/ResumePersistenceService.java) 的 `saveAnalysisIfOwned()` 看它怎么处理。

1. 在事务里锁定这份简历的记录。
2. 检查状态是否仍为 `PROCESSING`，再比较数据库里的执行编号和当前消费者持有的 `attemptId`。
3. 两项都匹配才保存评分。只要重试任务已经接手，旧消费者即使先拿到模型结果，也不能写入。

这里值得自己试一次。让第一次评分晚一点返回，等第二次任务接手后再放行它，检查数据库里最后保存了哪一份报告。

### 怎么兼顾简历题和岗位题？

如果把简历和岗位要求一起交给模型，有时整场面试都在追问同一个项目。文字面试把两类题分开生成，再合并成一份题单。

例如，带着简历创建一场 10 道主问题的面试，[InterviewQuestionService](https://github.com/Snailclimb/interview-guide/blob/master/app/src/main/java/interview/guide/modules/interview/service/InterviewQuestionService.java) 会安排两路并行调用。一路根据简历出 6 道项目题，另一路根据岗位 Skill 出 4 道方向题。可以用同一份简历分别创建 Java 后端和测试开发两场面试，比较生成的题目有什么区别。

### 知识库里明明有答案，AI 为什么没答出来？

先看送给模型的文档片段。比如你问“线程池队列满了怎么办”，切出来的第一段只有线程池参数，下一段才是拒绝策略。如果检索结果只有第一段，模型就没看到笔记里的答案。

项目提供了 [RAG 评测题集](https://github.com/Snailclimb/interview-guide/blob/master/app/src/test/resources/rag-eval/dataset-v1.jsonl)。可以固定文档、分块方式和向量模型，把每道题取回的片段数从 4 调到 8，再对照标注的出处检查两件事。

- 原来没找到的证据，有多少排在第 5 到第 8 位？
- 已经找到证据的题，回答有没有正确引用它？多给几个片段后，有没有引入干扰？

第一步检查检索，第二步检查生成。两步分开，才知道接下来该调整分块和检索参数，还是改提示词。相关概念可以看 [JavaGuide 的 RAG 评测文章](../ai/rag/rag-evaluation.md)。

## 技术栈

### 后端技术

| 技术                  | 版本                | 说明                                       |
| --------------------- | ------------------- | ------------------------------------------ |
| Spring Boot           | 4.1.0               | 应用框架                                   |
| Java                  | 25                  | 开发语言（虚拟线程）                       |
| Spring AI             | 2.0.0               | AI 集成框架、OpenAI 兼容模型接入           |
| Spring Security       | 随 Spring Boot 管理 | 登录认证、访问控制                         |
| PostgreSQL + pgvector | 14+                 | 关系数据库 + 向量存储（Compose 默认 PG16） |
| Redis + Redisson      | 6+ / 4.0.0          | 缓存 + 消息队列（Stream）                  |
| Apache Tika           | 2.9.2               | 文档解析                                   |
| iText 8               | 8.0.5               | PDF 导出                                   |
| MapStruct             | 1.6.3               | 对象映射                                   |
| SpringDoc OpenAPI     | 3.0.2               | API 接口文档                               |
| DashScope SDK         | 2.22.7              | 语音识别/合成（Qwen3 ASR/TTS）             |
| AWS S3 SDK            | 2.29.51             | S3 兼容对象存储（MinIO/RustFS）            |
| spring-ai-agent-utils | 0.10.0              | Skill 资源加载、Advisor 能力扩展           |
| WebSocket             | -                   | 语音面试实时双向通信                       |
| Gradle                | 9.6.1               | 构建工具                                   |

### 前端技术

| 技术               | 版本  | 说明             |
| ------------------ | ----- | ---------------- |
| React              | 18.3  | UI 框架          |
| TypeScript         | 5.6   | 开发语言         |
| Vite               | 5.4   | 构建工具         |
| Tailwind CSS       | 4.1   | 样式框架         |
| React Router       | 7.11  | 路由管理         |
| Framer Motion      | 12.23 | 动画库           |
| Recharts           | 3.6   | 图表库           |
| Lucide React       | 0.468 | 图标库           |
| React Big Calendar | 1.19  | 面试日历组件     |
| React Markdown     | 9.0   | Markdown 渲染    |
| React Virtuoso     | 4.18  | RAG 聊天虚拟列表 |
| pnpm               | 10.26 | 前端包管理器     |

## 技术选型常见问题解答

### 为什么选择 Spring AI？

简历评分、模拟面试和知识库问答都要调用模型。项目用 Spring AI 的 `ChatClient` 组织请求，通过 `LlmProviderRegistry` 管理模型配置。评分需要的是能保存和展示的结构化数据，可以用 `BeanOutputConverter` 描述目标格式，再把结果转成 Java 对象。

```java
// 简化示例，省略了校验与失败重试
var converter = new BeanOutputConverter<>(ResumeAnalysisResponseDTO.class);
String result = chatClient.prompt()
    .system(systemPrompt)
    .user(userPrompt + converter.getFormat())
    .call()
    .content();
return converter.convert(result);
```

能转成 Java 对象只是第一步。比如满分 100 分，模型却给出了 105 分，仍要做业务校验。

### 数据存储为什么选择 PostgreSQL + pgvector？

简历和面试记录本来就存在 PostgreSQL 里。安装 pgvector 扩展后，同一个数据库还能保存文档向量。检索时可以先限定用户有权访问的知识库，再按向量距离取最相关的片段。是否需要独立向量数据库，可以用自己的数据量、召回率和查询延迟来判断。

### 为什么引入 Redis？

项目用 Redis 缓存面试进度，用 Redis Stream 给简历评分、文档向量化和报告生成等耗时任务排队。创建面试时还会用 Redis 和 Lua 做限流，让多个服务实例共用一份额度。

消息确认和结果写入之间也可能出故障。排查重复执行时，可以同时查 Stream 的消费记录和数据库里的任务状态，结合上面的 `attemptId` 判断是哪一次执行保存了结果。

### 为什么使用 SSE 而不是 WebSocket？

知识库问答用 SSE。用户发出问题后，浏览器主要负责接收服务端陆续生成的文字。语音面试则用 WebSocket，浏览器一边上传麦克风采集的音频，一边接收字幕和面试官的语音，双方都要持续发送数据。

## 简历写法

配套教程提供 Java 后端、全栈、前端和测试开发四个方向的简历示例。即使做的是同一个项目，不同岗位也可以挑不同的细节来讲。

- **Java 后端**可以讲评分任务超时后怎么恢复，旧消费者为什么不能覆盖新结果。
- **前端**可以讲流式回答如何逐段显示，用户切换会话时怎么处理还没结束的请求。
- **全栈**可以从上传一份简历讲起，说明页面、上传接口、消息队列和报告查询怎么配合。
- **测试开发**可以设计一次重复投递或超时重试，用数据库记录验证最终结果。

如果自己做过 RAG 检索实验，记得留下题集、参数、改动前后的结果各一份。面试官追问“你怎么知道效果变好了”，就能拿出具体的题目和数据。

## 效果展示

### 简历与面试

![面试中心](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-interview-hub.png)

![Skill 出题 + JD 解析](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-skill-jd-parse.png)

![简历库](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-resume-history.png)

![简历上传分析](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-resume-upload-analysis.png)

![简历分析详情](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-resume-analysis-detail.png)

![面试记录](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-interview-history.png)

![面试详情](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-interview-detail.png)

![面试安排](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-interview-schedule-list.png)

![多模型切换 + 语音服务设置](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/llm-settings.png)

### 知识库

![知识库管理](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-knowledge-base-management.png)

![问答助手](https://oss.javaguide.cn/xingqiu/pratical-project/interview-guide/page-qa-assistant.png)

## 如何开始学习？

想先跑项目，可以按[开源仓库的说明](https://github.com/Snailclimb/interview-guide)准备 JDK 25、Node.js、pnpm 和带 Compose 的 Docker。第一次做简历评分只需要聊天模型，做知识库检索还要配置向量模型。使用云端模型时，解析出的简历正文会发给模型服务商，建议先用虚构简历测试。

[《AI 模拟面试项目实战（2.0 版）》](https://cguide.cn/books/interview-guide/)可在 [JavaGuide 会员](../about-the-author/cguide.md)有效期内阅读全文。加入过知识星球的同学可以[申请本专栏的永久阅读权](../about-the-author/cguide.md#老球友如何领取权益)。
