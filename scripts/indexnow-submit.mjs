import { readFile } from "node:fs/promises";
import path from "node:path";

const endpoint =
  process.env.INDEXNOW_ENDPOINT || "https://api.indexnow.org/IndexNow";
const host = process.env.INDEXNOW_HOST || "javaguide.cn";
const key = process.env.INDEXNOW_KEY;
const keyLocation =
  process.env.INDEXNOW_KEY_LOCATION ||
  (key ? `https://${host}/${key}.txt` : "");
const sitemapPath =
  process.env.INDEXNOW_SITEMAP_PATH || path.resolve("dist/sitemap.xml");
const args = process.argv.slice(2);

const shouldReadSitemap = args.includes("--sitemap");
const changesOnly = args.includes("--changes");
const explicitUrls = args.filter(
  (arg) => arg !== "--changes" && arg !== "--sitemap",
);
if (changesOnly && shouldReadSitemap)
  throw new Error("Use either --changes or --sitemap");
const envUrls = (process.env.INDEXNOW_URLS || "")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

const extractUrlsFromSitemap = (xml) =>
  Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/gu), (match) => match[1]);

const readSitemapUrls = async () => {
  if (changesOnly) {
    const { changedUrls } = await import("./indexnow-changes.mjs");
    return changedUrls(process.env.INDEXNOW_PREVIOUS_DIR, sitemapPath, host);
  }
  if (shouldReadSitemap)
    return extractUrlsFromSitemap(await readFile(sitemapPath, "utf8"));
  return [];
};

const normalizeUrls = (urls) => {
  const unique = new Set();
  for (const value of urls) {
    if (!/^(?:\/|https?:\/\/)/i.test(value.trim())) continue;
    const url = new URL(value.trim(), `https://${host}/`);
    if (url.origin !== `https://${host}` || url.username || url.password)
      continue;
    url.hash = "";
    unique.add(url.href);
  }
  return [...unique];
};

const submit = async (urlList) => {
  const response = await fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    redirect: "error",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      host,
      key,
      keyLocation,
      urlList,
    }),
  });

  if (![200, 202].includes(response.status)) {
    throw new Error(
      `IndexNow submission failed: ${response.status} ${response.statusText}`,
    );
  }

  const status =
    response.status === 202 ? "key verification pending" : "accepted";
  console.log(
    `IndexNow: ${urlList.length} URL(s), HTTP ${response.status} (${status}).`,
  );
};

const urls = normalizeUrls([
  ...explicitUrls,
  ...envUrls,
  ...(await readSitemapUrls()),
]);
if (changesOnly && !urls.length) {
  console.log("IndexNow: no changed URLs, skipped.");
} else if (!key) {
  console.log("INDEXNOW_KEY is not set; skip IndexNow submission.");
} else if (!urls.length) {
  throw new Error("No valid URLs to submit. Provide site paths or a sitemap.");
} else {
  // 每次发布立即通知变更。大改版分组发送，失败后可通过 submit-bing 补交剩余路径。
  const batchSize = 20;
  for (let i = 0; i < urls.length; i += batchSize) {
    try {
      await submit(urls.slice(i, i + batchSize));
    } catch (error) {
      const remaining = urls
        .slice(i)
        .map((url) => url.slice(`https://${host}`.length));
      console.error("Retry with submit-bing, target:", remaining.join(","));
      throw error;
    }
  }
}
