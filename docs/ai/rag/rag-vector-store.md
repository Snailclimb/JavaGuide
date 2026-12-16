---
title: RAG 向量索引算法和向量数据库
description: 介绍 RAG 场景下的向量数据库选型与使用，涵盖 HNSW、IVFFLAT、ANN 近似检索原理和 pgvector 实践。
category: AI 应用开发
head:
  - - meta
    - name: keywords
      content: RAG,向量数据库,向量索引,HNSW,IVFFLAT,pgvector,ANN,Embedding,相似度搜索
---

假设有 100 万个文档片段，每个片段对应一个 1024 维的向量。用户提了一个问题，我们也把它转换成向量。现在，怎么找出和它最相似的 5 个片段呢？

最容易想到的办法就是遍历这 100 万个向量，逐个计算相似度，再取前 5 个。这种做法简单、准确，数据量小的时候完全可以直接用。

**如果每次查询都要遍历 100 万个向量，能不能像给数据库表加索引一样，少比较一些呢？** 可以！下面我们就来看看向量索引是怎么做的。

## Embedding 和向量检索是什么关系？

向量数据库并不是直接理解文本。它存储和检索的是 Embedding。

Embedding 的过程是：把一段文本交给 Embedding 模型，模型输出一个固定维度的稠密向量。可以粗略理解成“文本语义坐标”。两段文本语义越接近，它们在向量空间里的距离通常也越近。

