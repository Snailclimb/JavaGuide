import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { load } from "cheerio";
import { readFile } from "node:fs/promises";
import path from "node:path";

const appId = process.env.DOCSEARCH_APP_ID;
const apiKey = process.env.DOCSEARCH_ADMIN_API_KEY;
const indexName = process.env.DOCSEARCH_INDEX_NAME || "javaguide";
const sitemapUrl =
  process.env.DOCSEARCH_SITEMAP_URL || "https://javaguide.cn/sitemap.xml";
const sourceDir = process.env.DOCSEARCH_SOURCE_DIR;
const maxUrls = Number(process.env.DOCSEARCH_MAX_URLS || 0);
const concurrency = Number(process.env.DOCSEARCH_CONCURRENCY || 6);

if (!appId || !apiKey) {
  console.error(
    "Missing DOCSEARCH_APP_ID or DOCSEARCH_ADMIN_API_KEY environment variable.",
  );
  process.exit(1);
}

const algoliaHost = `https://${appId}.algolia.net`;
const algoliaHeaders = {
  "X-Algolia-Application-Id": appId,
  "X-Algolia-API-Key": apiKey,
  "Content-Type": "application/json",
};

const textOf = ($, selector) =>
  $(selector).first().text().replace(/\s+/g, " ").trim();

async function algoliaRequest(path, body, method = "POST") {
  const response = await fetch(`${algoliaHost}${path}`, {
    method,
    headers: algoliaHeaders,
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    const error = new Error(
      `Algolia request failed ${response.status}: ${text}`,
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}

async function waitForTask(indexPath, { taskID }) {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    const task = await algoliaRequest(
      `${indexPath}/task/${taskID}`,
      undefined,
      "GET",
    );
    if (task.status === "published") return;
    await delay(1000);
  }
  throw new Error(`Timed out waiting for Algolia task ${taskID}`);
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "JavaGuide-DocSearch-Indexer/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`${url} responded with HTTP ${response.status}`);
  }

  return response.text();
}

async function readSitemap() {
  if (!sourceDir) {
    return fetchText(sitemapUrl);
  }

  return readFile(path.join(sourceDir, "sitemap.xml"), "utf8");
}

async function readPageHtml(url) {
  if (!sourceDir) {
    return fetchText(url);
  }

  const { pathname } = new URL(url);
  const relativePath =
    pathname === "/"
      ? "index.html"
      : pathname.endsWith("/")
        ? path.join(decodeURIComponent(pathname.slice(1)), "index.html")
        : decodeURIComponent(pathname.slice(1));

  const root = path.resolve(sourceDir);
  const file = path.resolve(root, relativePath);
  if (!file.startsWith(root + path.sep))
    throw new Error(`Invalid sitemap URL: ${url}`);
  return readFile(file, "utf8");
}

function extractUrlsFromSitemap(xml) {
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map((match) => match[1].trim())
    .filter((url) => url.startsWith("https://javaguide.cn/"))
    .filter((url) => !url.includes("/assets/"))
    .filter((url) => !url.endsWith("/404.html"));

  return maxUrls > 0 ? urls.slice(0, maxUrls) : urls;
}

function recordFor({ url, title, hierarchy, content, anchor, type, position }) {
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
      pageRank: 0,
      level: type === "content" ? 0 : Number(type.replace("lvl", "")) || 0,
      position,
    },
    title,
  };
}

function extractRecords(url, html) {
  const $ = load(html);
  const contentRoot = $("#markdown-content");

  if (!contentRoot.length) {
    return [];
  }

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

  contentRoot
    .find("h2,h3,h4,h5,h6,p,li,td,blockquote")
    .each((index, element) => {
      const tag = element.name;
      const content = $(element).text().replace(/\s+/g, " ").trim();

      if (!content) {
        return;
      }

      const isHeading = /^h[2-6]$/.test(tag);

      if (isHeading) {
        const level = Number(tag.slice(1));

        for (let i = level; i <= 6; i += 1) {
          hierarchy[`lvl${i}`] = null;
        }

        hierarchy[`lvl${level}`] = content;
        currentAnchor = $(element).attr("id") || currentAnchor;
      }

      const anchor =
        $(element).attr("id") ||
        $(element).closest("[id]").attr("id") ||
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
        }),
      );
    });

  return records;
}

