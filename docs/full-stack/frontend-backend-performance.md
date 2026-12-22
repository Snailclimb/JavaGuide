---
title: 接口响应很快，为什么页面打开还是很慢？
description: 介绍如何用浏览器的 Network 和 Performance 面板排查页面加载慢的问题，对照请求瀑布图和后端日志分析接口耗时，并通过三组实测数据说明如何优化串行请求。
category: 全栈开发实战
tag:
  - 性能优化
  - 前后端交互
  - JavaScript
  - AI 编程
head:
  - - meta
    - name: keywords
      content: 接口快页面慢,前端性能优化,页面加载慢,Chrome DevTools,Network,Performance,请求瀑布图,TTFB,Promise.all,链路追踪
---

这篇文章主要讲**如何排查页面加载慢的问题**。咱们用浏览器的 Network（网络）面板和 Performance（性能）面板，对照后端日志，看看从点击“查询”到列表显示出来，哪些地方最费时间。

比如，订单列表接口只用了 100 毫秒就返回了，用户却等了 500 毫秒才看到订单。**多等的 400 毫秒花在哪儿了？**

假设页面同时查订单列表和统计数据，两处共用一个加载状态。统计接口要 500 毫秒才返回，这时候即使把列表接口优化到 10 毫秒，用户还是得等 500 毫秒。

## 页面加载时间和接口响应时间

以在浏览器中渲染的列表页为例，浏览器先获取 HTML，加载 JavaScript、CSS 等资源。执行到查询列表的代码时，才会调用后端接口。拿到响应之后，还要解析数据、更新页面，咱们才能看到列表。