![Embedding 和向量检索是什么关系？](https://oss.javaguide.cn/github/javaguide/ai/rag/rag-embedding-vector-retrieval.png)

RAG 的向量检索链路可以简化成这样：

```text
文档 Chunk -> Embedding 模型 -> 文档向量 -> 写入向量数据库
用户问题 -> Embedding 模型 -> 查询向量 -> 检索最相似的 Top-K 文档向量
```

基础概念可以看 [RAG 基础篇](./rag-basis.md)。本文重点放在后半段：这些向量怎么高效存储、索引和检索。

## RAG 场景为什么需要向量数据库？

**做 RAG 一定要单独部署一套向量数据库吗？** 不一定。

一方面，RAG 也可以通过关键词检索、SQL 查询等方式获取资料。另一方面，即使用到了向量检索，也可以在已有的 PostgreSQL 上安装 pgvector 扩展，或者使用 Elasticsearch 的向量检索功能。

是否需要额外引入一个数据库，得看现有方案在实际数据量和并发下，能不能满足查询延迟、召回率和更新速度等方面的要求。

![RAG 场景为什么需要向量数据库？](https://oss.javaguide.cn/github/javaguide/ai/rag/rag-why-need-vector-store.png)

### 高维向量相似度搜索

接着看文章开头的例子。假设我们用内积衡量相似度，计算两个 1024 维向量的内积需要 1024 次乘法。遍历 100 万个向量，光乘法就要算 `1,000,000 × 1024 = 1,024,000,000` 次。

也就是说，假设有 n 个 d 维向量，单次查询遍历全部向量计算内积的时间复杂度为 O(n × d)。如果向量维度固定，可以简写成 O(n)。

**ANN（Approximate Nearest Neighbor，近似最近邻）** 允许检索结果和精确检索存在一定偏差，以此减少查询开销。比如，先把向量分成很多组，查询时只在距离近的几组中查找。这样需要比较的向量少了，但也有可能刚好漏掉其他组中的近邻。

| 指标     | 暴力搜索       | ANN 索引检索                     |
| -------- | -------------- | -------------------------------- |
| 检索方式 | 全量计算距离   | 只搜索候选集                     |
| 召回率   | 理论 100%      | 取决于索引类型和参数             |
| 延迟     | 数据量越大越慢 | 通常低很多                       |
| 代价     | 计算开销高     | 需要构建索引，占用额外内存或磁盘 |

这里的召回率指的是**近似检索相对于精确检索的召回率**。假设精确检索返回的前 5 个片段是 A、B、C、D、E，近似检索返回的是 A、B、C、D、F。两者有 4 个相同，这次查询的 Recall@5 就是 `4 / 5 = 80%`。

如果回答问题恰好需要 E 中的那条规定，即使另外 4 个片段都找到了，模型也可能答不出来。所以，除了参考 [ANN Benchmarks](https://ann-benchmarks.com) 和测试索引召回率，我们还要[检查回答问题所需的证据是否找全](./rag-evaluation.md#检索质量怎么评)。

### 大规模数据承载能力

100 万条 1024 维向量，假设每一维用 4 个字节存储，光向量元素就占用 `1,000,000 × 1024 × 4 = 4,096,000,000` 字节，约 3.81 GiB。估算实际容量时，还得算上原文、元数据、索引和副本占用的空间。

### 语义检索和关键词检索有什么不同？

用户问“怎么把钱要回来？”，文档里写的是“退款流程”。向量检索有机会找到这段话，单纯按词项匹配却可能找不到。如果用户输入的是报错信息中的 `RejectedExecutionException`，保留完整类名做关键词检索就很有用。

| 检索方式     | 主要依据                     | 容易遇到的问题                         |
| ------------ | ---------------------------- | -------------------------------------- |
| BM25 关键词  | 匹配词项、词频、文档长度等   | 不同说法之间缺少相同的词项             |
| 向量语义搜索 | 查询向量和文档向量的相似程度 | 可能把含义相近但型号不同的文档排在前面 |

两种检索方式可以结合使用。具体怎么算出合并后的排名，可以看看[混合检索中的 RRF 算例](./rag-optimization.md#hybrid-search-适合哪些查询)。

生产级 RAG 通常还需要几类能力：

- 元数据过滤，比如 `WHERE category = 'Java' AND version = 2`，和向量相似度联合查询。
- 混合检索（Hybrid Search），比如用 RRF 合并向量检索和 BM25 检索的排名。
- 动态更新，支持增量写入。但高频更新和删除会让向量索引出现膨胀、无效数据累积、召回或延迟波动，需要结合 `VACUUM`、`REINDEX`、执行计划和业务评测集持续观察。
- 权限和多租户隔离，这是企业级 RAG 的基本要求。

## 向量相似度和距离度量怎么选？

做向量检索时，需要计算查询向量和文档向量之间的距离或相似度。RAG 场景中常见的是余弦距离、内积和欧氏距离。

以 pgvector 为例，三种常用写法如下：

| 度量方式                    | pgvector 运算符 | operator class      | 特点                                                               | 适合场景                   |
| --------------------------- | --------------- | ------------------- | ------------------------------------------------------------------ | -------------------------- |
| 欧氏距离（L2 Distance）     | `<->`           | `vector_l2_ops`     | 衡量向量空间中的绝对距离，值越小越相似                             | 模型或索引明确按 L2 优化   |
| 内积（Inner Product）       | `<#>`           | `vector_ip_ops`     | pgvector 返回负内积，值越小越相似                                  | 向量已归一化、追求计算效率 |
| 余弦距离（Cosine Distance） | `<=>`           | `vector_cosine_ops` | 对向量长度不敏感，值越小越相似；余弦相似度可用 `1 - distance` 计算 | 文本语义检索、RAG 最常用   |

**如果已经做过 L2 归一化，内积和余弦相似度的排序相同，那两种运算符是不是就可以随便换了呢？**

不能这么理解。[数学上排序相同](./rag-basis.md#向量相似度怎么计算)，数据库执行查询时使用的索引却可能不同。比如，索引使用的是 `vector_cosine_ops`，查询时就应该使用 `<=>`，换成 `<#>` 无法直接利用这个索引进行近邻搜索。

## 什么是向量索引算法？

向量索引会提前把向量按一定的规则组织起来，比如分组或者构建一张图，方便我们查询时缩小搜索范围。

按照是否保证找到距离最近的结果，最近邻检索可以分为精确检索和近似检索。

![向量索引算法分类](https://oss.javaguide.cn/github/javaguide/ai/rag/rag-vector-index-algorithms-Bjze1jhj.png)

多数时候我们谈向量索引，谈的是 ANN 算法。索引带来的收益与数据分布、硬件、Top-K、过滤条件和召回目标有关，不能用一个固定倍数概括。调参时应同时记录查询延迟、资源占用和召回率。

### 精确最近邻（Exact Nearest Neighbor，ENN）

ENN 的目标是 100% 找到最相似的向量。KD-Tree、VP-Tree 这类传统空间树结构都属于这个方向。

问题在于，KD-Tree、VP-Tree 等空间树在低维数据上更有优势；维度升高后，剪枝效果往往下降，查询可能接近暴力扫描。退化程度取决于数据分布和实现，不能用固定维度作为分界线。

### 近似最近邻（Approximate Nearest Neighbor，ANN）

ANN 允许漏掉一部分近邻。拿前面的例子来说，如果我们对分组进行调整，或者每次查询时多搜索几个组，召回率和查询耗时都可能发生变化。

常见 ANN 算法主要有三类：

- 基于图的算法，比如 HNSW。它把向量组织成多层网络图，查询时像导航一样在图上走。HNSW 通常能在查询速度和召回率之间取得比较好的平衡，是目前综合表现很强的一类算法。
- 基于量化的算法，比如 IVF-PQ。它通过聚类和压缩技术，把海量向量压缩成更小的数据，降低内存占用，更适合超大规模场景。
- 基于哈希的算法，比如 LSH。它通过特殊哈希函数，让相似向量有较大概率落入同一个桶，从而缩小搜索范围。

## 有哪些向量索引算法？

在 RAG 应用里，索引算法会直接影响召回率、响应延迟和资源消耗。

这里先区分两个层级：

| 层级             | 示例                          | 说明                               |
| ---------------- | ----------------------------- | ---------------------------------- |
| 存储与检索系统   | Milvus、Qdrant、PG + pgvector | 负责向量存储、检索和管理的完整系统 |
| 其支持的索引算法 | HNSW、IVF-PQ、IVFFLAT、Flat   | 决定检索性能与召回率的内部实现     |

主流索引算法可以先看这张表：

| 算法名称            | 主要做法                   | 优点                       | 需要注意的地方                   |
| ------------------- | -------------------------- | -------------------------- | -------------------------------- |
| Flat（暴力搜索）    | 遍历所有向量计算距离       | 精确，可用来评估其他索引   | 向量越多，计算量越大             |
| HNSW（图索引）      | 沿着分层图查找近邻         | 查询快，召回率通常较高     | 构建耗时，图中的连接也要占用内存 |
| IVFFLAT（倒排聚类） | 聚类后只搜索部分桶         | 通常比 HNSW 构建快、省内存 | 需要训练聚类中心，可能漏掉近邻   |
| IVF-PQ（乘积量化）  | 聚类后对向量分段量化       | 节省存储空间               | 计算距离时会有量化误差           |
| IVF_RABITQ          | 聚类后用 RaBitQ 做二值量化 | 节省存储空间               | 需要评估量化误差和精排开销       |

以 [Milvus 的 IVF_RABITQ](https://milvus.io/docs/ivf-rabitq.md) 为例，IVF 负责缩小搜索范围，RaBitQ 则用更少的比特表示向量。如果对召回率有更高的要求，还可以保留精度更高的向量，对候选结果重新计算距离。这部分额外的存储开销也要算进去。

## 你的项目使用的什么向量索引算法？

这里以 [《SpringAI 智能面试平台+RAG 知识库》](https://javaguide.cn/zhuanlan/interview-guide.html)项目为例。

项目里用的是 PostgreSQL 的 pgvector 扩展，并配置了 HNSW 索引。

为什么选 HNSW？因为在当前业务规模下，它在检索速度、召回率和工程复杂度之间比较均衡。

可以把 HNSW 理解成一个多层高速公路网络。

![HNSW 索引架构](https://oss.javaguide.cn/github/javaguide/ai/rag/rag-hnsw-architecture.png)

HNSW（Hierarchical Navigable Small World）会把向量组织成一张分层图。最底层包含所有节点，越往上节点越少。

查询时，我们先从最高层的入口节点出发，找到离查询向量更近的邻居就继续移动。当这一层找不到更近的邻居时，就从当前位置进入下一层。

**到了最底层，还是每次只选最近的一个邻居吗？** 如果只沿一条路径找下去，很容易错过其他路径上的近邻。因此，底层搜索会维护一组候选节点，继续探索有可能找到更近结果的路径。下面要介绍的 `ef_search` 就和这个候选集合的大小有关。

HNSW 常见调优参数有三个：

| 参数              | pgvector 0.8.0 默认值 | 含义                         | 调大后的影响                           |
| ----------------- | --------------------- | ---------------------------- | -------------------------------------- |
| `m`               | 16                    | 控制每层节点的连接数         | 图通常更密，内存占用和构建开销也会增加 |
| `ef_construction` | 64                    | 构建索引时动态候选列表的大小 | 有助于提高召回率，构建和插入可能变慢   |
| `ef_search`       | 40                    | 查询时动态候选列表的大小     | 通常能找到更多近邻，查询开销也会增加   |

这里用的是 [pgvector 0.8.0 的默认参数](https://github.com/pgvector/pgvector/blob/v0.8.0/README.md#hnsw)，其他实现和版本可以查阅对应文档。

一个实用做法是先固定 `m` 和 `ef_construction` 建好索引，再通过会话参数调 `ef_search`：

```sql
SET hnsw.ef_search = 100;
```

然后用 `EXPLAIN ANALYZE` 确认是否命中索引，再用一批人工标注问题对比不同 `ef_search` 下的召回率、延迟和最终答案质量。`ef_search` 不需要无限调大，达到业务可接受召回后就该停下来，不然只是用延迟和 CPU 换一点很小的收益。

扩展性也要提前想。HNSW 很吃内存。如果未来数据规模增长到千万甚至亿级，或者写入吞吐要求更高，HNSW 的内存占用和构建成本可能会变成瓶颈。

这时可以考虑 IVFFLAT。IVFFLAT 基于倒排索引思想，把向量空间聚类成多个桶，从而缩小搜索范围。也可以引入 Milvus 这类专业向量数据库，它们在分布式和大规模场景下更成熟。

**明明有上百篇 Java 文档，为什么加了 `LIMIT 10` 却只查出 3 条呢？**

假设查询条件为 `WHERE category = 'Java'`，执行计划使用了 HNSW 索引。以 pgvector 0.8.0 未开启迭代扫描时的行为为例，先从近似索引中取候选，再按类别过滤。如果这批候选里只有 3 条 Java 文档，就只能返回 3 条。单纯把 `LIMIT 10` 改成 `LIMIT 20`，并不能保证找到更多符合条件的文档。

遇到这种情况，可以结合执行计划考虑以下几种做法。

1. 增大 `hnsw.ef_search`，扩大搜索范围。
2. 如果过滤后只剩很少的数据，可以给过滤字段建立普通索引，先筛选再精确计算距离。
3. 对少数常用类别，可以创建带有 `WHERE category = 'Java'` 条件的 HNSW 部分索引。
4. 从 pgvector 0.8.0 开始，可以通过 `SET hnsw.iterative_scan = strict_order` 开启 HNSW 迭代扫描。结果不足时继续扫描，直到找到足够多的结果或达到扫描上限。是否需要手动开启，取决于使用的版本，详见 [pgvector 过滤与迭代扫描说明](https://github.com/pgvector/pgvector#filtering)。

## HNSW 索引和 IVFFLAT 索引有什么区别？

这两者的核心区别很简单：HNSW 靠图的连通性找邻居，IVFFLAT 靠聚类缩小搜索范围。

HNSW 会构建多层图结构。查询时像在高速公路上走，先在上层做大跨度跳跃，再到底层做局部精细搜索。它的优点是查询快，召回率通常较高且稳定；缺点是内存消耗大，除了原始向量，还要存大量节点连接关系，索引构建通常也更慢。

IVFFLAT 用 K-Means 把向量空间切成多个桶。查询时先找最近的几个桶，只在桶内做暴力搜索。它的优点是内存更友好，结构简单，构建通常更快；缺点是在相同召回目标下，查询性能和稳定性通常不如 HNSW。如果数据分布变化明显，还可能需要重新训练聚类中心。

| 特性       | HNSW（图索引）                                | IVFFLAT（倒排聚类）                      |
| ---------- | --------------------------------------------- | ---------------------------------------- |
| 底层原理   | 层次化小世界图结构                            | 聚类 + 倒排桶结构                        |
| 查询速度   | 通常更快，召回更稳定                          | 取决于 `lists` 和 `probes`               |
| 内存消耗   | 较高，原始向量 + 图连接指针                   | 通常低于 HNSW                            |
| 构建速度   | 较慢，需要逐个节点插入                        | 通常更快，但需要聚类训练                 |
| 数据动态性 | 增量添加方便，大量更新 / 删除后需观察索引健康 | 数据分布变化明显时可能需要重建索引       |
| 适用场景   | 中大规模、高召回、低延迟场景                  | 更关注内存和构建速度，可接受一定召回损失 |

怎么选？

追求低延迟和高召回，并且服务器内存足够，优先 HNSW。更关注内存、构建速度，能接受一定召回损失，并愿意调 `lists` / `probes`，可以考虑 IVFFLAT。

## 有哪些向量数据库？

除了专门的向量数据库，已有的关系型数据库和搜索引擎也可能满足需求。下面分别介绍几种常见方案。

### 传统数据库扩展

代表方案包括 PostgreSQL + pgvector，以及 MongoDB Atlas Vector Search。

以 PostgreSQL + pgvector 为例，业务数据和向量可以在同一个事务中写入，查询时也可以直接利用 SQL 进行关联和过滤。对于已经在使用 PostgreSQL 的项目，这样做还可以少维护一套数据库。其他系统的索引更新、事务和查询方式需要分别确认。

### 搜索引擎演进

代表方案是 Elasticsearch 和 OpenSearch。

这类方案的优势是混合搜索能力强，可以把 BM25 关键词检索和向量语义搜索结合起来。它也保留了传统搜索引擎在长文本、分词、高亮、聚合分析上的优势，并且分布式架构成熟。

如果你的业务本来就依赖关键词检索，比如电商搜索、文档检索、复杂过滤和聚合分析，或者团队已经有 ES 技术栈，那么复用 ES / OpenSearch 的向量能力会比较自然。

### 原生专业向量数据库

代表方案包括 Milvus、Weaviate、Qdrant。

如果向量查询已经明显影响了其他业务查询，或者需要独立扩展向量检索服务，就可以考虑这类方案。比较时建议带上实际的过滤条件，用相同的召回率目标测试查询延迟、吞吐量和资源开销。额外维护一套系统的监控、备份和运维成本也得算进去。

### 云托管向量数据库服务

代表方案包括 Pinecone、Zilliz Cloud、Weaviate Cloud 等。

它们的优势是运维负担低，上线快，通常提供自动扩缩容和高可用 SLA。预算充足、团队不想自运维时，这类方案很有吸引力。

不过“托管”不等于不用管。索引参数、召回评测、权限隔离、成本监控还是要自己负责。

## 向量数据库怎么选？

可以先按下面这张图粗略判断：

```mermaid
flowchart TB
    classDef gateway fill:#7B68EE,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef primaryDB fill:#E99151,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef search fill:#16A085,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef infra fill:#9B59B6,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef success fill:#4CA497,color:#FFFFFF,stroke:none,rx:10,ry:10

    Start["向量数据库选型"]:::gateway
    Ops{"不想自运维？"}:::gateway
    Cloud["Pinecone / Zilliz Cloud<br/>Weaviate Cloud"]:::infra
    Existing{"已有 PG / ES？"}:::gateway
    ExistingStack["pgvector 或 ES 向量检索"]:::primaryDB
    Scale{"需要分布式扩展<br/>或专用向量能力？"}:::gateway
    Pro["Milvus / Qdrant / Weaviate"]:::search
    Hybrid["评估精确检索或混合检索"]:::success

    Start --> Ops
    Ops -->|是| Cloud
    Ops -->|否| Existing
    Existing -->|是| ExistingStack
    Existing -->|否| Scale
    Scale -->|是| Pro
    Scale -->|否| Hybrid

    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

选型时先看现有技术栈和业务约束：

- 已有 PostgreSQL，并且单机资源、写入吞吐、过滤查询和延迟能够满足评测目标，可以先用 pgvector。
- 已有 Elasticsearch / OpenSearch，且业务强依赖关键词、分词、高亮和聚合，可以复用其向量检索并组合 BM25。
- 需要分布式扩展、独立资源隔离、多租户或更多专用索引能力时，再评估 Milvus、Qdrant、Weaviate。
- 团队不准备自建集群时，可以比较 Pinecone、Zilliz Cloud、Weaviate Cloud 的价格、数据驻留和 SLA。

数据条数只能用于估算容量，不能单独决定产品。相同的一百万条向量，在维度、过滤比例、QPS、Top-K 和硬件不同的情况下，结果会相差很大。

## 你为什么选择 PostgreSQL + pgvector？

这里以 [《SpringAI 智能面试平台+RAG 知识库》](https://javaguide.cn/zhuanlan/interview-guide.html)项目为例。这个项目需要同时存结构化数据，比如简历、面试记录，也要存向量数据，也就是文档 Embedding。

方案对比如下：

| 方案                    | 优点                     | 主要代价                   | 更适合的条件                                       |
| ----------------------- | ------------------------ | -------------------------- | -------------------------------------------------- |
| PostgreSQL + pgvector   | 一套数据库管理，运维简单 | 向量负载会与业务查询争资源 | 已使用 PostgreSQL，实测延迟、召回和容量满足要求    |
| PostgreSQL + Milvus     | 业务数据与向量负载分离   | 多一个组件，运维复杂度增加 | 需要独立扩展向量检索，同时保留 PostgreSQL 事务数据 |
| Pinecone / Zilliz Cloud | 托管服务，减少集群运维   | 成本、数据驻留和供应商依赖 | 团队更看重上线速度，并能接受对应合规与成本约束     |

选择 pgvector 的理由主要有几个。

第一，架构简单。不引入额外组件，部署和运维复杂度低。

第二，性能够用。HNSW 索引的速度和召回率能满足当前业务要求。

第三，事务一致性好。向量数据和业务数据在同一个数据库里，天然支持事务。

第四，SQL 查询方便。可以结合 `WHERE` 条件过滤，但要注意过滤条件可能影响向量索引命中，所以必须检查执行计划。

```sql
-- pgvector 余弦相似度搜索示例
-- $1 为查询向量。对于非零向量，余弦距离为 0 表示方向相同，2 表示方向相反
SELECT content, 1 - (embedding <=> $1) AS cosine_similarity
FROM document_chunk
WHERE metadata->>'category' = 'Java'
ORDER BY embedding <=> $1
LIMIT 5;
```

**直接按照 `cosine_similarity` 降序排列可以吗？** 从计算结果上看，两种写法的排序相同。但在 pgvector 中，想利用下面的余弦距离索引，应该在 `ORDER BY` 中直接按 `<=>` 的结果升序排列，并配合 `LIMIT`。换成 `ORDER BY 1 - (embedding <=> $1) DESC`，就无法直接利用该索引完成排序。

可以用 `EXPLAIN ANALYZE` 查看实际使用了哪个索引。即使写法正确，表很小或过滤条件能大幅缩小范围时，优化器也可能选择其他执行计划。具体可以参考 [pgvector 官方文档](https://github.com/pgvector/pgvector#why-isnt-a-query-using-an-index)。

## pgvector 实践细节有哪些？

下面给出两种索引的创建方式，使用的都是余弦距离。比较效果时可以分别建索引，通过执行计划确认实际使用的是哪一个。

### HNSW 索引创建示例

```sql
-- embedding 类型示例：vector(1536)
CREATE INDEX idx_document_embedding_hnsw
ON document_chunk
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);
```

如果查询用的是 `<=>` 余弦距离，索引就要使用 `vector_cosine_ops`。如果查询用 `<->`，索引就要改成 `vector_l2_ops`。

### IVFFLAT 索引创建示例

```sql
CREATE INDEX idx_document_embedding_ivfflat
ON document_chunk
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- 查询时控制扫描多少个聚类桶
SET ivfflat.probes = 10;
```

IVFFLAT 需要先有一定数据量再建索引，因为它要先聚类。pgvector 文档给出的起步建议是：数据不超过 100 万行时可先取 `rows / 1000`，超过 100 万行时可先取 `sqrt(rows)`；这只是初始值，仍要用业务数据调优。`probes` 越大，通常召回率越高，查询也越慢。

### 索引维护

大量删除或更新后，向量索引可能出现膨胀、无效数据累积，甚至召回和延迟波动。可以在业务低峰期做 `VACUUM`、`REINDEX`，同时观察执行计划和业务评测集。

`VACUUM` 仍然重要，但它不是万能的召回率修复工具。向量索引的健康状况，要通过查询延迟、召回率评测和执行计划一起看。

每次调整距离运算符、operator class、过滤条件或索引参数后，都要用 `EXPLAIN ANALYZE` 检查是否命中索引。

### 版本特性

- pgvector 0.5+ 支持 HNSW 索引。
- pgvector 0.7+ 增加了 `halfvec`、`sparsevec`、`bit` 等类型和更多距离能力，适合进一步压缩存储或处理稀疏向量。
- pgvector 0.8.0+ 支持 iterative index scans，可以在过滤后结果不足时继续扫描更多索引，缓解 Top-K 不足问题。生产环境建议固定版本，升级前跑回归评测。

## 为什么不选择 MySQL 搭配向量数据库？

当然可以用 MySQL 搭配向量数据库。比如，项目已经用 MySQL 存储用户信息、简历和面试记录，就可以继续用它存业务数据，再把文档向量写入 Milvus 等检索系统。

这样做要额外考虑一个问题，**如果 MySQL 中的文档已经删除，向量数据库里的记录却没删成功，怎么办？** 这时就得考虑变更通知、失败重试和数据核对等问题，具体可以看看 [RAG 知识库更新篇](./rag-knowledge-update.md)。前面提到的项目选用 PostgreSQL + pgvector，就可以在一个数据库事务中处理相关记录。

另外，存储向量和使用近似索引加速查询是两回事。[MySQL 9.7 参考手册](https://dev.mysql.com/doc/refman/9.7/en/vector.html)说明了 `VECTOR` 数据类型以及它在键上的限制。使用 MySQL HeatWave 的同学还可以看看 [HeatWave GenAI 的自动向量索引](https://dev.mysql.com/doc/heatwave/en/mys-hw-genai-vector-index-creation.html)，从 9.5.0 开始，它可以为符合条件的常用向量列自动创建向量索引。选型时要区分具体产品和版本。

![VECTOR 列不能用作任何类型的键，包括主键、外键、唯一键和分区键](https://oss.javaguide.cn/github/javaguide/ai/rag/mysql9-vector-cannot-be-used-as-any-type-of-key.png)

关于 MySQL 和 PostgreSQL 的详细对比，可以参考我写的这篇文章：[MySQL vs PostgreSQL，如何选择？](https://mp.weixin.qq.com/s/APWD-PzTcTqGUuibAw7GGw)。

<!-- @include: @rag-project.snippet.md -->

## 总结

数据量不大，或者按租户、类别等条件过滤后只剩几百个片段，可以先试试精确检索。延迟达不到要求时，再考虑引入 HNSW、IVFFLAT 等近似索引。

比较索引时，建议先固定一批问题和过滤条件，用精确检索得到每道题的 Top-K，再比较不同参数下的召回率和查询延迟。最后别忘了对照原文，看看回答问题需要的证据究竟有没有找到。

面试里常问这些：

- 什么是 Embedding？为什么需要把文本转成向量？
- RAG 场景为什么需要向量数据库？
- 余弦相似度和欧氏距离有什么区别？RAG 场景下用哪个？
- ANN 算法为什么可以接受不是 100% 精确的结果？
- 有哪些向量索引算法？各自优缺点是什么？
- HNSW 和 IVFFLAT 有什么区别？
- HNSW 的 `ef_search` 参数怎么调？调大和调小分别会怎样？
- 向量数据库和传统数据库最核心的区别是什么？
- 如果向量数据从 100 万增长到 1 亿，架构上需要做什么调整？
- pgvector 的 HNSW 索引在什么情况下会失效或退化为更慢的扫描？
- 为什么选择 PostgreSQL + pgvector？

如果想继续了解检索结果怎么影响最终回答，建议接着看 [RAG 优化篇](./rag-optimization.md)。
