import assert from "node:assert/strict";
import test from "node:test";
import { extractRecords } from "./docsearch-records.mjs";

const page = (body) =>
  `<main><h1>JavaGuide</h1><div id="markdown-content">${body}</div></main>`;

test("过滤重复推广，保留同名技术正文和实际项目卡片", () => {
  const url = "https://javaguide.cn/ai/rag/rag-basis.html";
  const records = extractRecords(
    url,
    page(`
      <h2 id="原理">RAG 原理</h2>
      <p>AI 模拟面试 2.0 如何检索笔记？</p>
      <div data-docsearch-ignore><h2 id="推荐">项目推荐</h2><p>广告</p></div>
      <p>检索结果</p>
      <ul id="项目"><li>多 Agent 股票分析</li></ul>
      <div data-docsearch-ignore><p>共用文末推广</p></div>
    `),
  );
  assert.deepEqual(
    records.map(({ content, url }) => [content, url]),
    [
      [null, url],
      [null, `${url}#原理`],
      ["AI 模拟面试 2.0 如何检索笔记？", `${url}#原理`],
      ["检索结果", `${url}#原理`],
      ["多 Agent 股票分析", `${url}#项目`],
    ],
  );
});

test("旧介绍不收录，知识星球搜索词指向 CGuide 老球友权益小节", () => {
  const base = "https://javaguide.cn/about-the-author/";
  assert.deepEqual(
    extractRecords(
      base + "zhishixingqiu-two-years.html",
      page("<p>旧优惠券</p>"),
    ),
    [],
  );
  const url = base + "cguide.html";
  const anchor = "老球友如何领取权益";
  const records = extractRecords(
    url,
    page(
      `<p>关于我</p><h2 id="${anchor}">老球友如何领取权益？</h2><p>领取步骤</p>`,
    ),
  );
  assert.equal(records[1].url, url);
  assert.match(records[2].hierarchy.lvl2, /知识星球.*老球友.*权益/);
  assert.equal(records[2].url, `${url}#${anchor}`);
  assert.equal(records[3].url, records[2].url);
  assert.ok(records[2].weight.pageRank > records[3].weight.pageRank);
});

test("嵌套列表和引用只索引各自的正文，保留行内格式和上级锚点", () => {
  const url =
    "https://javaguide.cn/java/collection/linkedlist-source-code.html";
  const records = extractRecords(
    url,
    page(`
      <h2 id="删除">删除节点</h2>
      <ol><li>判断 <code>x</code> 的位置：
        <ul><li>头节点更新 first</li><li>尾节点更新 last</li></ul>
      </li></ol>
      <blockquote id="说明"><p>修改链表长度</p></blockquote>
    `),
  );
  assert.deepEqual(
    records.filter((r) => r.content).map((r) => [r.content, r.anchor]),
    [
      ["判断 x 的位置：", "删除"],
      ["头节点更新 first", "删除"],
      ["尾节点更新 last", "删除"],
      ["修改链表长度", "说明"],
    ],
  );
});

test("标题层级越高权重越大，正文最低", () => {
  const records = extractRecords(
    "https://javaguide.cn/java/collection/hashmap-source-code.html",
    page(
      `<h2 id="a">二级</h2><h3 id="b">三级</h3><h4 id="c">四级</h4><h5 id="d">五级</h5><h6 id="e">六级</h6><p>正文</p>`,
    ),
  );
  // customRanking 按 desc(weight.level) 排序。
  assert.deepEqual(
    records
      .toSorted((a, b) => b.weight.level - a.weight.level)
      .map(({ type }) => type),
    ["lvl1", "lvl2", "lvl3", "lvl4", "lvl5", "lvl6", "content"],
  );
});