async function mapConcurrent(items, worker, limit) {
  const results = [];
  let next = 0;

  async function run() {
    while (next < items.length) {
      const current = next;
      next += 1;
      results[current] = await worker(items[current], current);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function main() {
  console.log(
    sourceDir
      ? `Reading local sitemap: ${path.join(sourceDir, "sitemap.xml")}`
      : `Reading sitemap: ${sitemapUrl}`,
  );
  const sitemap = await readSitemap();
  const urls = extractUrlsFromSitemap(sitemap);

  console.log(`Indexing ${urls.length} URL(s) into ${indexName}`);

  const pageRecords = await mapConcurrent(
    urls,
    async (url, index) => {
      const html = await readPageHtml(url);
      const records = extractRecords(url, html);
      console.log(`${index + 1}/${urls.length} ${records.length} ${url}`);
      return records;
    },
    concurrency,
  );

  const records = pageRecords.flat();
  console.log(`Extracted ${records.length} record(s)`);

  if (records.length === 0) {
    throw new Error("No records extracted; aborting Algolia update.");
  }

  const live = `/1/indexes/${encodeURIComponent(indexName)}`;
  const tempName = `${indexName}_stage_${randomUUID()}`;
  const stage = `/1/indexes/${encodeURIComponent(tempName)}`;
  try {
    let copy;
    try {
      copy = await algoliaRequest(`${live}/operation`, {
        operation: "copy",
        destination: tempName,
        scope: ["settings", "synonyms", "rules"],
      });
    } catch (error) {
      // A first-time setup has no existing index settings to preserve.
      if (error.status !== 404) throw error;
    }
    if (copy) await waitForTask(stage, copy);
    await populateIndex(stage, records);
    await verifyRecordCount(stage, records.length);
    const move = await algoliaRequest(`${stage}/operation`, {
      operation: "move",
      destination: indexName,
    });
    await waitForTask(live, move);
  } catch (error) {
    try {
      await algoliaRequest(stage, undefined, "DELETE");
    } catch (cleanupError) {
      if (cleanupError.status !== 404)
        console.warn(`Could not clean up ${tempName}: ${cleanupError.message}`);
    }
    throw error;
  }
  console.log(
    `Published ${records.length} records from ${urls.length} sitemap URLs to ${indexName}.`,
  );
}

async function verifyRecordCount(stage, expected) {
  const deadline = Date.now() + 180_000;
  let count;
  do {
    const result = await algoliaRequest(`${stage}/query`, {
      query: "",
      hitsPerPage: 0,
      distinct: false,
    });
    count = result.nbHits;
    if (count === expected) return;
    console.log(
      `Waiting for staged records to become searchable: ${count}/${expected}`,
    );
    await delay(3000);
  } while (Date.now() < deadline);
  throw new Error(`Staged index contains ${count} of ${expected} records`);
}

async function populateIndex(stage, records) {
  const settings = await algoliaRequest(
    `${stage}/settings`,
    {
      attributesForFaceting: ["type", "lang", "language", "version", "tags"],
      attributesToRetrieve: [
        "hierarchy",
        "content",
        "anchor",
        "url",
        "url_without_anchor",
        "type",
      ],
      attributesToHighlight: ["hierarchy", "content"],
      attributesToSnippet: ["content:10"],
      searchableAttributes: [
        "unordered(hierarchy.lvl0)",
        "unordered(hierarchy.lvl1)",
        "unordered(hierarchy.lvl2)",
        "unordered(hierarchy.lvl3)",
        "unordered(hierarchy.lvl4)",
        "unordered(hierarchy.lvl5)",
        "unordered(hierarchy.lvl6)",
        "content",
      ],
      distinct: true,
      attributeForDistinct: "url",
      customRanking: [
        "desc(weight.pageRank)",
        "desc(weight.level)",
        "asc(weight.position)",
      ],
      ranking: [
        "words",
        "filters",
        "typo",
        "attribute",
        "proximity",
        "exact",
        "custom",
      ],
      highlightPreTag: '<span class="algolia-docsearch-suggestion--highlight">',
      highlightPostTag: "</span>",
      minWordSizefor1Typo: 3,
      minWordSizefor2Typos: 7,
      allowTyposOnNumericTokens: false,
      minProximity: 1,
      ignorePlurals: true,
      advancedSyntax: true,
      removeWordsIfNoResults: "allOptional",
    },
    "PUT",
  );

  await waitForTask(stage, settings);
  const batches = [];
  for (let i = 0; i < records.length; i += 1000) {
    const chunk = records.slice(i, i + 1000);
    const batch = await algoliaRequest(`${stage}/batch`, {
      requests: chunk.map((body) => ({
        action: "addObject",
        body,
      })),
    });
    batches.push(batch);
    console.log(
      `Uploaded ${Math.min(i + chunk.length, records.length)}/${records.length}`,
    );
  }

  await mapConcurrent(batches, (task) => waitForTask(stage, task), 6);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
