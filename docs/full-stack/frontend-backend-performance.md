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

用 Postman 调用接口，数据很快就返回了。换成在浏览器里打开页面，却要等好一会儿才能看到数据。这个问题该怎么排查呢？

我建议大家先看一下，**打开页面多久之后，浏览器才发出这个请求？**

假如页面已经白屏了好一会儿，请求还没发出去，这时候即使给查询接口加了缓存，白屏的这段时间也省不下来。

## 页面加载时间和接口响应时间

### 打开一个页面，时间都花在哪儿了？

以常见的前后端分离项目为例，直接在浏览器中输入网址打开一个列表页，浏览器需要先获取 HTML，加载页面用到的 JavaScript、CSS 等资源。等执行到查询列表的代码，才会调用后端接口。拿到响应之后，还要解析数据、更新页面，咱们才能看到列表。

![首次打开列表页，浏览器先加载页面资源，再请求列表数据。接口返回后还得把结果显示出来，用户的等待才结束](https://oss.javaguide.cn/github/javaguide/full-stack/list-loading-stages.webp)

假如列表页已经打开了，点击“查询”按钮刷新一下数据，通常就不需要重新下载整个页面了。

所以，同样是“列表加载很慢”，这两种情况排查起来就有区别。

- **第一次打开慢，再点查询很快。** 留意 HTML、JS、CSS 等资源的加载时间，看看在发起列表请求之前，页面还做了哪些事情。
- **每次点击查询都慢。** 从点击按钮开始，看看发了几次请求、每次用了多长时间、数据返回后又过了多久才显示出来。

### 看 LCP 和 INP 能知道用户等了多久吗？

大家可能听说过 [LCP（Largest Contentful Paint，最大内容绘制）](https://web.dev/articles/lcp?hl=zh-cn)。浏览器会在可见区域内符合条件的图片、文本块等元素中，找出显示面积最大的那个。LCP 记录的就是从开始访问页面到这个元素渲染出来用了多长时间。

如果打开的是一篇技术文章，最大的文本块可能就是正文。如果打开的是一个管理后台，最大的元素可能是一张横幅，横幅显示出来的时候，下面的列表还没数据。

**那点击查询按钮之后，看 INP 可以吗？**

[INP（Interaction to Next Paint）](https://web.dev/articles/inp?hl=zh-cn) 用来衡量页面对用户交互的响应速度。比如点击按钮，下一帧就显示了“加载中”，这次交互很快就有了反馈。至于异步请求什么时候结束，查询结果什么时候显示出来，光看 INP 就不清楚了。

如果关心的是查询要等多久，可以直接测量从点击“查询”到**这次查询的结果**显示出来的时间。假如查询期间保留着上一次的数据，还得注意看清楚，表格里的内容更新了没有。

## 浏览器开发者工具

### 如何通过 Network 面板排查请求慢的问题？

打开浏览器开发者工具，切换到 [Network（网络）面板](https://developer.chrome.com/docs/devtools/network/reference?hl=zh-cn)。下面的截图用的是基于 Chromium 的 Ego 浏览器，大家用 Chrome 跟着操作就可以了。

排查页面首次加载慢的问题，选中 All，刷新页面。如果只看 Fetch/XHR，入口 HTML 和页面引用的 JS、CSS 文件就被过滤掉了。想模拟浏览器没有缓存的情况，可以勾选 Disable cache。排查重复访问时缓存有没有生效，记得取消勾选。

排查点击查询按钮后接口调用的情况，清空面板里的记录，点击一次“查询”，再筛选 Fetch/XHR。我一般会先看一下这几列。

| 名称                  | 作用                                                                   |
| --------------------- | ---------------------------------------------------------------------- |
| Waterfall（瀑布图）   | 查看几个请求的先后顺序，哪些请求的耗时有重叠                           |
| Initiator（发起程序） | 查看是谁发起了这次请求。对于 JS 发起的请求，可以把鼠标移上去查看调用栈 |
| Size（大小）          | 查看传输了多少数据，资源有没有从缓存中读取                             |
| Time（时间）          | 查看这条请求从开始到接收完响应一共花了多久                             |

找到耗时较长的请求，点进去，切换到 **Timing**，还可以继续看时间花在了哪个阶段。

| 阶段                            | 说明                                                       |
| ------------------------------- | ---------------------------------------------------------- |
| Queueing / Stalled              | 请求排队或者被阻塞                                         |
| DNS Lookup / Initial connection | 域名解析、建立连接等。复用已有连接时，不需要每次都重新建连 |
| Request sent                    | 发送请求。比如上传大文件，就要留意这一项                   |
| Waiting (TTFB)                  | 等待响应的第一个字节                                       |
| Content Download                | 接收响应内容                                               |

我在本机请求了一次订单详情接口 `GET /api/orders/21`，一共用了 189.49 ms。大家留意一下 Timing 最后两行的耗时。

![订单详情请求的 Timing 显示，等待首字节用了 107.06 ms，接收响应内容又用了 81.23 ms](https://oss.javaguide.cn/github/javaguide/full-stack/network-order-timing.webp)

等到第一个字节返回，花了 107.06 ms（绿色）。接收响应内容又花了 81.23 ms（蓝色）。这个接口返回的 JSON 只有几十个字节，怎么会下载这么久呢？后面咱们结合后端日志再来看这个问题。

**瀑布图中某个请求开始得很晚，说明浏览器把它放在队列里等了很久吗？**

不一定。比如详情页的代码用到了一个单独打包的 JS 文件，文件下载并执行之后才调用 `fetch`，这段时间自然不会算在接口请求的 Queueing 里。顺着 Initiator 找到调用方，看看它在等什么。

怎么优化呢？比如首屏需要加载的 JS 文件特别大，里面还包含了只有打开编辑器才用得上的代码，就可以考虑把编辑器相关的代码[拆出来按需加载](https://cn.vuejs.org/guide/best-practices/performance#code-splitting)。

**同一个接口出现了两次，是不是重复调用了？**

先看请求方法。一次 `OPTIONS` 加一次 `GET`，前者可能是[跨域预检请求](./frontend-backend-interaction-interview-questions.md#浏览器为什么会先发送一个-options-请求)。如果是两次 `GET`，再去对比请求参数和调用栈，看看是不是[事件处理函数和侦听器各调了一次](./vue-react-for-backend.md#只点了一次筛选-为什么后端收到了两次请求)。

### 如何通过 Performance 面板排查页面渲染慢的问题？

接口数据已经返回了，页面却还在显示“加载中”，可以用 [Performance（性能）面板](https://developer.chrome.com/docs/devtools/performance/reference?hl=zh-cn) 查看浏览器这段时间到底在做什么。

1. 勾选 Screenshots，开始录制。排查首次加载可以直接用 Record and reload，排查查询操作就在开始录制后点一次“查询”。
2. 等查询结果显示出来，停止录制。展开 Frames（帧）轨道，找到能看清查询结果的第一张截图。
3. 在 Network 轨道找到对应的请求，放大从响应接收完毕到结果出现的这段时间，查看 Main（主线程）上的调用栈。

举个例子，页面上只需要显示成绩前五名。我在本地写了个接口，一次把 60 万个分数全返回给前端。前端从大到小排个序，取前 5 个。

![Performance 录制中，scores 请求结束后页面还在显示加载中，前端排完序才显示前五名](https://oss.javaguide.cn/github/javaguide/full-stack/performance-score-frames.webp)

从 `scores` 这条请求的右端往下看，页面上显示的还是“加载中”。再往右看，等到“前端排序”结束，才看到了成绩。

**那上面的 266.7 ms 就是排序花的时间吗？**

266.7 ms 标在 Frames 轨道上，表示这一帧持续了多久。想单独看排序花了多长时间，可以给排序的代码加上计时。

图中 Timings 里的“前端排序”就是我自己加的。在调用 `sortScores` 的前后各加一行代码就可以了。

```js
performance.mark("排序开始");
const top = sortScores(scores);
performance.measure("前端排序", "排序开始");
```

放大同一次录制中的这段时间，在 Main 轨道上能看到 `queryScores` 调用了 `sortScores`。点一下 Timings 里的“前端排序”，再看下方的 Summary（摘要）。

![主线程上的 queryScores 调用了 sortScores，选中前端排序后，摘要显示这段代码耗时 133.94 ms](https://oss.javaguide.cn/github/javaguide/full-stack/performance-sort-duration.webp)

看 Duration，这次排序用了 **133.94 ms**。上面的 Timestamp（322.1 ms）表示从开始录制到开始排序过了多久。

既然只展示前 5 名，咱们可以让后端排好序，只返回前 5 条数据。这样既省去了前端排序的时间，也不用在网络上传输 60 万条数据了。

假如大量时间花在了 Layout（布局）上，可以看看页面一次创建了多少个 DOM 节点。对于确实需要连续滚动浏览的长列表，可以考虑使用[虚拟列表](https://cn.vuejs.org/guide/best-practices/performance#virtualize-large-lists)，只渲染可视区域及其附近的列表项。

**假如这段时间主线程挺闲的呢？** 看看设置 `loading = false` 的地方。

比如，页面同时发起两个请求，列表 100 ms 就查完了，统计接口要 500 ms 才返回。咱们对比一下，两个请求共用一个 `loading` 和各用各的 `loading`，用户分别要等多久才能看到列表。

![列表和统计同时开始查，分别用时 100 ms 和 500 ms。单独控制列表的加载状态，就不用多等统计接口的 400 ms](./images/frontend-backend-performance/list-loading-state.svg)

列表明明查完了，用户却要多等 400 ms。如果统计结果不影响列表展示，咱们可以分别管理两处的加载状态。列表查完就先显示出来，统计那一块儿继续显示“加载中”。

## 浏览器里的请求耗时和后端日志怎么对？

### TTFB 是后端处理请求的时间吗？

TTFB 是 Time To First Byte 的缩写。Network 面板里的 Waiting (TTFB) 包含网络往返和服务端准备响应的时间。请求经过网关，网关转发和等待下游响应也会花时间。

平时咱们在 Spring Boot 项目里打印的耗时，有的是一条 SQL 的执行时间，有的是一个 Service 方法的执行时间。拿 Spring MVC 来说，`@RestController` 中的方法返回一个普通的 Java 对象之后，Spring 还要通过 [`HttpMessageConverter`](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/responsebody.html) 把它写入响应体。假如只统计了这个方法的执行时间，后续将对象序列化成 JSON 的时间就没算进去。

怎么知道后端的哪条日志对应浏览器里的这次请求呢？

一种常见的做法是由网关生成请求 ID，传给后端服务，同时通过 `X-Request-Id` 这样的响应头返回给前端。打开 Network，点开请求，在 Headers 中复制这个 ID，就可以到记录了该 ID 的网关和应用日志里查询了。

如果项目接入了[链路追踪](https://opentelemetry.io/docs/concepts/context-propagation/)，日志中也记录了 Trace ID，还可以用它查看这次请求中，调用下游接口、查询数据库分别花了多长时间。

### 响应体只有几十个字节，为什么 Content Download 还这么慢？

我在本机用 Node.js 模拟了一个网关和一个后端服务，接口返回的 JSON 就这么点内容。

```json
{ "id": "21", "amount": 3000, "supplierId": "8" }
```

前面 Timing 截图里请求的就是这个接口。下面这组数据取自另一次请求，所以具体耗时和截图里的略有差别。

表格里记录的是这次请求在浏览器、网关和后端服务里的时间。浏览器的数据取自 [Resource Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming)，减去了点击事件的时间戳。后端服务和网关分别以各自收到请求为起点。

| 在哪儿计时 | 记录的时间点                            |     耗时 |
| ---------- | --------------------------------------- | -------: |
| 浏览器     | 开始发送请求（`requestStart`）          |   2.1 ms |
| 浏览器     | 收到响应的第一个字节（`responseStart`） | 104.7 ms |
| 浏览器     | 接收完响应（`responseEnd`）             | 186.2 ms |
| 后端服务   | 准备好数据，即将写出第一段响应          | 101.2 ms |
| 后端服务   | 把最后一段响应交给操作系统              | 182.5 ms |
| 网关       | 把最后一段响应交给操作系统              | 183.6 ms |

先看浏览器的记录。从开始发送请求到收到首字节，用了 104.7 - 2.1 = 102.6 ms。接收剩下的内容，又用了 186.2 - 104.7 = 81.5 ms。

再看后端服务那两行。从准备好数据到把最后一段响应交给操作系统，中间隔了 182.5 - 101.2 = 81.3 ms。和浏览器接收响应内容花的时间差不多，这是巧合吗？

![服务端分两次发送 JSON，中间停了 80 ms。浏览器等了 102.6 ms 收到首字节，又过了 81.5 ms 才收完响应](./images/frontend-backend-performance/response-phases.svg)

**我故意让服务端把这段 JSON 分两次发送，中间停了 80 ms。** 这 80 ms，正好落在浏览器接收响应内容的这段时间里。

浏览器拿到响应头之后，[`await fetch()`](https://developer.mozilla.org/zh-CN/docs/Web/API/Fetch_API/Using_Fetch) 就可以返回 `Response` 了。但要通过 `await response.json()` 读到完整数据，还得等剩下的内容发过来。

所以，Content Download 耗时长，除了看响应大小和网络带宽，还得看看服务端什么时候写完了响应。这次服务端统计到 Node.js 的 [`finish` 事件](https://nodejs.org/api/http.html#event-finish_1)触发为止。此时最后一段响应已经交给了操作系统，浏览器不一定已经收完了。

再看表格，后端服务耗时 182.5 ms，网关耗时 183.6 ms。这两个数字能相加吗？当然不能，网关等后端把数据返回的时间已经算在 183.6 ms 里面了。

## 多个接口如何并发请求？

### 几个请求能不能同时发，怎么判断？

先看看几个请求之间有没有依赖关系。就拿常见的查询接口来说，咱们可以从请求参数入手。假设展示订单详情需要调用三个接口。

| 查询内容   | 需要的参数 | 参数从哪儿来       |
| ---------- | ---------- | ------------------ |
| 订单信息   | 订单 ID    | 点击详情时就有     |
| 审批记录   | 订单 ID    | 点击详情时就有     |
| 供应商信息 | 供应商 ID  | 查询订单的接口返回 |

假设三个接口都要查完才能展示详情，成功时都直接返回所需的 JSON 数据。下面的 `get` 可以直接用[前后端交互篇的 `requestJSON`](./frontend-backend-interaction-interview-questions.md#fetch-请求返回-404、500-会进入-catch-吗)，写成 `const get = requestJSON` 即可。`id` 表示订单 ID。为了方便对比，只保留异步函数中调用接口的部分。

```js
const order = await get(`/api/orders/${id}`);
const history = await get(`/api/orders/${id}/history`);
const supplier = await get(`/api/suppliers/${order.supplierId}`);
```

每次都要等上一个请求结束，再发起下一个请求，这就是串行请求。

这里的“等上一个请求结束”要等到什么时候？前面订单接口的例子里，第 104.7 毫秒就收到了首字节，第 186.2 毫秒才收完响应。`get` 还要把 JSON 解析出来，才能拿到 `order.supplierId`。

对照上面的表格，拿到订单 ID 的时候，订单和审批记录就都可以查了。**查询供应商要等订单接口返回供应商 ID，用得着等审批记录吗？**

![订单和审批记录可以并行查询，拿到订单中的供应商 ID 后就能查供应商，两路完成后展示详情](./images/frontend-backend-performance/order-request-dependencies.svg)

顺着左边这条线走，订单一查完就能查供应商了。两条线汇合的地方是“展示详情”，到这一步才需要等审批记录也查完。

如果查询审批记录还需要传入订单接口返回的审批轮次呢？那就得先查订单，拿到审批轮次和供应商 ID，再同时查审批记录和供应商。

### 用了 Promise.all，为什么还有不必要的等待？

回到上图的例子。假设让 AI 帮忙把串行请求改成并发请求，它给出了下面的代码。大家看看，假如查审批记录最慢，什么时候才会去查供应商？

```js
const [order, history] = await Promise.all([
  get(`/api/orders/${id}`),
  get(`/api/orders/${id}/history`),
]);
const supplier = await get(`/api/suppliers/${order.supplierId}`);
```

得等审批记录也查完。调用两个 `get` 方法的时候就发起了两个请求，但只有两个 Promise 都成功了，[`await Promise.all(...)`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise/all) 后面的查询才会执行。

可以把查询订单和查询供应商放到同一个异步函数中，这样拿到供应商 ID 就可以直接查询了。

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

**改完以后，假如审批记录接口先返回了 500，前端还会去查供应商吗？**

大家可以在本地查一下前面的 21 号订单。让审批记录接口先报错，订单接口晚一点再正常返回，看看 Network 里有没有 `/api/suppliers/8` 这条请求。

第一段 `Promise.all` 的写法里，审批记录查询失败，后面查询供应商的那一行就执行不到了。换成 `getOrderAndSupplier`，即使外层已经捕获了异常，这个函数还在等订单。等它拿到 `supplierId`，照样会去查供应商。

![审批记录先报错，等两项都成功的写法不会查询供应商。只等订单的写法拿到 supplierId 后仍会查询 8 号供应商](./images/frontend-backend-performance/supplier-after-failure.svg)

假如需求规定，审批记录查询成功后才允许查询供应商，哪怕这两个接口的参数互不依赖，也得等。这时候检查 AI 改的代码，除了比较耗时，还得试一次审批记录查询失败的情况。

### 串行请求改成并发请求，能快多少？

我用基于 Chromium 的 Ego 浏览器在本机交替测试了上面三种写法，每种点击 5 次。页面和接口同源，接口禁用缓存。订单、审批记录、供应商接口分别模拟了 100 ms、750 ms 和 550 ms 的延迟，订单响应分两次发送，中间间隔 80 ms。

从点击事件的 [timeStamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp) 开始计时，三项数据都拿到后，把相同的详情文字写进一个新建的段落。给段落加上 `elementtiming` 属性，通过 [Element Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceElementTiming) 读取这段文字的 `renderTime`，近似表示用户看到结果的时间。

想自己试一下的朋友，可以先在浏览器控制台执行 `PerformanceObserver.supportedEntryTypes.includes("element")`。如果浏览器不支持这类[性能条目](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/supportedEntryTypes_static)，也可以用前面介绍的 Performance 面板，看看哪张截图里第一次出现了新的查询结果。

每种写法按点击到文字渲染的耗时排序，取中位数对应的那次记录。表里的“返回”指浏览器接收完响应，所有时间都从点击开始算，单位为毫秒。

| 时间点       |   串行 | 等两项返回 | 只等订单 |
| ------------ | -----: | ---------: | -------: |
| 订单返回     |  186.2 |      186.3 |    187.3 |
| 审批记录返回 |  942.9 |      756.9 |    755.0 |
| 开始查供应商 |  945.0 |      760.4 |    188.5 |
| 详情文字显示 | 1554.5 |     1355.6 |    808.2 |

把这三组请求画在同一条时间轴上。大家对照后面两组，看看绿色的供应商请求从哪儿开始，表示详情文字显示时间的黑色菱形又移到了哪儿。

![按同一时间轴对比三组请求，订单返回就查供应商，能让供应商查询和审批记录查询重叠，详情在第 808.2 毫秒显示](./images/frontend-backend-performance/request-waterfall.svg)

第二种写法等到第 760.4 毫秒才查供应商。第三种写法在第 188.5 毫秒就发出了请求，绿色的横线和上面那条审批记录的横线有很长一段是重叠的。对比这两次记录，用户看到详情的时间提前了 **547.4 ms**（1355.6 - 808.2）。

再看最后一组，黑色菱形和最长的那条横线之间还有一小段距离。最后一条响应在第 755 毫秒收完，脚本在第 755.9 毫秒更新了 DOM，浏览器记录的详情文字渲染时间是第 808.2 毫秒。

**假如把供应商接口的耗时再缩短一半，详情页还能快多少？**

按第三种写法的这次记录，供应商在第 741.5 毫秒就查完了，审批记录一直查到第 755 毫秒。就算供应商接口立即返回，页面还是得等审批记录。

上面的接口延迟都是人为设置的，换个项目，能省下的时间也会不一样。大家在自己的项目里改完代码，可以用相同的查询条件和缓存设置再录一次，看看用户要查的那部分数据有没有提前显示出来。

**既然每次都要拿到订单信息才能查供应商，能不能让后端一起查了返回给前端？**

当然可以。比如详情页只需要展示供应商名称，后端查完订单，接着查出供应商名称，一起返回就行了。这样做省掉了浏览器拿到供应商 ID 之后再发一次请求的网络往返。至于后端查询供应商花的时间，依然要算进去。

<!-- @include: @article-footer.snippet.md -->
