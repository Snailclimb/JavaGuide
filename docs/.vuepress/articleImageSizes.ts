type ImageSize = [width: number, height: number];

// 按 docs/ 下的文章路径和原图文件名配置例外，优先于系列默认值。
// 高度按原图比例四舍五入，供加载前预留空间（CSS px）。
export const articleImageSizes: Record<string, Record<string, ImageSize>> = {
  "full-stack/javascript-typescript-for-backend.md": {
    "console-async-filter.webp": [360, 200],
    "default-values.svg": [420, 273],
    "shallow-copy.svg": [480, 288],
    "async-filter.svg": [480, 324],
    "foreach-await.svg": [480, 300],
  },
  "full-stack/vue-react-for-backend.md": {
    "react-update-queue.svg": [450, 270],
    "component-key.svg": [480, 324],
    "network-vue-initiator.webp": [480, 219],
    "duplicate-load.svg": [480, 300],
    "ignore-per-request.svg": [480, 300],
  },
  "full-stack/ai-generated-tests.md": {
    "score-boundary.svg": [480, 276],
    "discount-assertion.svg": [420, 242],
    "export-order-ids.svg": [450, 270],
    "mock-service-boundary.webp": [540, 360],
    "network-async-pending.webp": [360, 96],
  },
  "full-stack/frontend-backend-deployment.md": {
    "proxy-prefix.svg": [480, 312],
    "network-login-redirect.webp": [460, 505],
    "html-revalidation.svg": [480, 300],
    "rolling-assets.svg": [520, 390],
  },
  "interview-preparation/frontend-backend-interaction-interview-questions.md": {
    "network-name-payload.webp": [380, 263],
    "long-id-precision.svg": [450, 225],
    "cors-preflight.svg": [480, 312],
    "debounce-throttle.svg": [480, 312],
    "latest-search.svg": [520, 312],
    "retry-request-id.svg": [480, 300],
  },
  "full-stack/spring-dto-compatibility.md": {
    "remark-update.svg": [450, 270],
    "network-locked-response.webp": [360, 186],
    "json-alias.svg": [480, 300],
    "old-tab-new-api.webp": [540, 360],
    "request-field-rollback.svg": [450, 259],
  },
  "full-stack/frontend-backend-performance.md": {
    "network-order-timing.webp": [480, 418],
    "performance-score-frames.webp": [540, 468],
    "performance-sort-duration.webp": [480, 330],
    "list-loading-state.svg": [480, 264],
    "response-phases.svg": [480, 240],
    "request-waterfall.svg": [520, 468],
  },
  "roadmap/full-stack-roadmap.md": {
    "learning-paths.svg": [520, 351],
    "network-filter-users.webp": [420, 319],
    "network-users-page.webp": [360, 159],
  },
  "go/go-basic-questions.md": {
    "slice-retention.webp": [540, 360],
  },
  "go/go-concurrency-questions.md": {
    "resize-strategies.webp": [540, 360],
  },
  "go/go-runtime-questions.md": {
    "gmp-download.webp": [540, 360],
  },
  "python/python-basic-questions.md": {
    "decorator-cache-hit.webp": [480, 320],
    "sqlite-except-scope.svg": [660, 374],
    "shallow-copy.svg": [480, 216],
    "generator-consumption.svg": [480, 242],
    "dict-probe.svg": [600, 232],
    "class-messages.svg": [640, 268],
    "order-id-validation.webp": [540, 360],
    "plus-assign.svg": [624, 240],
    "mutable-cart-default.webp": [480, 320],
    "args-forward.svg": [620, 254],
    "method-binding.svg": [646, 263],
    "with-file.svg": [634, 254],
  },
  "python/python-concurrency-questions.md": {
    "event-loop.webp": [540, 360],
    "queue-put-get.webp": [480, 320],
    "await-scheduling.svg": [640, 264],
    "group-failure.svg": [680, 328],
    "thread-timeout.svg": [620, 268],
    "process-thread-coroutine.svg": [680, 312],
    "gil-network-wait.svg": [640, 226],
    "coupon-race.svg": [640, 248],
    "order-deadline.svg": [640, 236],
    "coroutine-timing.svg": [636, 244],
    "event-loop-ready.svg": [650, 254],
    "anyio-capacity.svg": [658, 277],
    "task-future.svg": [646, 265],
    "gather-order.svg": [640, 270],
    "semaphore-scope.svg": [634, 272],
    "wait-for-cleanup.svg": [612, 204],
    "cancel-propagation.svg": [640, 300],
    "thread-pool-single.svg": [638, 234],
  },
  "python/python-runtime-questions.md": {
    "import-client-twice.webp": [540, 360],
    "exception-retention.svg": [660, 350],
    "cycle-counts.svg": [664, 224],
    "method-cache.svg": [640, 232],
    "pymalloc-arena.svg": [544, 228],
    "app-execution.svg": [640, 276],
    "closure-cell.svg": [616, 254],
    "script-process.svg": [606, 228],
    "class-type.svg": [596, 193],
    "object-layout.svg": [656, 304],
    "gc-generations.svg": [640, 282],
    "history-retention.webp": [480, 320],
    "snapshot-trend.svg": [646, 288],
    "latency-savings.svg": [640, 258],
  },
  "python/python-backend-questions.md": {
    "fastapi-response-filter.webp": [480, 320],
    "orm-n-plus-one.webp": [540, 360],
    "worker-pools.svg": [540, 236],
    "download-timeout.svg": [520, 240],
    "fastapi-order-request.webp": [540, 360],
    "route-order.svg": [620, 300],
    "session-checkout.svg": [620, 242],
    "middleware-dependency.svg": [660, 260],
    "flush-rollback.svg": [656, 264],
    "pool-hold.svg": [656, 260],
    "uvicorn-replicas.webp": [480, 320],
    "graceful-stop.svg": [660, 258],
    "latency-percentiles.svg": [646, 279],
    "query-latency.svg": [648, 246],
    "read-timeout.svg": [640, 282],
  },
};

// 两篇全栈配套文章的图片分别保存在各自栏目对应的 OSS 目录下。
const fullStackCompanions = new Set([
  "roadmap/full-stack-roadmap.md",
  "interview-preparation/frontend-backend-interaction-interview-questions.md",
]);

export function getArticleImageSize(
  page: string,
  src: string,
): ImageSize | undefined {
  const path = src.split(/[?#]/, 1)[0];
  const filename = path.slice(path.lastIndexOf("/") + 1);
  const size = articleImageSizes[page]?.[filename];
  if (size) return size;

  if (!filename.endsWith(".webp") || filename.startsWith("screenshot-")) return;

  const isFullStack =
    /^full-stack\/[^/]+\.md$/.test(page) || fullStackCompanions.has(page);
  if (!isFullStack && !/^go\/[^/]+\.md$/.test(page)) return;

  // 全栈系列的开发者工具截图即使没有指定尺寸，也不套用手绘图的比例。
  if (isFullStack && /^(console|network|performance)-/.test(filename)) return;

  const section = page.split("/", 1)[0];
  if (
    path === `https://oss.javaguide.cn/github/javaguide/${section}/${filename}`
  ) {
    return [480, 320];
  }
}
