import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { changedUrls } from "./indexnow-changes.mjs";

const host = "javaguide.cn";
const site = `https://${host}`;
const page = (body, title = "JavaGuide", build = "a") => `
  <title>${title}</title><script src="/assets/${build}.js"></script>
  <nav>${build}</nav><main><div id="markdown-content">
    <p data-v-${build}>${body}</p><div data-docsearch-ignore>${build}</div>
  </div><footer>${build}</footer></main>`;

async function release(t, pages, extra = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "indexnow-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const urls = Object.keys(pages).map(
    (route) => `<url><loc>${site}${route}</loc></url>`,
  );
  await writeFile(
    path.join(dir, "sitemap.xml"),
    `<urlset>${urls.join("")}</urlset>`,
  );
  for (const [route, html] of Object.entries({ ...pages, ...extra })) {
    const file = path.join(dir, route, route.endsWith("/") ? "index.html" : "");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  return dir;
}

const compare = (a, b) => changedUrls(a, path.join(b, "sitemap.xml"), host);

test("忽略全站导航、资源和推广变化，同一份产物重复发布不通知", async (t) => {
  const before = await release(t, { "/": page("首页") });
  const after = await release(t, { "/": page("首页", "JavaGuide", "b") });
  assert.deepEqual(await compare(before, after), []);
  assert.deepEqual(await compare(after, after), []);
});

test("只通知正文或标题变化、新增、删除和改名的两端，回滚同样有效", async (t) => {
  const before = await release(t, {
    "/": page("首页"),
    "/go/": page("旧文"),
    "/java.html": page("Java"),
    "/gone.html": page("已删除"),
    "/old.html": page("改名"),
  });
  const after = await release(t, {
    "/": page("首页"),
    "/go/": page("新文"),
    "/java.html": page("Java", "新标题"),
    "/new.html": page("改名"),
    "/ai/": page("新增"),
  });
  const expected = [
    "/ai/",
    "/go/",
    "/gone.html",
    "/java.html",
    "/new.html",
    "/old.html",
  ].map((route) => site + route);
  assert.deepEqual(await compare(before, after), expected);
  assert.deepEqual(await compare(after, before), expected);
});

test("聚合页不在站点地图中，只通知失效的旧址和新跳转", async (t) => {
  const articles = { "/": page("首页") };
  const before = await release(t, articles, { "/tag/gone/": page("旧标签") });
  const after = await release(t, articles, {
    "/category/知识星球/":
      '<meta http-equiv="refresh" content="0; url=/category/cguide/index.html">',
    "/category/cguide/": page("CGuide"),
  });
  assert.deepEqual(await compare(before, after), [
    encodeURI(site + "/category/知识星球/"),
    site + "/tag/gone/",
  ]);
});

test("没有基线、地图为空或页面文件缺失时拒绝推送", async (t) => {
  const before = await release(t, { "/": page("首页") });
  const after = await release(t, {});
  await assert.rejects(compare("", before), /INDEXNOW_PREVIOUS_DIR/);
  await assert.rejects(compare(before, after), /Empty or incomplete/);
  await writeFile(
    path.join(after, "sitemap.xml"),
    `<urlset><url><loc>${site}/</loc></url></urlset>`,
  );
  await assert.rejects(compare(before, after), /Missing HTML/);
});
