---
title: RAG 知识库文档如何更新：增量更新、版本控制、去重与全量重建
description: 深入解析 RAG 知识库更新的核心目标与工程实践，涵盖 Embedding 模型一致性、元数据设计、同步机制、增量更新与全量重建对比、生产级灰度发布与回滚方案，以及常见踩坑点。
category: AI 应用开发
head:
  - - meta
    - name: keywords
      content: RAG知识库更新,增量索引,全量重建,版本控制,向量数据库更新,Embedding模型一致性,去重,幂等更新
---

假设我们把《员工手册》里申请年假的时间从“提前 3 个工作日”改成了“提前 2 个工作日”。重新生成向量、写入向量库，一切正常。再问一次，怎么还是提前 3 个工作日呢？

我们不妨把检索结果打印出来看看。

```text
doc_id     version_id   content
handbook   2            申请年假需要提前 3 个工作日提交申请。
handbook   3            申请年假需要提前 2 个工作日提交申请。
```

新规定确实写进去了，旧规定也还在。两段话只差一个数字，和用户的问题都很相关。把它们一起交给大模型，应该让它按哪一条回答呢？

## 知识库更新要解决哪些问题？

**对用户来说，文档更新完成的标志是能查到新版本，查不到已经失效的旧版本。** 要做到这一点，有几个问题需要考虑。

- **什么时候能查到？** 先确定业务能接受多长的同步延迟，再决定定时更新还是监听变更事件。
- **怎么保证各处查到的都是同一版？** 除了向量库，还要考虑元数据库、全文索引和缓存。只更新其中一个，仍有可能查到旧内容。
- **更新到一半失败了怎么办？** 记录每个版本的处理进度，让失败的步骤可以单独重试。普通内容更新期间，可以让仍然有效的旧版本继续提供服务。
- **文档被删除或者用户权限被收回怎么办？** 应立即拦截对失效内容的访问，不能等后台把所有索引清理完。

## 为什么 Embedding 模型必须保持一致？