![首次打开列表页，从加载页面资源到显示列表数据](https://oss.javaguide.cn/github/javaguide/full-stack/list-loading-stages.webp)

同样是“列表加载很慢”，我建议大家先区分两种情况。

- **第一次打开慢，再点查询很快。** 留意 HTML、JS、CSS 等资源的加载时间，看看在发起列表请求之前，页面还做了哪些事情。
- **每次点击查询都慢。** 从点击按钮开始，看看发了几次请求、每次用了多长时间、数据返回后又过了多久才显示出来。

如果关心的是用户查一次数据要等多久，最直接的办法就是测量**从点击“查询”到这次查询的结果显示出来的时间**。查询期间页面上可能还保留着上一次的数据，得等表格内容更新了才算。

单看前端性能优化里常提到的 LCP 和 INP，很难知道列表数据什么时候显示出来。

- **LCP（Largest Contentful Paint，最大内容绘制）**记录从开始访问页面到可见区域内符合条件的最大图片、文本块等元素渲染出来用了多久。这个元素可能是页面顶部的横幅，横幅显示出来时，列表还没数据。
- **INP（Interaction to Next Paint）**衡量页面对用户交互的响应速度。点一下查询按钮，下一帧就显示“加载中”，这次交互很快就有了反馈。至于异步请求什么时候结束、结果什么时候显示，光看 INP 就不清楚了。

## 如何通过 Network 面板排查请求慢的问题？

打开浏览器开发者工具，切换到 [Network（网络）面板](https://developer.chrome.com/docs/devtools/network/reference?hl=zh-cn)。下面的截图用的是基于 Chromium 的 Ego 浏览器，大家用 Chrome 跟着操作就可以了。

排查首次加载慢，选中 All 再刷新页面。只看 Fetch/XHR 会漏掉入口 HTML 和页面引用的 JS、CSS 文件。想模拟浏览器没有缓存的情况，可以勾选 Disable cache。检查重复访问时缓存有没有生效，记得取消勾选。

排查点击查询按钮之后的请求，清空面板里的记录，点击一次“查询”，再筛选 Fetch/XHR。我一般会先看这几列。

| 名称                  | 作用                                                                   |
| --------------------- | ---------------------------------------------------------------------- |
| Waterfall（瀑布图）   | 查看几个请求的先后顺序，哪些请求的耗时有重叠                           |
| Initiator（发起程序） | 查看是谁发起了这次请求。对于 JS 发起的请求，可以把鼠标移上去查看调用栈 |
| Size（大小）          | 查看传输了多少数据，资源有没有从缓存中读取                             |
| Time（时间）          | 查看这条请求从开始到接收完响应一共花了多久                             |

### 请求发得晚，还是请求本身耗时长？

在瀑布图里，先看请求从哪儿开始，再看这段横线有多长。**调用 `fetch` 之前花的时间，算不到这条请求的排队时间里。**

请求发得晚，可以顺着 Initiator 找到调用方，看看这段代码什么时候才开始执行。如果首屏要下载的 JS 文件很大，里面还包含了打开编辑器才会用到的代码，可以考虑把这部分代码拆出来按需加载。

同一个接口出现两次，先看请求方法。一次 `OPTIONS` 加一次 `GET`，前者可能是[跨域预检请求](./frontend-backend-interaction-interview-questions.md#浏览器为什么会先发送一个-options-请求)。如果是两次 `GET`，再对比请求参数和调用栈，看看是不是[事件处理函数和侦听器各调了一次](./vue-react-for-backend.md#只点了一次筛选-为什么后端收到了两次请求)。

### 如何看懂请求的 Timing？

找到耗时较长的请求，点进去，切换到 **Timing**，就能看到各个阶段分别耗时多久。

| 阶段                            | 说明                                                       |
| ------------------------------- | ---------------------------------------------------------- |
| Queueing / Stalled              | 请求排队或者被阻塞                                         |
| DNS Lookup / Initial connection | 域名解析、建立连接等。复用已有连接时，不需要每次都重新建连 |
| Request sent                    | 发送请求。比如上传大文件，就要留意这一项                   |
| Waiting (TTFB)                  | 等待响应的第一个字节                                       |
| Content Download                | 接收响应内容                                               |

我在本机请求了一次订单详情接口 `GET /api/orders/21`，一共用了 189.49 ms。等到第一个字节返回，花了 107.06 ms（绿色）。接收响应内容又花了 81.23 ms（蓝色）。

![订单详情请求的 Timing，等待首字节 107.06 ms，接收响应 81.23 ms](https://oss.javaguide.cn/github/javaguide/full-stack/network-order-timing.webp)

这个接口返回的 JSON 只有几十个字节。要弄清楚这 81.23 ms 花在了哪里，还得结合后端日志来看。

## 浏览器里的请求耗时和后端日志怎么对？

一种常见的做法是由网关生成请求 ID，传给后端，同时通过 `X-Request-Id` 这样的响应头返回给前端。在 Network 的 Headers 里复制这个 ID，就可以去记录了该 ID 的网关和应用日志里查了。

项目接入了链路追踪，日志中也记录了 Trace ID 的话，还可以用它查看调用下游接口、查询数据库分别花了多长时间。

### TTFB 是后端处理请求的时间吗？

TTFB 是 Time To First Byte 的缩写。**Network 面板里的 Waiting (TTFB) 包含网络往返和服务端准备响应的时间。** 请求经过网关，网关转发和等待下游响应也会花时间。

再看 Spring Boot 项目里打印的耗时，有的只统计了一条 SQL 或者一个 Service 方法的执行时间。即使统计了 Controller 方法的耗时，也得看一下它返回的是什么。方法返回一个普通的 Java 对象后，Spring MVC 还得通过 `HttpMessageConverter` 将对象序列化成 JSON 并写入响应体。这部分时间就没算进去。

### 响应体只有几十个字节，为什么 Content Download 还这么慢？

我在本机用 Node.js 模拟了网关和后端服务。前面 Timing 截图里的订单接口返回的就是下面这段 JSON。

```json
{ "id": "21", "amount": 3000, "supplierId": "8" }
```

为了看清楚服务端写入响应的时间会影响哪一项，我让服务端**分两次发送这段 JSON，中间停了 80 ms**。

下面记录的是同一接口的另一次请求，具体耗时跟截图里略有差别。浏览器的时间取自 Resource Timing，减去了点击事件的时间戳。网关和后端服务分别从各自收到请求时开始计时。

| 在哪儿计时 | 记录的时间点                            |     耗时 |
| ---------- | --------------------------------------- | -------: |
| 浏览器     | 开始发送请求（`requestStart`）          |   2.1 ms |
| 浏览器     | 收到响应的第一个字节（`responseStart`） | 104.7 ms |
| 浏览器     | 接收完响应（`responseEnd`）             | 186.2 ms |
| 后端服务   | 准备好数据，即将写出第一段响应          | 101.2 ms |
| 后端服务   | 把最后一段响应交给操作系统              | 182.5 ms |
| 网关       | 把最后一段响应交给操作系统              | 183.6 ms |

浏览器从开始发送请求到收到首字节，用了 104.7 - 2.1 = 102.6 ms。接收剩下的内容，又用了 186.2 - 104.7 = 81.5 ms。

再看后端服务。从准备好数据到把最后一段响应交给操作系统，中间隔了 182.5 - 101.2 = 81.3 ms。服务端停顿的这 80 ms，正好落在浏览器接收响应内容的这段时间里。

![服务端两次写入间隔 80 ms，浏览器接收响应内容用了 81.5 ms](./images/frontend-backend-performance/response-phases.svg)

浏览器拿到响应头之后，`await fetch()` 就可以返回 `Response` 了。要通过 `await response.json()` 读到完整数据，还得等剩下的内容发过来。

所以，**Content Download 耗时长，除了看响应大小和网络带宽，还得看服务端什么时候写完响应。** 这次服务端统计到 Node.js 的 `finish` 事件触发为止。此时最后一段响应已经交给了操作系统，浏览器不一定已经收完。

另外，网关耗时 183.6 ms，已经包含了等待后端服务返回数据的时间，别把后端的 182.5 ms 再加一次。

## 接口已经返回，为什么页面还在显示“加载中”？

用 [Performance（性能）面板](https://developer.chrome.com/docs/devtools/performance/reference?hl=zh-cn) 录制一次，就能看到请求结束到结果显示之间，浏览器在做什么。

1. 勾选 Screenshots，开始录制。排查首次加载可以直接用 Record and reload，排查查询操作就在开始录制后点一次“查询”。
2. 等查询结果显示出来，停止录制。展开 Frames（帧）轨道，找到能看清查询结果的第一张截图。
3. 在 Network 轨道找到对应的请求，放大从响应接收完毕到结果出现的这段时间，查看 Main（主线程）上的调用栈。

### 主线程在执行哪些代码？

为了方便观察前端处理数据的耗时，我在本地让接口一次返回 60 万个分数，前端从大到小排序，取前 5 个展示。

![scores 请求已经结束，前端排完序才显示前五名](https://oss.javaguide.cn/github/javaguide/full-stack/performance-score-frames.webp)

从 `scores` 请求的右端往下看，页面上显示的还是“加载中”。等到“前端排序”结束，才看到了成绩。

注意图中的 **266.7 ms 标在 Frames 轨道上，表示这一帧持续了多久**。想单独测量排序花了多长时间，可以在调用 `sortScores` 的前后各加一行代码。

```js
performance.mark("排序开始");
const top = sortScores(scores);
performance.measure("前端排序", "排序开始");
```

放大同一次录制中的这段时间，在 Main 轨道上可以看到 `queryScores` 调用了 `sortScores`。点一下 Timings 里的“前端排序”，再看下方的 Summary（摘要）。

![选中“前端排序”，查看这段代码的 Duration](https://oss.javaguide.cn/github/javaguide/full-stack/performance-sort-duration.webp)

这次排序用了 **133.94 ms（Duration）**。Timestamp（322.1 ms）表示从开始录制到开始排序过了多久。

只展示前 5 名的话，可以让后端排好序，只返回前 5 条数据。这样既省去了前端排序的时间，也不用在网络上传输 60 万条数据了。

如果时间主要花在 Layout（布局）上，看看页面一次创建了多少个 DOM 节点。确实需要连续滚动浏览的长列表，可以考虑使用虚拟列表，只渲染可视区域及其附近的列表项。

### 主线程没什么事做，还要查哪里？

我建议看一下设置 `loading = false` 的地方。页面上有多个请求，共用一个加载状态，就可能出现列表数据早就查完了，页面却还在等统计结果的情况。

![列表和统计分别管理加载状态，列表可以提前 400 ms 显示](./images/frontend-backend-performance/list-loading-state.svg)

图中两个请求同时发出，查列表用了 100 ms，查统计数据用了 500 ms。统计结果不影响列表展示的话，分别管理两处的加载状态，用户就能提前 400 ms 看到列表。

## 多个接口如何并发请求？

### 几个请求能不能同时发，怎么判断？

对于查询接口，可以先从请求参数入手。下面是订单详情页用到的三个接口。

| 查询内容   | 需要的参数 | 参数从哪儿来       |
| ---------- | ---------- | ------------------ |
| 订单信息   | 订单 ID    | 点击详情时就有     |
| 审批记录   | 订单 ID    | 点击详情时就有     |
| 供应商信息 | 供应商 ID  | 查询订单的接口返回 |

下面只保留异步函数中调用接口的部分，三项数据都拿到之后才显示详情。`id` 是订单 ID，`get` 用[前后端交互篇的 `requestJSON`](./frontend-backend-interaction-interview-questions.md#fetch-请求返回-404、500-会进入-catch-吗) 即可，写成 `const get = requestJSON`。

```js
const order = await get(`/api/orders/${id}`);
const history = await get(`/api/orders/${id}/history`);
const supplier = await get(`/api/suppliers/${order.supplierId}`);
```

按这个写法，每个请求都要等上一个请求完成并解析出 JSON 才会发出。对照表格可以看出，订单和审批记录拿到订单 ID 就能同时查。**查询供应商只需要等订单接口返回供应商 ID，用不着等审批记录。**

![订单和审批记录并发查询，拿到供应商 ID 就能查供应商](./images/frontend-backend-performance/order-request-dependencies.svg)

### 用了 Promise.all，为什么还有不必要的等待？

下面这段代码已经让订单和审批记录两个请求并发执行了。

```js
const [order, history] = await Promise.all([
  get(`/api/orders/${id}`),
  get(`/api/orders/${id}/history`),
]);
const supplier = await get(`/api/suppliers/${order.supplierId}`);
```

不过，两个 Promise 都成功之后，才会执行后面查询供应商的代码。审批记录查得慢，供应商请求也得跟着等。

可以把查询订单和查询供应商放到同一个异步函数里，拿到供应商 ID 就直接查。

```js
async function getOrderAndSupplier(id) {
  const order = await get(`/api/orders/${id}`);
  const supplier = await get(`/api/suppliers/${order.supplierId}`);
  return { order, supplier };
}

const [{ order, supplier }, history] = await Promise.all([
  getOrderAndSupplier(id),
  get(`/api/orders/${id}/history`),
]);
```

这里还有个容易忽略的区别，**`Promise.all` 中一个 Promise 失败了，其他已经开始的异步操作不会自动取消。**

让审批记录接口先返回 500，订单接口晚一点再正常返回。对比一下两段代码。

- **等两项都成功再查供应商**。查询审批记录的 `get` 抛出异常，`await Promise.all(...)` 后面那行代码就执行不到了。
- **只等订单**。即使外层已经捕获了异常，`getOrderAndSupplier` 还在等订单。等它拿到 `supplierId`，照样会去查供应商。

![审批记录查询失败后，两种并发写法是否继续查询供应商](./images/frontend-backend-performance/supplier-after-failure.svg)

如果业务上要求审批记录查询成功后才允许查询供应商，这两个请求就有先后顺序。检查 AI 改的并发代码时，除了比较耗时，我建议大家再试一次前一个请求失败的情况。

### 串行请求改成并发请求，能快多少？

我用基于 Chromium 的 Ego 浏览器在本机交替测试了上面三种写法，每种点击 5 次。页面和接口同源，接口禁用缓存。订单、审批记录、供应商接口分别模拟了 100 ms、750 ms 和 550 ms 的延迟，订单响应分两次发送，中间间隔 80 ms。

从点击事件的 `timeStamp` 开始计时，三项数据都拿到后，把相同的详情文字写进一个新建的段落。给段落加上 `elementtiming` 属性，通过 [Element Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceElementTiming) 读取这段文字的 `renderTime`，近似表示用户看到结果的时间。

在浏览器控制台执行 `PerformanceObserver.supportedEntryTypes.includes("element")` 可以检查浏览器是否支持这类性能条目。不支持的话，也可以用前面介绍的 Performance 面板，看哪张截图里第一次出现了新的查询结果。

每种写法按点击到文字渲染的耗时排序，取中位数对应的那次记录。表里的“返回”指浏览器接收完响应，所有时间都从点击开始算，单位为毫秒。

| 时间点       |   串行 | 等两项返回 | 只等订单 |
| ------------ | -----: | ---------: | -------: |
| 订单返回     |  186.2 |      186.3 |    187.3 |
| 审批记录返回 |  942.9 |      756.9 |    755.0 |
| 开始查供应商 |  945.0 |      760.4 |    188.5 |
| 详情文字显示 | 1554.5 |     1355.6 |    808.2 |

![三种写法的请求瀑布图，黑色菱形标出详情文字显示时间](./images/frontend-backend-performance/request-waterfall.svg)

大家可以对比一下后两组绿色的横线。第二种写法等到第 760.4 毫秒才查供应商。第三种写法在第 188.5 毫秒就发出了请求，查询供应商和查询审批记录的大部分时间重叠了。对比这两次记录，用户看到详情的时间提前了 **547.4 ms**（1355.6 - 808.2）。

再看最后一组，供应商在第 741.5 毫秒就查完了，审批记录一直查到第 755 毫秒。这时候再去优化供应商接口，即使它立即返回，页面依然得等审批记录。

最后一条响应收完，脚本在第 755.9 毫秒更新了 DOM，浏览器记录的详情文字渲染时间是第 808.2 毫秒。**接口返回、DOM 更新、用户看到结果，这三个时间点还有差别。**

如果详情页只需要展示供应商名称，也可以由后端查完订单，接着查出供应商名称，一起返回。这样省掉了浏览器再发一次请求的网络往返，后端查询供应商花的时间依然要算进去。

上面的接口延迟都是人为设置的，换个项目，能省下的时间也会不一样。大家在自己的项目里改完代码，可以用相同的查询条件和缓存设置再录一次，看看用户要查的那部分数据有没有提前显示出来。

<!-- @include: @article-footer.snippet.md -->
