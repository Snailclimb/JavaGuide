---
title: LlamaIndex 核心概念与工作原理
description: 介绍 LlamaIndex 如何把外部数据接入大模型应用，从 Document、Node 和向量索引讲到检索器、查询引擎和答案合成，解释如何从回答中的引用编号找到原文。
category: AI 应用开发
tag:
  - LlamaIndex
  - RAG
  - Python
head:
  - - meta
    - name: keywords
      content: LlamaIndex,RAG,Document,Node,IngestionPipeline,VectorStoreIndex,Retriever,QueryEngine,Response Synthesizer,CitationQueryEngine,知识库问答
---

大模型在训练时学到了不少通用知识。要让它根据公司内部的技术文档、刚刚修订的产品手册回答问题，该怎么做呢？

一种常见的做法是 [RAG（检索增强生成）](../rag/rag-basis.md#rag-工作原理了解吗)。用户提问时，先从这些文档里找出相关内容，再把原文和问题一起交给大模型，让它参考原文作答。

## 什么是 LlamaIndex？

**[LlamaIndex](https://developers.llamaindex.ai/python/framework/getting_started/concepts/) 是一个帮助开发者把自己的数据接入大模型应用的开源框架。** 用它做知识库问答时，加载文档、切分正文、建立索引、检索资料和生成回答都有相应的组件。

**向量数据库已经能做相似度检索了，为什么还需要 LlamaIndex 呢？**

![RAG 建立索引和检索生成回答的过程](https://oss.javaguide.cn/github/javaguide/ai/rag/rag-index-and-retrieval-explainer.webp)

看一下图中检索前后的步骤。建索引时要把文档切成合适的片段，尽量保留理解关键句所需的上下文。检索以后还要挑出交给模型的材料，用户想核对某句话时，得能从回答追溯到原文。

LlamaIndex 把这些步骤拆开，允许我们单独替换其中一个环节。比如保留原来的向量库和检索器，只调整交给模型的材料和生成回答的方式。

下面以 Python 的 [`llama-index-core` 0.14.26](https://pypi.org/project/llama-index-core/0.14.26/) 为例。

## 一份文档是怎么变成多个节点的？

### Document 和 Node 有什么区别？

`Document` 表示读取器加载进来的一份数据。为了能单独检索其中一段文字，我们可以再把它拆成多个节点（`Node`）。

商城的《售后手册》是一份 12 页的 PDF。用读取器（Reader）加载以后，内存里会有几个 `Document`？

得看读取器怎么读。把整份手册的文字放在一起，可以得到一个 `Document`。按页读取，一页一个 `Document`，就有 12 个。希望用户点开引用直接跳到相应的页面，读取时就得留意页码。

`Document` 除了正文，还可以带上来源、页码、版本等元数据。比如我们可以把第 6 页表示成下面这样，`page_text` 是这一页提取出来的文字。

```python
page = Document(
    text=page_text,
    metadata={
        "file": "售后手册",
        "page": 6,
        "revision": "v2",
    },
)
```

第 6 页介绍了耳塞套等随箱配件的补寄规定，还写了商品换货和维修。要是直接给整页生成一个向量，用户只问耳塞套的时候，另外几部分内容也会参与计算。

我们可以用 `SentenceSplitter` 这样的节点解析器，按照设定的长度拆分正文，尽量保留完整的句子。拆出来的每一段可以用一个 `TextNode` 表示，它是 [Node（节点）](https://developers.llamaindex.ai/python/framework/module_guides/loading/documents_and_nodes/) 的一种。

把一份 `Document` 拆成多个文本节点后，每个节点都有自己的 ID，也可以继承原文档的元数据。这样，检索器就能单独找出一段话，应用也能顺着它的来源找到原文档。

![节点解析器将一份 Document 切分成多个 Node，每个节点有独立的 ID，还可以继承文档的元数据](https://oss.javaguide.cn/github/javaguide/ai/framework/document-and-nodes.webp)

节点之间还可以有前后关系。假如检索到的条款只有一句“上述情况除外”，程序可以顺着关系找到前面那一段，看看“上述情况”指的是什么。

**有了前后关系，检索时就会自动把前一段也查出来吗？** 不会。普通的向量检索可以只返回命中的节点。需要把相邻内容一起交给模型，还得在检索后把相关节点取出来。

### 页码也要拿去计算向量吗？

第 6 页和第 9 页都可能出现“运费”这两个字。我们希望用户点开引用时知道条款在哪一页，可是在判断一段话和“运费谁出”有多相关时，页码通常帮不上什么忙。

LlamaIndex 可以给同一个节点生成不同用途的文本。比如给第 6 页的节点设置下面这个属性。

```python
node.excluded_embed_metadata_keys = ["page"]
```

这时再用 `node.get_content(metadata_mode=MetadataMode.EMBED)` 取出准备用来生成向量的内容，就看不到 `page: 6` 了。再读 `node.metadata["page"]`，页码还在。

类似地，`excluded_llm_metadata_keys` 可以控制按 `MetadataMode.LLM` 取内容时，哪些元数据不拼进文本。两个设置各管一处。给用户展示原文时，还可以从元数据里取出文件名和页码，生成跳转链接。

同样，给节点标上 `revision: v2` 只是记录了版本。两版手册放在同一个库里，应用还得确定该用哪一版，检索时加上相应的过滤条件。

### IngestionPipeline 有什么用？

读取文件以后，我们可能要清理页眉页脚、拆分正文、提取标题，再计算向量。LlamaIndex 把这些处理步骤称为 **Transformation（转换）**，可以通过 [IngestionPipeline](https://developers.llamaindex.ai/python/framework/module_guides/loading/ingestion_pipeline/) 把它们组织起来。

假设昨天已经处理完了整份手册，今天运营同学只改了第 9 页的运费规定。还需要重新处理另外 11 页吗？

这里容易把两件事混在一起。

- **上次的计算结果还能不能用？** 如果输入和转换配置都没变，又保留了上次的转换缓存，就有机会直接复用结果。如果把分块大小改了，之前的分块结果就不能直接复用了。
- **知识库里哪份旧内容要更新？** 给管道配置文档存储、向量存储和相应的更新策略以后，可以根据文档 ID 找到上次保存的哈希值，判断这份文档的内容有没有变化。

假设每页对应一个 `Document`，两次导入时又能用同一个 ID 找到对应的那一页，就可以识别第 9 页的改动。要是每次导入都给它生成一个全新的 ID，旧的运费条款就可能还留在库里。

这里有个容易忽略的地方。假如你只改了分块大小，手册一字没动，重新导入后一定会按新的配置切分吗？

启用 [`UPSERTS` 策略](https://github.com/run-llama/llama_index/blob/v0.14.26/llama-index-core/llama_index/core/ingestion/pipeline.py#L469-L512) 后，管道会先按文档 ID 和内容哈希筛选需要处理的文档。

![同一文档 ID 下，UPSERTS 可以跳过内容未变的手册，只有进入转换管道后才会检查转换缓存并按需切分](https://oss.javaguide.cn/github/javaguide/ai/framework/upserts-before-splitting.webp)

看左边这份手册。分块大小虽然改了，手册的内容哈希却没变，管道可能在检查转换缓存之前就跳过了它。切分器连文档都没拿到，新配置自然用不上。要让新配置对已有文档生效，还得安排这些文档重新建索引。

页码本身也未必适合作为长期使用的 ID。往第 1 页前面插一页目录，后面所有条款的页码都变了。如果商城的内容系统给每条规定分配了稳定的条款编号，可以用它识别同一条规定，另外保存各个版本里的页码。具体可以看[知识库更新中的元数据设计](../rag/rag-knowledge-update.md#如何设计支持更新的元数据体系)。

## VectorStoreIndex 和向量数据库有什么区别？

向量数据库负责存储向量、按相似度查询。LlamaIndex 的 `VectorStoreIndex` 把它和文档节点联系起来，检索器才能根据查询结果取回原文。

假设我们已经把手册拆成了多个节点，`embed_model` 是配置好的 Embedding 模型。创建向量索引的代码可以很短。

```python
index = VectorStoreIndex(
    nodes,
    embed_model=embed_model,
)
```

[VectorStoreIndex](https://developers.llamaindex.ai/python/framework/module_guides/indexing/vector_store_index/) 会为还没有向量的节点计算向量，交给底层的 **Vector Store（向量存储）** 保存。等用户提问时，再由和这个索引配套的检索器去查。

向量库返回了两个 ID 和两个相似度分数，模型还得读到对应的原文，才能回答“运费谁出”。顺着 ID 找原文，就能看出下面几个 Store 的分工。

| 组件           | 保存什么？                                           |
| -------------- | ---------------------------------------------------- |
| Vector Store   | 向量和检索需要的数据。有些实现还会保存原文和元数据   |
| Document Store | 文档或节点，可以按 ID 取回节点内容                   |
| Index Store    | 索引结构，比如向量存储返回的 ID 和节点 ID 的对应关系 |

这三个组件的名字不一样，并不意味着每建一次索引就要把原文存三遍。

看一下 [VectorStoreIndex 写入节点的代码](https://github.com/run-llama/llama_index/blob/v0.14.26/llama-index-core/llama_index/core/indices/vector_store/base.py#L215-L253)。底层向量存储不保存文本时，框架会把去掉向量的节点副本写入文档存储，保留查回原文需要的对应关系。假如底层已经能保存文本，普通文本节点默认就可以省下这份额外的存储。

只返回 ID 和分数的情况下，应用可以沿着图里的对应关系找回运费条款。

![向量检索返回向量 ID 和分数，VectorStoreIndex 根据索引结构找到节点 ID，再从 Document Store 取回原文](./images/llamaindex/vector-store-lookup.svg)

这也解释了为什么有时候向量库里明明能查到数据，应用重启后却拿不到原文。原文如果放在进程内的文档存储里，重启后只连上原来的向量库，之前保存在内存里的内容就找不回来了。

## 检索器和查询引擎有什么区别？

**检索器负责找材料，查询引擎负责组织回答。** 如果只想知道索引里有哪些内容和问题相关，调用检索器就够了。要让模型参考这些材料回答问题，可以把检索器交给查询引擎。

### Retriever 返回的是什么？

这里的向量检索器返回一组 `NodeWithScore`，每一项都包含一个节点和相应的分数。我们可以用它们检查答题所需的材料找齐了没有。

> 今天是签收第 5 天，发现耳机少了一对耳塞套，还能申请补寄吗？运费谁出？

用户一口气问了两件事。把这段话作为 `question` 交给检索器，设置 `similarity_top_k=2`，看看排在前面的两个节点能不能把这两个问题都解释清楚。

```python
retriever = index.as_retriever(
    similarity_top_k=2,
)
hits = retriever.retrieve(question)
```

检索器先把用户的问题转换成向量，查询相似的节点，再把结果整理成列表返回给调用方。我们可以读 `hits[0].node` 里的原文，也可以看 `hits[0].score`。

为了让每次查询的结果都一样，我们从手册里取出 3 个短段落，分别讲缺件、运费和发票。用模拟的 Embedding 模型给问题和这 3 段文字返回固定向量，实际用 `VectorStoreIndex` 查询，取前两项。

| 检索结果        | 原文内容                                                      | 相似度 |
| --------------- | ------------------------------------------------------------- | ------ |
| 第 6 页的节点 A | 耳塞套属于随箱配件。随箱配件缺失，可在签收后 7 天内申请补寄。 | 1.0    |
| 第 9 页的节点 B | 经核实确为发货时漏装的配件，补寄运费由商城承担。              | 0.8    |

节点 A 的相似度最高，运费条款却只在 B 里。**和整个问题最相似的一段话，未必包含回答每个子问题需要的依据。**

这里的 0.8 是模拟向量算出来的相似度，不能理解成“有八成把握回答正确”。换一个 Embedding 模型，分数分布就可能变了。有的向量库返回的是距离，反倒是数值越小越接近。选过滤阈值之前，先弄清楚检索器返回的分数是怎么算的，再拿几组知道答案的问题试试。

### Query Engine 比 Retriever 多做了什么？

`retriever.retrieve(question)` 返回了两段原文。想要一段可以直接发给用户的答复，还得把这两段原文和问题一起交给大模型。我们可以用同一个索引创建查询引擎，`llm` 是用来生成回答的模型。

```python
engine = index.as_query_engine(
    similarity_top_k=2,
    llm=llm,
)
response = engine.query(question)
```

这次拿到的 `response` 里已经有了回答。在常见的 [RetrieverQueryEngine](https://developers.llamaindex.ai/python/framework/module_guides/querying/) 里，一次查询会经历下面几个环节。

1. **Retriever（检索器）** 找到可能有用的节点，返回节点和分数。
2. **Node Postprocessor（节点后处理器）** 可以过滤低分节点、重新排序，也可以补充相邻内容。
3. **Response Synthesizer（答案合成器）** 把问题和处理过的材料组织成模型输入，生成回答。

![检索器返回节点和分数，查询引擎在检索后可对节点做后处理，再结合问题和材料生成回答](https://oss.javaguide.cn/github/javaguide/ai/framework/retriever-query-engine.webp)

**检索器找到了某段原文，模型就一定能看到吗？**

假设我们给上面的查询加了一个 `SimilarityPostprocessor`，只保留相似度不低于 0.9 的节点。检索记录里仍然看得到 A 和 B，交给答案合成器的却只剩 A 了。

用户反馈“客服没告诉我运费谁出”，你去查向量库，发现第二条结果就是运费规定。如果检查到这里就停了，很容易以为是模型没看懂。再看一眼后处理留下的节点就会发现，模型压根没读到这条规定。

## 只检索了两个节点，怎么会有三条引用？

先去掉分数过滤，让 A 和 B 都保留下来，再要求客服给每个结论标明出处。

> 可以申请补寄 `[1][2]`。核实为发货时漏装后，补寄运费由商城承担 `[3]`。

在检索结果里，运费条款排第 2，到了回答里却标成了 `[3]`。我们把普通的查询引擎换成 **CitationQueryEngine（引用查询引擎）**，看看它在把原文交给模型之前做了什么。

### 引用编号是在哪一步生成的？

**检索完成以后，引用查询引擎会把入选节点切成引用片段，再按片段编号。** 一个检索结果就可能对应两条引用。

建索引时，我们把第 6 页的两句话放在同一个节点里。这样用户问起“耳塞套”时，检索到的段落里连“随箱配件缺失怎么办”也一起带上了。

等到要给用户标明出处的时候，这两句话其实说明了两件事。一句说明耳塞套属于哪类商品配件，另一句说明可以在多长时间内申请补寄。用户点开“7 天内”这处引用，看到后一句就够了。

所以，**建索引时切多大一段方便检索，生成回答时引用多大一段方便用户核对，可以分别决定。**

`CitationQueryEngine` 在检索和后处理完成以后，会把入选节点里的文字[再切分一次并依次编号](https://github.com/run-llama/llama_index/blob/v0.14.26/llama-index-core/llama_index/core/query_engine/citation_query_engine.py#L322-L352)。默认使用 `SentenceSplitter`，可以通过 `citation_chunk_size` 和 `citation_chunk_overlap` 设置引用片段的大小和重叠量，也可以传入自己的切分器。

为了看清编号是怎么来的，我们把节点 A 的两句话分两行写，节点 B 只有一行。下面的 `line_splitter` 按换行符切分，`llm` 是用来记录模型输入、返回预先写好答案的模拟模型。

```python
engine = CitationQueryEngine.from_args(
    index,
    similarity_top_k=2,
    text_splitter=line_splitter,
    llm=llm,
)
response = engine.query(question)
```

看一下这次实际交给模型的材料，省略文件名等元数据后，就剩下面三段。

| 编号     | 交给模型的原文                                   | 来自哪里？      |
| -------- | ------------------------------------------------ | --------------- |
| Source 1 | 耳塞套属于随箱配件。                             | 第 6 页，节点 A |
| Source 2 | 随箱配件缺失，可在签收后 7 天内申请补寄。        | 第 6 页，节点 A |
| Source 3 | 经核实确为发货时漏装的配件，补寄运费由商城承担。 | 第 9 页，节点 B |

节点 A 拆成了两段，分别是 `Source 1` 和 `Source 2`。节点 B 在检索结果里排第二，到了模型这里就成了 `Source 3`。**`similarity_top_k` 控制的是向量检索要取多少个节点，引用编号取决于这些节点又被切成了多少段。**

当初给节点 A 算出来的相似度是 1.0。再看 `Source 1` 和 `Source 2` 的分数，两个都是 1.0。它们沿用了 A 的分数，检索器并没有拿这两句话分别和用户问题再算一遍相似度。

![第 6 页的节点 A 分成 Source 1 和 Source 2，均沿用 1.0 分，第 9 页的节点 B 对应 Source 3，沿用 0.8 分](./images/llamaindex/citation-source-split.svg)

### 拿到 source_nodes 就能证明回答有依据吗？

不能。`source_nodes` 列出了交给答案合成器的材料。还要核对两个问题，回答里的引用编号能不能找到对应的材料，材料里的原话能不能支持这个结论。

在这个例子里，如果用户点击 `[3]`，可以从 `response.source_nodes[2]` 里取出第 3 条材料。引用从 1 开始编号，Python 列表下标从 0 开始。再读这个节点的 `metadata`，就可以找到对应版本的手册和第 9 页。

这里得留意，`[3]` 只表示本次回答里第 3 份材料。换个问题，或者给检索结果重新排个序，第 3 份材料就可能变了。要是希望下个月打开这条客服记录，还能看到当时的原文，建议把这次的编号、引用片段、文档版本和原文位置一起保存下来。

还有个细节。这个版本新生成的文本引用节点有自己的 ID，也没有沿用原节点的字符起止位置。原节点本身的位置还在。原文一整段的起止位置，显然不能直接当作其中一句话的位置。要在 PDF 上精确高亮这句话，还得在解析和切分时保留能定位到原文的信息。

**那有没有可能回答里真的出现了一个不存在的 `[3]` 呢？**

我们把 0.9 的过滤阈值加回来，让模拟模型仍然返回带有“补寄运费由商城承担 `[3]`”的那段回答。

| 检查项                | 不过滤 | 加上过滤 |
| --------------------- | ------ | -------- |
| 向量检索返回的节点    | A、B   | A、B     |
| 后处理留下的节点      | A、B   | A        |
| `source_nodes` 的长度 | 3      | 2        |
| 回答中有没有 `[3]`    | 有     | 有       |

第二次，运费条款已经被过滤掉了。模型照样可以在生成的文字里写一个 `[3]`，程序却找不到对应的材料。读一下[答案合成器封装结果的代码](https://github.com/run-llama/llama_index/blob/v0.14.26/llama-index-core/llama_index/core/response_synthesizers/base.py#L285-L302)就能发现，`source_nodes` 来自传给合成器的节点。即使模型只引用了其中一条，其他候选材料也可以出现在这里。

就算编号都对得上，如果把“经核实确为发货时漏装”改成“不管什么原因丢了都包邮”，引用的原文也支持不了这个结论。所以，展示引用前可以先检查编号有没有越界，再核对[回答里的每个结论有没有相应的依据](../rag/rag-evaluation.md#生成回答怎么评)。

## 答案合成器会调用几次大模型？

得看合成器怎么组织材料。同样是刚才那三段原文，逐段修改答案可能要调三次模型，拼在一起生成答复可能只调一次。换成几十页规定，一次放不下又该怎么办？

LlamaIndex 提供了多种[答案合成方式](https://developers.llamaindex.ai/python/framework/module_guides/querying/response_synthesizers/)。我们拿前面那三条材料看看它们的区别。

- **refine** 先根据第一段回答，再把原问题、已有回答和第二段材料一起交给模型，让它补充或修改答案。看到第三段时，模型才有依据补上运费由谁承担。
- **compact** 先看看除掉提示词等内容还剩多少空间，尽量把能放下的材料拼到一起。放不下就分成几组，再按 `refine` 的方式逐组处理。
- **tree_summarize** 把材料分组，每组分别生成摘要。如果所有摘要放在一起还是太长，就再分组汇总，直到能生成最终结果。

要看清后两种方式的区别，我们把材料换成 4 段较长的规定。假设每次能放下两段原文，最后两份摘要也能一起放下。用 `compact` 时，处理第 ③、④ 段还要带上前两段生成的回答。换成 `tree_summarize`，两组材料可以各自生成摘要。

![refine 逐段更新答案，compact 先把材料合成能放下的组再逐组更新，tree_summarize 先分别生成摘要再汇总](./images/llamaindex/response-synthesis.svg)

再回到《售后手册》里那 3 条很短的引用片段。我们先不加分数过滤，给模拟模型的生成方法加个计数器。`refine` 调用了 3 次，引用查询引擎默认使用的 `compact` 只调用了 1 次。再换成 `tree_summarize` 也是 1 次，因为这些材料一次就放得下。

这里统计的是生成回答时的模型调用次数。把问题转换成向量用到的 Embedding 模型、给候选材料重新打分用到的 Reranker，都没算在里面。

## 有了查询引擎，为什么还需要 Chat Engine 和 Agent？

用户看完补寄规定又问：“那要是我自己弄丢的呢？”

如果把这句话单独交给检索器，连丢的是什么都不知道。**Chat Engine** 可以把前后的问答联系起来。比如，先根据前面的对话把问题改写成“用户自己遗失耳塞套，补寄运费由谁承担”，再交给查询引擎。

换个问题，“你帮我看看订单 A 的补寄申请通过了没有？”这次就算把售后手册从头到尾读一遍，也找不到这笔申请的处理进度。

可以把查询手册的能力封装成 `QueryEngineTool`，再提供一个查申请进度的工具。由 [Agent](../agent/agent-basis.md) 根据问题决定查规定、查申请，还是两个都要查。如果业务上要求每次提交申请前都要核对订单，也可以用 [Workflow](https://developers.llamaindex.ai/python/llamaagents/workflows/) 规定处理顺序。LlamaIndex 的工作流按事件组织步骤，比如查到订单后发出一个事件，接收这类事件的步骤再去核对配件清单。

当一个 Agent 负责回答问题，另一个 Agent 负责提交申请时，两者怎么分工？可以对照 [OpenAI Agents SDK 的任务移交与工具调用](./openai-agents-sdk.md#handoff-和把-agent-当作工具有什么区别)。

## LlamaIndex 和 LangChain 怎么选？

假如项目里已经有一个搜索服务，能按商品、手册版本和用户权限返回原文片段，客服只需要把这些材料交给模型生成回答，我会先复用原来的检索接口。需要引用时，把每条材料编好号、保留出处，也能自己完成。

如果最费工夫的是从各种文档中提取内容、保留原文位置、组合不同的检索方法，还要比较不同的答案合成方式，可以重点看看 LlamaIndex 提供的这些组件。

如果项目已经用 [LangChain](./langchain.md#有了会话记忆-为什么还要检索) 管理工具、消息和 Agent 循环，也可以继续用它，让其中一个工具调用 LlamaIndex 的查询引擎。

### 用 LangChain 调用查询引擎，引用怎么交给页面？

假如只返回 `str(response)`，外层 Agent 能读到回答里的 `[3]`，前端到哪儿去找它对应的手册第 9 页呢？

用 LlamaIndex 自带的 [QueryEngineTool](https://github.com/run-llama/llama_index/blob/v0.14.26/llama-index-core/llama_index/core/tools/query_engine.py#L68-L86) 调用前面的查询引擎，`tool_output.content` 里是回答文本，`tool_output.raw_output` 里还保留着完整的响应对象。应用可以从 `tool_output.raw_output.source_nodes` 取出原文和页码。

外层的 LangChain 工具要把这两部分都留下来，可以用 [`@tool(response_format="content_and_artifact")`](https://reference.langchain.com/python/langchain-core/tools/convert/tool)。假设 `manual` 是封装了前面那个引用查询引擎的 `QueryEngineTool`，工具可以这样写。

```python
from langchain.tools import tool

@tool(response_format="content_and_artifact")
def search_manual(question: str) -> tuple:
    """查询售后手册，保留每条引用的出处。"""
    result = manual.call(question)
    sources = [
        {"text": item.node.get_content(), "metadata": item.node.metadata}
        for item in result.raw_output.source_nodes
    ]
    return result.content, sources
```

Agent 调用这个工具后，元组里的两项分别放进 [LangChain 工具消息](./langchain.md#工具返回的字典会自动写入-agent-的状态吗)的 `content` 和 `artifact`。模型读到的是带编号的回答。沿用前面没有过滤掉节点 B 的例子，应用从这条消息的 `artifact[2]` 就能找到运费规定和它的页码。

假如 Agent 查了两次手册，两次回答里都出现了 `[3]`，页面该打开哪一页？每次查询都会重新编号。应用得把引用和对应的工具调用关联起来。如果外层模型又把两份答复合成了一段话，展示之前还得核对最终的编号和原文能不能对上。

## 总结

回到开头的问题。向量库能找出和用户问题相似的节点，LlamaIndex 还把文档切分、检索、后处理和答案合成串了起来。建索引时按段落切分，回答时可以把同一段里的两句话分开编号，所以两个检索节点也能得到三条引用。

排查回答时，我会把**检索到的节点、实际发给模型的材料和最后的答复**放在一起看。拿运费条款来说，压根没检索到、检索到了又被过滤掉、模型读到了却漏掉适用条件，这三种情况要改的地方就不一样。