**要保证的是查询向量和文档向量在同一个向量空间里。** 通常我们会使用同一个 Embedding 模型，分别按照模型要求对问题和文档进行编码。两边使用的前缀可以不同，具体可以参考 [Sentence Transformers 的检索示例](https://sbert.net/docs/sentence_transformer/usage/usage.html)。

假设旧模型和新模型输出的向量都是 1024 维，只升级查询端，能直接用吗？

一般不行。维度不同，向量库通常会直接报错。维度相同，虽然可以算出距离，但两个模型学到的表示可能完全不同，排在第一位的文档未必和问题相关。后面这种情况反而更难发现。

建议将模型、版本、维度、编码方式等信息和索引一起保存。下面的版本号是应用自己维护的配置版本，方便把查询端和索引对应起来。

| 字段                      | 说明     | 示例                     |
| ------------------------- | -------- | ------------------------ |
| `embedding_model`         | 模型名称 | `text-embedding-3-large` |
| `embedding_model_version` | 配置版本 | `v3`                     |
| `embedding_dimension`     | 向量维度 | `3072`                   |

当 Embedding 模型需要升级时，建议按下面的流程走：

1. 如果新旧向量空间不兼容，使用新模型重新编码文档，写入新索引。
2. 把重建期间发生的新增、修改和删除同步到新索引，检查权限变化是否也已生效。
3. 用同一批问题分别测试两套配置，对比召回率和回答质量。
4. **查询端的编码配置和对应的索引一起切换**。只改索引别名，可能会让旧模型生成的查询向量去查新索引。
5. 需要支持回滚的话，在回滚窗口内也要继续同步旧索引，或保留可重放的变更记录。

## 如何设计支持更新的元数据体系？

检索到一段话后，怎么知道它出自哪篇文档、哪个版本、哪一页？这就需要在切分时把这些信息和文本片段（Chunk）关联起来。下面给出一个例子。

```json
{
  "doc_id": "doc-uuid-001",
  "chunk_id": "chunk-uuid-001",
  "content_hash": "sha256:abc123...",
  "version_id": 3,
  "chunk_strategy": "semantic",
  "chunk_size": 512,
  "chunk_overlap": 50,
  "source_id": "confluence-page-123",
  "source_type": "confluence",
  "title": "订单中心接口文档",
  "section_path": "技术文档 / 订单系统 / 接口规范",
  "page": 5,
  "tenant_id": "tenant-001",
  "acl": ["role:admin", "team:order-team"],
  "created_at": "2025-03-01T10:00:00Z",
  "updated_at": "2025-04-15T14:30:00Z",
  "embedding_model": "text-embedding-3-large",
  "embedding_model_version": "v3",
  "embedding_dimension": 3072,
  "is_deleted": false
}
```

切分策略也要版本化。切分方式、重叠率、解析方式一旦变化，影响不比 Embedding 模型小，也应该触发重建或双索引灰度。记录 `chunk_strategy`、`chunk_size`、`chunk_overlap` 这些字段，后面做评估和回滚才有依据。

**正文内容没变，就可以跳过更新吗？** 不一定。

我们可以对实际送入 Embedding 模型的文本计算哈希值（例如 SHA-256），将结果存到 `content_hash` 字段。如果文本和编码配置都没变，就可以复用原来的向量。如果编码前还会拼接标题和章节路径，这些内容也得参与计算。

即使可以复用向量，文档的版本、页码、权限等信息也可能发生变化。一份仅管理员可见的文档和一份公开文档，哪怕有一段话完全相同，也要分别保留它们的来源和权限。

`version_id` 记录文档修改次数。每次文档更新，`version_id` 加一。它配合 `content_hash` 使用，可以追踪变更历史，也方便回滚。

`is_deleted` 是软删除标记。只从向量库删除记录而不在元数据库保留删除状态，会让审计、恢复和跨索引同步失去依据。收到删除事件时，可以先把 `is_deleted` 设为 `true`；重新上传时创建新版本或恢复记录，并重新计算 `content_hash`；查询时默认只保留 `is_deleted = false` 的记录。

软删除不只是为了区分新旧文档，它还给审计、误删恢复、延迟物理删除、跨系统一致性留了缓冲窗口。

`tenant_id` 和 `acl` 是多租户和权限控制的基础。所有会进入模型上下文的内容都必须先通过授权检查，通常在检索前或检索时按租户、角色、资源 ACL 过滤，避免无权限文档占用 Top-K 或泄露给模型。动态权限、跨组织继承等复杂规则可以在候选召回后再次校验，但二次校验必须发生在组装模型上下文之前；返回引用前还可以再核对一次，作为防御性检查。

## 新增、修改、删除文档如何同步？

下面这张图展示的是新增和修改文档时，如何判断哪些向量可以复用，以及哪些地方需要同步写入。删除文档不需要重新计算向量。

```mermaid
flowchart TD
    %% ========== 配色声明 ==========
    classDef source fill:#3498DB,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef process fill:#E67E22,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef storage fill:#27AE60,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef monitor fill:#9B59B6,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef error fill:#C0392B,color:#FFFFFF,stroke:none,rx:10,ry:10

    Source[源系统<br/>Confluence/Git/DB]:::source
    Detect[变更检测<br/>Webhook/CDC/定时轮询]:::process
    Queue[消息队列<br/>Kafka/RabbitMQ]:::process
    Process[文档处理<br/>解析/切分/哈希]:::process
    Dedup[比较输入文本和编码配置]:::process
    Reuse[复用已有向量]:::process
    Embed[Embedding<br/>生成向量]:::process
    Metadata[元数据库<br/>PostgreSQL/MySQL]:::storage
    Vector[向量库<br/>Pinecone/Milvus/pgvector]:::storage
    Fulltext[全文索引<br/>ES/Solr]:::storage
    Monitor[监控告警<br/>更新状态/召回率]:::monitor
    Error[错误处理<br/>重试/死信队列]:::error

    Source --> Detect
    Detect --> Queue
    Queue --> Process
    Process --> Dedup
    Dedup -->|无变化| Reuse
    Dedup -->|有变化| Embed
    Reuse --> Vector
    Embed --> Vector
    Process --> Metadata
    Process --> Fulltext
    Metadata -->|写入失败| Error
    Vector -->|写入失败| Error
    Vector --> Monitor
    Metadata --> Monitor
    Fulltext --> Monitor
    Fulltext -->|写入失败| Error
    Process -->|处理失败| Error
    Error -->|重试| Queue
    Monitor -->|异常| Error

    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

如果向量库写入成功，全文索引却写入失败，能不能把新版文档标记为可用呢？不能。可以在元数据库中分别记录各个存储端的写入状态，后台任务定期比对并补写失败的部分。等需要的索引都准备好，再发布新版本。

### 新增文档

新增是三类操作里最简单的。一般流程是：解析文档，提取正文、标题、层级结构；按既定策略切分 Chunk；计算每个 Chunk 的 `content_hash`；检查哈希是否已经存在；不存在时生成向量，并写入向量库、元数据库、全文索引。

幂等性很重要。新增操作必须能重复执行。即使消息队列重复投递同一条消息，或者 worker 崩溃重启后再次处理，也不应该产生重复记录。

### 修改文档

修改比新增复杂，关键问题是旧版本数据怎么办。

需要避免查询同时看到两版内容，也要避免更新过程中暂时查不到任何版本。常见做法是先写入不可见的新版本，再原子切换活动版本：

1. 根据 `doc_id` 查询元数据库，记录当前活动版本和旧 `chunk_id` 列表。
2. 写入带新 `version_id` 的 Chunk、向量和全文索引，并保持 `status = 'building'`，不参与在线检索。
3. 校验三端写入结果后，在元数据库或索引别名中把活动版本原子切到新版。
4. 将旧版标记为删除，按保留策略异步清理。

**有了 `upsert`，还需要处理旧版本吗？**

需要。假设原来的文档切成了 3 块，修改后只有 2 块。即使按原有主键覆盖了前两块，第 3 块也不会自动消失。更何况，逐条替换过程中，用户可能同时查到新旧两版内容。

前面的做法给每一版的 Chunk 分配不同的主键。查询时只使用当前活动版本，清理旧数据时也要同时指定 `doc_id` 和旧的 `version_id`，避免误删新版本。

### 删除文档

删除可以分为软删除和物理删除。

软删除是把 `is_deleted` 标记设为 `true`。它便于保留变更历史和处理误删，但不适用于要求立即擦除数据的合规请求。

物理删除是从向量库、元数据库、全文索引和相关缓存中移除记录。软删除保留多久，要根据业务恢复目标、数据分类和合规要求确定，不能把固定天数当作通用默认值。

软删除方便恢复和审计，但会增加存储成本和过滤开销。物理删除更彻底，适合合规删除、敏感数据删除，但恢复成本高。生产上更常见的是“软删除 + 延迟物理删除 + 删除审计日志”。如果是敏感文档，还要清理 rerank 缓存、LLM 上下文缓存等旁路缓存。

还有一种情况，文档还在，访问权限变了。假如一篇文档从全员可见改成了仅管理员可见，应当按照最新权限校验检索结果和缓存命中结果。后台再同步各处的访问控制列表（ACL）。如果送给模型编码的文本没有变化，可以只更新相应的元数据。

## 增量更新和全量重建各适合什么场景？

常见组合是用增量更新处理日常变化，在模型升级、切分策略迁移或严重数据不一致时执行全量重建。是否定期全量重建，要看索引实现、更新频率和一致性检查结果。

| 维度       | 增量更新             | 全量重建                                     |
| ---------- | -------------------- | -------------------------------------------- |
| 触发条件   | 文档变更事件         | 定时任务或手动触发                           |
| 覆盖范围   | 仅变化的文档         | 整个知识库                                   |
| 计算成本   | 低，只处理变化部分   | 高，需要处理全部数据                         |
| 更新延迟   | 低，可近实时         | 高，可能需要数小时                           |
| 数据一致性 | 依赖变更检测准确性   | 需基于源系统快照或版本时间戳保证与源系统一致 |
| 适用场景   | 日常变更、高频更新   | 模型升级、策略调整、故障恢复                 |
| 主要风险   | 变更漏检导致数据陈旧 | 占用额外算力和存储；切换方案不完整时影响服务 |

### 增量更新适合什么场景？

增量更新适合文档变更频率适中、对实时性有要求、知识库规模较大的场景。比如每天几十到几百次文档变更，业务能接受分钟级同步，全量重建成本又比较高。

增量更新依赖变更检测机制。常见方案有三种：

1. Webhook / 事件驱动：源系统，比如 Confluence、Git、数据库，主动提供变更通知，RAG 系统订阅并处理。延迟最低，但要求源系统支持。
2. CDC（Change Data Capture）：监听数据库 binlog 或变更日志，捕获数据变化。适合结构化数据源。
3. 定时轮询：按固定间隔，比如每 5 分钟扫描源系统，对比 `updated_at` 时间戳。实现简单，但有延迟，也会给源系统带来压力。

生产里更稳的是事件驱动 + 轮询兜底。事件驱动处理日常增量，轮询用来防漏检。中间加消息队列，比如 Kafka、RocketMQ，用来解耦源系统和 RAG 处理流程。

### 全量重建适合什么场景？

全量重建通常用于这些情况：

- 更换了与旧文档向量不兼容的 Embedding 模型。
- Chunk 策略调整。比如从固定 500 Token 改成语义切分。可以全量重建，也可以用版本化索引逐批迁移，但同一评测和检索链路要能区分策略版本。
- 数据结构变更。例如新增字段必须参与索引，存储系统又不支持原地补建。
- 严重故障恢复。增量链路长期失灵，数据已经明显陈旧。
- 定期健康维护。部分向量库在高频删除后会留下 tombstone 删除标记、索引碎片，甚至出现召回退化。具体表现和索引类型、产品实现有关，比如基于 HNSW + tombstone 清理机制的产品，最好查对应向量库文档确认。

全量重建最怕服务中断。比较稳的做法是索引别名切换：

```mermaid
flowchart LR
    %% ========== 配色声明 ==========
    classDef alias fill:#9B59B6,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef index fill:#3498DB,color:#FFFFFF,stroke:none,rx:10,ry:10
    classDef active fill:#27AE60,color:#FFFFFF,stroke:none,rx:10,ry:10

    subgraph Build["重建阶段"]
        Old[旧索引<br/>index_v1]:::index
        BuildProcess[后台重建<br/>index_v2]:::index
    end

    subgraph Switch["切换阶段"]
        Alias["prod_index<br/>别名"]:::alias
        New[新索引<br/>index_v2]:::active
        Old2[旧索引<br/>index_v1]:::index
    end

    Old -->|当前服务| Alias
    BuildProcess -->|验证完成| Alias
    Alias -->|切换| New
    Old2 -.->|保留备用| Alias

    linkStyle default stroke-width:2px,stroke:#333333,opacity:0.8
```

步骤大致是：

1. 查询服务通过索引别名 `prod_index` 访问，旧索引是 `index_v1`。
2. 记录源数据快照对应的变更位置，后台根据快照构建新索引 `index_v2`。
3. 从记录的位置开始重放增量变更。切换前，确认新索引已追上旧索引，后续变更也能继续同步。
4. 校验通过后，把别名 `prod_index` 指向 `index_v2`。这里假设查询编码方式不变，且存储系统支持原子切换别名。
5. 保留旧索引一段时间，确保回滚时能补齐变更。确认无需回滚后再清理。

### 生产环境的稳态策略

增量链路通过 Webhook 或 CDC 捕获日常变更，轮询和 reconciliation 用来发现漏写、漏删和乱序。全量重建按需触发：模型升级、索引策略迁移或一致性检查持续失败时再执行。部分系统会安排周期性重建，但周期要根据索引实现、删除比例、重建成本和一致性指标确定，不能统一按周或按月设置。

## 如何让更新链路稳定可靠？

### 幂等更新：消息队列的好搭档

假如消费者刚把向量写入数据库，还没来得及确认消息就宕机了，重启后又收到了同一条消息。这时再次处理，应该得到和只处理一次相同的结果，这就是**幂等性**。

**用 `doc_id + version_id` 作为唯一键可以吗？** 如果一行代表一版文档，可以。如果一行代表一个 Chunk，一版文档通常对应多行，还得加上块编号。只加内容哈希也有问题，同一句话可能在不同章节各出现一次。

下面用一段 Python 伪代码演示如何处理单个 Chunk 的写入事件。假设 `doc_id` 全局唯一，同一版本和切分配置下的块编号固定，表中对 `(doc_id, chunk_id)` 建了唯一约束。这里的 `ready` 只表示该块的向量写入成功，整篇文档还要按前面的步骤发布。

`claim_token` 标识本次领取任务的消费者，`claimed_at` 记录领取时间。其他消费者只能在任务失败或租约超时后重新领取。

```python
from uuid import uuid4


def process_document_change(event):
    doc_id = event['doc_id']
    content = event['content']
    version_id = event['version_id']
    chunk_hash = compute_hash(content)

    # 相同事件重试时使用同一主键，不同位置的相同文本分别保留
    chunk_id = f"{doc_id}_{version_id}_{event['chunk_no']}"

    # 重复事件不会创建新记录；失败记录仍可从原状态继续处理
    db.execute("""
        INSERT INTO chunks (
            doc_id, chunk_id, content_hash, version_id, is_deleted, index_status
        )
        VALUES (
            :doc_id, :chunk_id, :content_hash, :version_id, false, 'pending'
        )
        ON CONFLICT (doc_id, chunk_id) DO NOTHING
    """, {
        'doc_id': doc_id,
        'chunk_id': chunk_id,
        'content_hash': chunk_hash,
        'version_id': version_id
    })

    claim_token = str(uuid4())
    claimed = db.fetch_one("""
        UPDATE chunks
        SET index_status = 'processing',
            claim_token = :claim_token,
            claimed_at = CURRENT_TIMESTAMP
        WHERE doc_id = :doc_id
          AND chunk_id = :chunk_id
          AND is_deleted = false
          AND (
              index_status IN ('pending', 'partial_failed')
              OR (
                  index_status = 'processing'
                  AND claimed_at < CURRENT_TIMESTAMP - INTERVAL '10 minutes'
              )
          )
        RETURNING chunk_id
    """, {
        'doc_id': doc_id,
        'chunk_id': chunk_id,
        'claim_token': claim_token
    })

    # 已完成、已删除或仍由其他消费者处理的记录不会被领取
    if claimed is None:
        logger.info(f"No pending work for chunk {chunk_id}")
        return

    try:
        # upsert 必须以 chunk_id 为幂等键，重复执行不会产生多份向量
        embedding = embedding_model.encode(content)
        vector_db.upsert(doc_id, chunk_id, embedding, {
            'doc_id': doc_id,
            'content_hash': chunk_hash,
            'version_id': version_id,
            'updated_at': now()
        })

        db.execute("""
            UPDATE chunks
            SET index_status = 'ready',
                claim_token = NULL,
                claimed_at = NULL
            WHERE doc_id = :doc_id
              AND chunk_id = :chunk_id
              AND claim_token = :claim_token
        """, {
            'doc_id': doc_id,
            'chunk_id': chunk_id,
            'claim_token': claim_token
        })
    except Exception as e:
        db.execute("""
            UPDATE chunks
            SET index_status = 'partial_failed',
                claim_token = NULL,
                claimed_at = NULL
            WHERE doc_id = :doc_id
              AND chunk_id = :chunk_id
              AND claim_token = :claim_token
        """, {
            'doc_id': doc_id,
            'chunk_id': chunk_id,
            'claim_token': claim_token
        })
        logger.error(f"Failed to process {doc_id}: {e}")
        raise
```

唯一约束负责去重，条件更新负责原子抢占任务，`partial_failed` 则让后续重试可以继续写向量。这里使用 PostgreSQL 风格的 `RETURNING` 获取抢占结果，避免依赖不同数据库驱动行为不一致的 `rowcount`。如果业务数据库和向量数据库无法放进同一事务，向量写入必须按 `chunk_id` 幂等；即使向量已经写入、状态更新却失败，重试也可以安全地再次 `upsert`。生产环境还需要由定时任务扫描超过租约时间的 `processing` 记录。

### 乱序事件处理

先收到 v3，后收到 v2，按版本号过滤一下就够了吗？再看另外一种情况。

1. v2 先到，开始生成向量，耗时较长。
2. v3 后到，先构建完成，并且已经对外提供服务。
3. v2 这时才完成。如果直接修改活动版本，文档又变回了 v2。

因此，**处理前检查一次版本号还不够，发布时也要检查**。假设源系统为每次变更分配单调递增的版本号，元数据库已将收到的最新版本记为 `latest_version`。在确认新版所需的索引都已就绪后，可以用一条带条件的 SQL 更新活动版本。

```sql
UPDATE documents
SET active_version = :version
WHERE doc_id = :doc_id
  AND latest_version = :version
  AND is_deleted = false
  AND (active_version IS NULL OR active_version < :version);
```

假设此时 `latest_version` 已经是 3，v2 的更新就不会生效。没有更新任何记录时，还要区分版本已过期、文档已删除和同一版本重复发布这几种情况。删除事件也要记录版本号，防止延迟到达的旧事件把已经删除的文档重新发布。

### 失败重试和死信队列

处理链路的任何环节都可能失败：网络抖动、API 限流、向量库暂时不可用、解析器异常，都会发生。

比较稳的策略是指数退避重试 + 死信队列兜底。

```python
def process_with_retry(event, max_retries=3):
    # max_retries 表示首次尝试失败后，最多再重试多少次
    for attempt in range(max_retries + 1):
        try:
            process_document_change(event)
            return  # 成功，直接返回
        except TransientError as e:
            if attempt == max_retries:
                break
            wait_time = 2 ** (attempt + 1)  # 指数退避：2s, 4s, 8s
            logger.warning(f"Attempt {attempt + 1} failed: {e}, retrying in {wait_time}s")
            time.sleep(wait_time)
        except PermanentError as e:
            # 永久性错误（如格式错误），不重试，直接打入死信队列
            logger.error(f"Permanent error, sending to DLQ: {e}")
            dlq.send(event, reason=str(e))
            return

    # 超过最大重试次数，打入死信队列并告警
    logger.error(f"Max retries exceeded for {event['doc_id']}")
    dlq.send(event, reason="max_retries_exceeded")
    alert.trigger(f"Document update failed after {max_retries} retries: {event['doc_id']}")
```

错误分类很重要。网络超时、API 限流这类瞬时错误可以重试；格式错误、字段缺失这类永久错误不应该反复重试，重试多少次都不会成功，只会浪费资源。

死信队列里的消息不能一直堆着。建议定期 Review，比如每周看一次，修复原因后再重新投递。

### 回滚机制：出问题时的应急通道

假设周一切换到了新索引，周二删除了一篇文档，周三发现检索效果变差了，能直接把别名指回周一的旧索引吗？

如果这两天只有新索引在接收变更，直接切回去就可能又查到那篇已经删除的文档。回滚前建议先检查下面几点。

1. 旧索引是否同步了这两天的新增、修改和删除？如果没有，先从变更记录中补齐。根据历史快照恢复时也一样。
2. 查询端的 Embedding 模型和编码配置是否与旧索引配套？
3. 之前收回的权限，有没有因为恢复了旧数据而重新授予用户？**回滚索引时仍要按当前权限校验**，必要时先暂停受影响的检索入口并清理缓存。

确认无误后再切换，并用已知问题检查检索结果和引用来源。

### 灰度发布：新策略先小流量验证

可以先让一小部分用户使用新索引，或者把同一批查询同时发到新旧索引，只将旧索引的结果返回给用户。比较时要确保两套索引覆盖的文档范围相同，否则很难判断结果差异是由检索策略还是由资料缺失造成的。

灰度期间要重点盯这些指标。下面的阈值只是示例，生产环境要基于历史基线、离线评估集和线上 A/B 结果校准，不能直接照抄。

| 指标                          | 含义                                   | 告警阈值   |
| ----------------------------- | -------------------------------------- | ---------- |
| `retrieval_hit_rate@10`       | 前 10 条结果至少命中一条证据的问题占比 | 下降 > 5%  |
| `avg_answer_latency`          | 平均回答延迟                           | 上升 > 20% |
| `citation_accuracy`           | 引用准确性                             | 下降 > 3%  |
| `user_feedback_negative_rate` | 用户负面反馈率                         | 上升 > 2%  |

任何一个关键指标触发告警，都应该暂停灰度，先排查问题。别等全量上线后才发现召回质量掉了。

## 知识库更新有哪些常见坑？

### 坑一：只插入新向量，不删除旧向量

这是最常见的问题。文档被修改 5 次，向量库里留下 5 个版本。用户查询时召回旧版本，模型基于过时信息回答。

先写入并校验新版本，再切换活动版本，最后按旧版的 `doc_id + version_id` 清理。先删再写的做法在写入失败时会导致两个版本都查不到。

### 坑二：Embedding 模型混用

索引用模型 A，查询端换成了和 A 不兼容的模型 B。即使向量维度相同，计算出的距离也很难反映语义相关性。

解决方式是把 `embedding_model` 和 `embedding_model_version` 作为必填元数据。查询前校验模型版本，不匹配就拒绝或降级。

### 坑三：Chunk 策略变了，但历史数据不重建

从固定长度切分改成语义切分，从 500 Token 改成 800 Token，只对新文档生效，历史数据还是旧策略。这会导致一个知识库里混着多套切分逻辑，召回评估也会变得很乱。

解决方式是给 Chunk 策略加版本。可以全量重建，也可以先写入新版索引并逐批迁移旧文档，验证后再切换活动版本；不能让两套策略在没有版本标记的情况下混用。

### 坑四：文档删除后仍被召回

软删除没做好，或者删除逻辑只处理了向量库，没处理全文索引。

删除操作必须三端一致：向量库、元数据库、全文索引都要同步处理。更稳的做法是用 outbox pattern 记录变更事件，消费者幂等执行；再通过定期 reconciliation 对比源系统、元数据库、向量库、全文索引，修复漏删、漏写和乱序事件。

### 坑五：权限元数据不同步

文档权限从“公开”改成“仅管理员可见”，但向量库里的 `acl` 字段没更新。

先按当前权限拦截无权访问的请求，及时更新索引中的权限信息并使相关缓存失效。只改了权限，通常可以复用原有向量。

### 坑六：变更检测漏检

Webhook 漏发、CDC 延迟、轮询间隔太大，都会导致文档已经变了，但索引没变。

解决方式是事件驱动 + 轮询兜底。同时建立数据新鲜度监控，定期检查源系统和向量库里的 `updated_at`。如果源系统时间比索引时间新超过阈值，就触发告警，必要时自动重新索引。

## 如何保证知识库更新的可观测性？

文档更新后，多久能查到新版？如果超时，究竟是消息还没入队，还是向量写入失败了？下面列出一些可以用来定位问题的指标。表中的阈值仅作示例，实际值取决于业务能容忍的同步延迟和历史数据。

| 指标                          | 说明                                    | 告警阈值示例      |
| ----------------------------- | --------------------------------------- | ----------------- |
| `index_lag_seconds`           | 从文档变更到索引完成的时间              | > 5 分钟          |
| `failed_updates_total`        | 失败的更新操作累计数                    | 10 分钟内增量 > 0 |
| `dlq_size`                    | 死信队列当前积压量                      | > 100             |
| `retrieval_hit_rate`          | 标注问题中前 K 条至少命中一条证据的比例 | 环比下降 > 5%     |
| `stale_docs_count`            | 陈旧文档数量，源系统已更新但索引未更新  | > 10              |
| `source_to_queue_lag_seconds` | 源系统变更到事件入队延迟                | > 1 分钟          |
| `queue_to_index_lag_seconds`  | 事件入队到索引完成延迟                  | > 5 分钟          |
| `index_success_rate`          | 索引成功率                              | < 99%             |
| `partial_index_count`         | 部分写入成功但未完成的文档数            | > 0 持续 30 分钟  |
| `acl_mismatch_count`          | 源系统 ACL 与索引 ACL 不一致数量        | > 0               |

每次更新操作都应该记录审计日志，包括 `doc_id`、`change_type`（新增 / 修改 / 删除）、`timestamp`、`operator`（自动 / 手动）、`result`（成功 / 失败）、`error_message`。真正出问题时，这些字段能帮你快速定位是哪条记录、哪个环节、什么时候失败的。

## 上线检查

上线前要验证四件事：

1. 查询端的编码配置和文档向量兼容。
2. 所有候选在进入模型上下文前完成鉴权；
3. 文档更新通过活动版本或别名原子切换；向量库、元数据库、全文索引和缓存的失败能够被补偿任务发现。
4. `doc_id`、`content_hash`、`version_id`、索引状态和审计日志应当贯穿这条链路。

## 总结

回到开头的例子，假设 v3 已经生效，检索“申请年假要提前多久”，应该只找到“提前 2 个工作日”。至于 v2 还保不保留在存储里，取决于业务是否需要回滚和保留历史版本。

验证更新逻辑时，还可以试试重复发送一次 v3，等 v3 发布后再发送 v2，最后删除这份手册并重试一次旧消息。这几种情况分别能检查幂等更新、乱序处理和删除是否生效。

## 参考资料

- [How to Update RAG Knowledge Base Without Rebuilding Everything](https://particula.tech/blog/update-rag-knowledge-without-rebuilding)
- [RAG Knowledge Base Management: Updates & Refresh](https://apxml.com/courses/optimizing-rag-for-production/chapter-7-rag-scalability-reliability-maintainability/rag-knowledge-base-updates)
- [RAG in Practice: Versioning, Observability, and Evaluation in Production](https://pub.towardsai.net/rag-in-practice-exploring-versioning-observability-and-evaluation-in-production-systems-85dc28e1d9a8)
- [RAG in Production: Deployment Strategies & Practical Considerations](https://coralogix.com/ai-blog/rag-in-production-deployment-strategies-and-practical-considerations/)
- [23 RAG Pitfalls and How to Fix Them](https://www.nb-data.com/p/23-rag-pitfalls-and-how-to-fix-them)
- [Incremental Indexing Strategies for Large RAG Systems](https://medium.com/@vasanthancomrads/incremental-indexing-strategies-for-large-rag-systems-e3e5a9e2ced7)
- [RAG Series: Embedding Versioning with pgvector](https://www.dbi-services.com/blog/rag-series-embedding-versioning-with-pgvector-why-event-driven-architecture-is-a-precondition-to-ai-data-workflows/)
