import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { load } from "cheerio";

// 不比较整页 HTML。导航、侧栏、打包资源文件名和上次更新时间会随发布一起变化。
function pageDigest(html) {
  const $ = load(html);
  $("[data-docsearch-ignore], script, style").remove();
  const content = $("#markdown-content");
  const body = content.length ? content : $("main");
  if (!body.length) throw new Error("Missing page content");

  const fields = [
    $("title").text(),
    $('meta[name="description"]').attr("content"),
    $(".vp-hero-info-wrapper").html(),
    body.html(),
  ];
  return createHash("sha256")
    .update(JSON.stringify(fields).replace(/ data-v-[a-f0-9]+\b/g, ""))
    .digest("hex");
}

async function readRelease(sitemap, host) {
  const dir = path.dirname(sitemap);
  const xml = await readFile(sitemap, "utf8");
  const $ = load(xml, { xml: true });
  const origin = `https://${host}`;
  const pending = new Set();
  for (const node of $("urlset > url > loc")) {
    const url = new URL($(node).text().trim());
    if (url.origin === origin) pending.add(url.href);
  }
  if (!pending.size || !xml.includes("</urlset>")) {
    throw new Error(`Empty or incomplete sitemap: ${sitemap}`);
  }

  const pages = new Map();
  for (const file of await readdir(dir, { recursive: true })) {
    if (!file.endsWith(".html")) continue;
    const route = file
      .replaceAll(path.sep, "/")
      .replace(/(^|\/)index\.html$/, "$1");
    if (route.startsWith("assets/")) continue;
    const url = new URL(`/${route}`, origin).href;
    const html = await readFile(path.join(dir, file), "utf8");
    if (pending.delete(url)) {
      pages.set(url, pageDigest(html));
    } else {
      // VuePress 的旧址跳转页不在 sitemap 中，也要通知新增或更改的跳转。
      const redirect = html.match(
        /<meta http-equiv="refresh" content="([^"]+)"/i,
      );
      if (redirect) pages.set(url, redirect[1]);
      // 分类和标签默认不进 sitemap，但删除后仍需通知原地址。
      else if (/^(category|tag)\//.test(route)) pages.set(url, null);
    }
  }
  if (pending.size) throw new Error(`Missing HTML for ${[...pending][0]}`);
  return pages;
}

export async function changedUrls(previousDir, sitemap, host) {
  if (!previousDir) throw new Error("Missing INDEXNOW_PREVIOUS_DIR");
  const before = await readRelease(path.join(previousDir, "sitemap.xml"), host);
  const after = await readRelease(sitemap, host);
  const urls = new Set([...before.keys(), ...after.keys()]);
  return [...urls]
    .filter((url) => {
      if (!before.has(url) && after.get(url) === null) return false;
      return before.get(url) !== after.get(url);
    })
    .sort();
}
