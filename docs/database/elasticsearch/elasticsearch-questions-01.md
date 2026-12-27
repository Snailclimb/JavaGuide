---
title: Elasticsearch 常见面试题总结
cguideBanner: false
description: 以商城搜索无线鼠标为例，讲解 Elasticsearch 面试常问的倒排索引、match 和 term 的区别、主分片与副本分片的作用，以及写入成功后搜不到商品的原因。
category: 数据库
tag:
  - NoSQL
  - Elasticsearch
head:
  - - meta
    - name: keywords
      content: Elasticsearch面试题,ES索引,倒排索引,分片副本,全文搜索,match,term,Lucene,refresh
---

用户在商城搜索 `Wireless Mouse`（无线鼠标），结果里却有 `Wireless Keyboard`（无线键盘）。把 Elasticsearch（简称 ES）的 `match` 查询换成 `term`，这回连标题正好叫 `Wireless Mouse` 的商品也搜不到了。怎么回事？

如果你在简历上写了“使用 Elasticsearch 实现商品搜索”，面试官除了问倒排索引的原理，还可能顺着商品从上架到被搜出来的过程，问你几个问题。

- **商品上架**。商品标题和商品编号都用字符串表示，在 ES 里应该用同一种字段类型吗？
- **写入索引**。一个索引有多个主分片，商品会写到哪个分片？为什么写入成功后，立刻搜索却找不到？
- **搜索商品**。输入两个关键词，标题里出现一个就行，还是两个都得有？搜索结果来自不同的分片，怎么取出排在最前面的 10 件商品？

## 搜无线鼠标，怎么把无线键盘也搜出来了？

从商城里挑出 4 件商品，每件商品在 ES 里对应一条文档。为了方便大家观察分词结果，这里用英文标题。

| 商品 ID | 标题                  |
| ------- | --------------------- |
| 1       | Wireless Mouse        |
| 2       | Wireless Keyboard     |
| 3       | Wireless Gaming Mouse |
| 4       | Wireless Mouse Pro    |

商品标题 `title` 用 `text` 类型，采用默认的 `standard` 分析器。拿 3 号商品举例，标题会被拆成 `wireless`、`gaming` 和 `mouse` 三个词项（term）。

ES 底层使用 Lucene 建立**倒排索引**，记录每个词项出现在哪些文档里。拿其中两个词项举例，这里直接用商品 ID 代表文档编号。

| 词项       | 包含该词项的商品 ID |
| ---------- | ------------------- |
| `wireless` | 1、2、3、4          |
| `mouse`    | 1、3、4             |

假设搜索框里的内容是 `Wireless Mouse`，后台发给 ES 的查询条件如下。

```json
{
  "query": {
    "match": { "title": "Wireless Mouse" }
  }
}
```

[match 查询](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-match-query)会把查询文本也拆成 `wireless` 和 `mouse` 两个词项，默认用 `or` 连接。**只要命中其中一个词就行**，所以标题里有 `wireless` 的键盘也被搜出来了。

如果要求两个词都出现，可以把 `match` 的 `operator` 设为 `and`。查到上面两份倒排列表，取交集就能找到 1、3、4 号商品，无须逐条读取商品标题。

**那为什么换成 `term`，连 1 号商品也搜不到了？**

`term` 不会把 `Wireless Mouse` 拆开，会拿整个字符串去匹配 `title` 的词项。你再看看上面的倒排表，里面有 `wireless`，也有 `mouse`，却没有 `Wireless Mouse` 这个完整的词项。

如果运营在后台要按完整标题查商品，可以在建索引时给 `title` 加一个 `keyword` 类型的子字段 `title.raw`，保留标题原文。对这个子字段用 `term` 查询 `Wireless Mouse`，就只会查到 1 号商品。商品编号通常只需要精确匹配，直接用 `keyword` 就可以了。

![搜索 Wireless Mouse 时，默认并集包含键盘，交集去掉键盘，只有完整标题字段精确命中商品 1](./images/elasticsearch-questions-01/es-title-query-terms.svg)

## 3 个主分片，每个有 1 个副本，一次搜索要查几个分片？

写入商品时，接收请求的协调节点默认用文档 `_id` 作为路由值，算出目标主分片。主分片执行写入，再把操作发给同步副本。这样，3 个主分片各存一部分商品，每个副本分片保存对应主分片的数据。

按标题搜索时，协调节点事先不知道哪些分片有无线鼠标。要查遍整个索引，正常情况下从每组主副分片里各选一个就够了，**一共查 3 个**。副本可以分担其他查询请求，主分片所在节点宕机时，符合条件的副本还能被提升为主分片。

面试官接着问，**首页只展示 10 件商品，每个分片返回 4 件，凑够 12 件再选 10 件行不行？**

假设评分最高的 10 件商品都在分片 A 上，它只返回前 4 件，剩下 6 件就没机会出现在首页了。

![三个分片各提交本地前 10 名，协调节点从最多 30 个候选中选出全局前 10 名](https://oss.javaguide.cn/github/javaguide/database/elasticsearch/elasticsearch-shard-top-k.webp)

所以，即使首页只展示 10 件商品，每个分片也得先选出自己的前 10 名，把文档编号和评分等信息发给协调节点。某个分片没凑够 10 件，有几件就返回几件。协调节点从**最多 30 个候选**中选出全局前 10 名，再去相应分片取回商品详情。

## 项目里用过 ES，面试前怎么复习？

我建议大家找一件刚上架的商品，试着解释一个现象。按 ID 调用 ES 的 GET 接口能拿到商品详情，马上按标题搜，却要等一会儿才搜得到。问题出在哪儿？

GET 接口默认支持实时读取。全文搜索要等 ES 刷新（`refresh`），打开新的 Lucene 段后，才能看到这次写入。如果后台上架后需要立即搜索验证，可以在写入请求里加上 [`refresh=wait_for`](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/refresh-parameter)，代价是要多等一段时间才会收到写入响应。

如果按 ID 查 ES 也找不到，商品又是先写到 MySQL 的，就得先确认[同步任务](../mysql/mysql-to-elasticsearch-sync.md)有没有把商品数据送到 ES。这一步还没完成，刷新多少次索引都没用。

还有一个练习。给开头的搜索框加个条件，两个词必须按顺序紧挨着出现，标题前后可以有其他词。上面 4 件商品里，应该留下哪几件？

可以试试 `match_phrase`。默认情况下，它会检查词项的位置，1 号和 4 号商品都能匹配。3 号商品的两个词中间隔了一个 `Gaming`，所以这次会被排除。

## 更多 Elasticsearch 面试题

想把这道题换成自己项目里的中文商品名，可以先用 `_analyze` 看看实际分出了哪些词。要是分出来的词就和你预想的不一样，只改查询条件，可能怎么调都搜不准。

我在[《Java 面试指北》](../../zhuanlan/java-mian-shi-zhi-bei.md)的「技术面试题篇」里，还整理了分词器、Mapping、索引和集群相关的常见问题。复习时可以挑一个自己用过的搜索框，从建索引、写入一件商品，一直讲到用户在首页看到它，看看哪个环节还说不清楚。

![Elasticsearch 面试题预览](https://oss.javaguide.cn/javamianshizhibei/elasticsearch-questions.png)

<!-- @include: @original-column.snippet.md -->
