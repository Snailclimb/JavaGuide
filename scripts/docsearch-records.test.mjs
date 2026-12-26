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
