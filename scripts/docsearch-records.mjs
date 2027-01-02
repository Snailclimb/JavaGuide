import { load } from "cheerio";

const textOf = ($, selector) =>
  $(selector).first().text().replace(/\s+/g, " ").trim();

function recordFor({
  url,
  title,
  hierarchy,
  content,
  anchor,
  type,
  position,
  pageRank = 0,
}) {
  const recordUrl = anchor ? `${url}#${anchor}` : url;

  return {
    objectID: `${url}#${position}`,
    hierarchy,
    content,
    anchor,
    url: recordUrl,
    url_without_anchor: url,
    type,
    lang: "zh-CN",
    language: "zh-CN",
    version: "current",
    tags: ["javaguide"],
    weight: {
      pageRank,
      level: type === "content" ? 0 : 100 - Number(type.slice(3)) * 10,
      position,
    },
    title,
  };
}

export function extractRecords(url, html) {
  const { pathname } = new URL(url);
  // 旧页仍可从收藏夹和历史链接打开，站内搜索只推荐现行入口。
  if (pathname === "/about-the-author/zhishixingqiu-two-years.html") return [];

  const $ = load(html);
  const contentRoot = $("#markdown-content");

  if (!contentRoot.length) {
    return [];
  }
  contentRoot.find("[data-docsearch-ignore]").remove();

  const title =
    textOf($, ".vp-page-title h1") ||
    textOf($, "main h1") ||
    textOf($, "title") ||
    "JavaGuide";

  const hierarchy = {
    lvl0: "JavaGuide",
    lvl1: title,
    lvl2: null,
    lvl3: null,
    lvl4: null,
    lvl5: null,
    lvl6: null,
  };
  const records = [
    recordFor({
      url,
      title,
      hierarchy: { ...hierarchy },
      content: null,
      anchor: null,
      type: "lvl1",
      position: 0,
    }),
  ];
  let currentAnchor = null;

  const blocks = "h2,h3,h4,h5,h6,p,li,td,blockquote";
  contentRoot
    // 嵌套的正文块会单独收录，不能再拼进上级的搜索摘要。
    .find(blocks)
    .each((index, element) => {
      const tag = element.name;
      let block = $(element);
      if (block.find(blocks).length) {
        block = block.clone();
        block.find(blocks).replaceWith(" ");
      }
      const content = block.text().replace(/\s+/g, " ").trim();

      if (!content) {
        return;
      }

      const isHeading = /^h[2-6]$/.test(tag);
      const id = $(element).attr("id");
      const isBenefitsHeading =
        pathname === "/about-the-author/cguide.html" &&
        tag === "h2" &&
        id === "老球友如何领取权益";

      if (isHeading) {
        const level = Number(tag.slice(1));

        for (let i = level; i <= 6; i += 1) {
          hierarchy[`lvl${i}`] = null;
        }

        // 用旧读者熟悉的名称检索，仍跳转到原有小节锚点。
        hierarchy[`lvl${level}`] = isBenefitsHeading
          ? "JavaGuide 知识星球老球友如何领取 CGuide 权益？"
          : content;
        currentAnchor = id || currentAnchor;
      }

      const anchor =
        id ||
        $(element)
          .parentsUntil("#markdown-content", "[id]")
          .first()
          .attr("id") ||
        currentAnchor;

      records.push(
        recordFor({
          url,
          title,
          hierarchy: { ...hierarchy },
          content: isHeading ? null : content,
          anchor,
          type: isHeading ? `lvl${tag.slice(1)}` : "content",
          position: index + 1,
          pageRank: isBenefitsHeading ? 1 : 0,
        }),
      );
    });

  return records;
}
