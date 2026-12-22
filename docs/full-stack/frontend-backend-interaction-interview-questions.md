---
title: 后端开发者必知的前后端交互常见面试题
description: 整理后端开发者需要了解的前后端交互面试题，涵盖 Fetch 和 Axios、请求参数的传递、长整型 ID 精度丢失、跨域、Cookie、请求乱序、接口幂等性，以及如何检查 AI 生成的前端代码和 Mock 数据。
permalink: /interview-preparation/frontend-backend-interaction-interview-questions.html
redirectFrom:
  - /full-stack/frontend-backend-interaction-interview-questions.html
category: 全栈开发实战
tag:
  - 后端面试
  - 全栈开发
  - 前后端交互
  - AI 编程
sitemap:
  changefreq: monthly
  priority: 0.9
head:
  - - meta
    - name: keywords
      content: 前后端交互面试题,前后端联调,后端面试,全栈面试,AI辅助开发,Fetch,Axios,Long精度丢失,CORS,跨域,Cookie,请求乱序,接口幂等性
---

这篇文章整理了 **20 道前后端交互常见面试题**，涉及请求参数和响应数据、跨域、登录状态、分页查询、重复提交等后端开发者在联调时经常碰到的问题。

比如，同一次审批，前端说接口返回了 200，后端说返回了 403。两个人可能都没看错。打开浏览器的 Network（网络）面板一看，HTTP 状态码是 200，响应体里的业务状态码 `code` 却是 403。

面试官可能会接着问，**如果 HTTP 状态码就是 403，用 `fetch` 发请求，一定会进入 `catch` 吗？**

## 请求与响应

### Fetch 和 Axios 有什么区别？

Fetch 是浏览器原生提供的 API，Axios 是一个 HTTP 客户端库。平时联调，尤其要注意两者对 HTTP 错误状态码的处理。下面假设接口返回 JSON 数据，`res` 是用 `await` 拿到的响应。

| 对比项               | Fetch                        | Axios            |
| -------------------- | ---------------------------- | ---------------- |
| 如何使用             | 浏览器原生支持               | 需要额外引入     |
| 获取 JSON 数据       | `await res.json()`           | `res.data`       |
| 收到 404、500 等响应 | 仍然可以拿到 `Response` 对象 | 默认进入 `catch` |
| 请求和响应拦截器     | 需要自己封装                 | 内置支持         |

接手已有项目，建议先看一下请求方法是怎么封装的。比如，Axios 实例上配置了 `validateStatus: status => status < 500`，404 也会进入成功分支。响应拦截器同样可能改变调用方拿到的结果。

### fetch 请求返回 404、500 会进入 catch 吗？

**`fetch` 不会因为 HTTP 状态码是 404 或者 500 就抛出异常。** 开头提到的 403 也是一样。

```js
try {
  await fetch(url, { method: "POST" });
  showSuccess("审批成功");
} catch (error) {
  showError("审批失败");
}
```

后端拒绝了审批，返回 403，`await fetch(...)` 依然能拿到一个 `Response` 对象，下一行就执行了 `showSuccess("审批成功")`。

遇到断网、请求被取消、浏览器的跨域检查失败等情况，`fetch` 返回的 Promise 可能会被拒绝。这时 `await fetch(...)` 就会抛出异常，进入 `catch`。

![对比 fetch 收到 HTTP 403 和断网时的执行结果](https://oss.javaguide.cn/github/javaguide/interview-preparation/fetch-http-vs-network.webp)

想让 403 也进入 `catch`，可以在公共请求方法中检查 `response.ok`。只有 HTTP 状态码在 200～299 之间，它的值才是 `true`。

```js
async function requestJSON(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw Object.assign(new Error("HTTP " + response.status), {
      status: response.status,
    });
  }
  if (response.status === 204) return;
  return response.json();
}
```

把 `fetch` 换成 `requestJSON`，调用方就可以根据 `error.status` 提示“没有审批权限”。这里约定成功时返回 JSON，没内容时返回 204。要是返回 200，响应体却是空的，调用 `response.json()` 也会报错。

**HTTP 状态码是 200 时，还得看接口是怎么约定业务状态码的。** 下面这段 JSON 能正常解析，审批却失败了。

```json
{ "code": 403, "message": "没有审批权限" }
```

项目里如果已经在 Axios 响应拦截器中统一判断了 `code`，直接复用对应的 Axios 实例就好。[引入的请求方法不同](./javascript-typescript-for-backend.md#只改了一行-import-为什么列表就空了)，原来写好的异常处理逻辑可能就用不上了。

### 前端明明传了参数，为什么后端接收不到？

除了参数名，还得看**参数放在哪儿**。点开 Network 里的请求，切换到 Payload，下面两次 POST 请求传的都是 `name`，值也都是 `Guide`。

![对比 URL 查询参数和 JSON 请求体中的 name](https://oss.javaguide.cn/github/javaguide/interview-preparation/network-name-payload.webp)

- 上面是 `POST /users?name=Guide`，`name` 在 URL 的查询参数（Query String Parameters）里。
- 下面的 `name` 在请求体（Request Payload）里。切换到 Headers，可以看到 `Content-Type` 是 `application/json`。

如果后端只从 URL 里取 `name`，第二个请求自然就取不到。联调时，我建议大家把浏览器里实际发出去的请求和后端接收参数的代码对照着看。

以 Spring MVC 为例，第一种写法用 `@RequestParam("name")` 就能拿到参数。第二种通常用 [`@RequestBody` 接收请求体](../system-design/framework/spring/spring-common-annotations.md#参数绑定)，`@RequestParam` 不会去 JSON 里找这个字段。

### Java 的 Long 传给前端为什么可能丢失精度？

Java 中 `long` 能表示的最大值为 `2⁶³ - 1`，JavaScript 中 `Number` 能表示的最大安全整数为 `2⁵³ - 1`，也就是 `9007199254740991`。超过这个范围，相邻的两个整数就有可能被当成同一个数。

大家可以在浏览器控制台试一下。

```js
const data = JSON.parse('{"id":9007199254740993}');
console.log(data.id); // 9007199254740992
```

![同一个长整型 ID 分别按数字和字符串解析后的结果](./images/frontend-backend-interaction-interview-questions/long-id-precision.svg)

**精度在 `JSON.parse` 这一步就已经丢失了。** 再调用 `String(data.id)`，拿到的也是 `"9007199254740992"`。

对于只用来标识记录的 ID，比如用[雪花算法](../distributed-system/distributed-id.md)生成的 ID，我建议后端直接返回字符串 `{"id":"9007199254740993"}`，前端也用字符串接收。

排查时可以在 Network 的 Response 里看一下原始响应，ID 两边有没有双引号。只把 TypeScript 里的 `id: number` 改成 `id: string`，改变不了后端返回的 JSON。

## 跨域与登录状态

### 什么是同源策略？什么情况下会跨域？

两个 URL 的**协议、主机和端口**都相同，就称这两个 URL 同源。只要有一项不同，就不同源，也就是咱们平时说的跨域。

假设当前页面的地址是 `https://a.test/x`。

| URL                     | 是否同源 | 原因               |
| ----------------------- | -------- | ------------------ |
| `https://a.test/y`      | 是       | 只有路径不同       |
| `https://b.test/x`      | 否       | 主机不同           |
| `http://a.test/x`       | 否       | 协议和默认端口不同 |
| `https://a.test:8080/x` | 否       | 端口不同           |

浏览器的**同源策略**限制了一个源的 JavaScript 读取另一个源的数据。前后端不同源时，服务端可以通过 CORS（跨源资源共享）告诉浏览器，允许哪些源读取响应。

页面在 `http://localhost:5173`，接口在 `http://localhost:8080`，可以在 Network 的 Headers 里对照一下请求头和响应头。

- 浏览器发送的请求头是 `Origin: http://localhost:5173`。
- 服务端允许这个页面读取响应，可以返回 `Access-Control-Allow-Origin: http://localhost:5173`。

这里填的是**前端页面的源**，填成后端的 `http://localhost:8080` 依然会报跨域错误。

### 浏览器为什么会先发送一个 OPTIONS 请求？

这是浏览器自动发送的**预检请求（Preflight Request）**，用来确认服务端是否允许当前页面使用指定的方法和请求头跨域访问这个资源。

简单请求可以直接发出去。下面两种改动都会触发跨域预检。

- 给 GET 请求加上 `Authorization` 请求头。
- POST 请求原来只提交普通的 `application/x-www-form-urlencoded` 表单数据，现在把 `Content-Type` 换成 `application/json`。

以跨域提交 JSON 数据为例，没有可用的预检缓存时，浏览器会先发出下面的请求。

```http
OPTIONS /api/users HTTP/1.1
Origin: http://localhost:5173
Access-Control-Request-Method: POST
Access-Control-Request-Headers: content-type
```

服务端允许这次请求，可以这样响应。

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: POST
Access-Control-Allow-Headers: Content-Type
Access-Control-Max-Age: 600
```

![OPTIONS 预检通过后，浏览器才会用 POST 提交 JSON 数据](./images/frontend-backend-interaction-interview-questions/cors-preflight.svg)

预检通过后，浏览器才会发送带有 JSON 数据的 POST 请求。`Access-Control-Max-Age: 600` 表示允许缓存预检结果 600 秒，浏览器本身也会限制最长缓存时间。

### 为什么 Postman 调用接口正常，浏览器却报跨域错误？

浏览器会执行同源策略，Postman 桌面客户端直接发送 HTTP 请求时没有这个限制。

建议大家先在 Network 里确认一下，**业务请求到底发出去没有？**

| Network 里的现象                       | 从哪儿查起                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 只有 OPTIONS，返回 401                 | 预检请求不带登录 Cookie，`Access-Control-Request-Headers` 里也只有请求头名称，没有 Token。检查登录校验有没有拦截预检请求 |
| OPTIONS 返回 204，后续的 POST 没发出去 | 对照预检的请求头和响应头，确认服务端允许当前源、请求方法和请求头                                                         |
| POST 已经发出去了，甚至返回了 200      | 检查 POST 响应的 `Access-Control-Allow-Origin` 等跨域响应头，只给 OPTIONS 配置是不够的                                   |

最后一种情况尤其要注意。浏览器不允许 JavaScript 读取响应，后端却可能早就把数据写入数据库了。

### 登录成功了，为什么后续请求没有携带 Cookie？

我一般分两步排查。

1. 在 Network 中找到登录请求，检查响应头里有没有 `Set-Cookie`，再到 Application → Cookies 里确认**浏览器有没有保存 Cookie**。没保存下来，可以在登录请求的 Cookies 选项卡中查看被拦截的原因。
2. 点开后续的业务请求，检查**请求头里有没有 `Cookie`**。如果没有，看看请求的域名、路径、协议等是否满足 Cookie 的 `Domain`、`Path`、`Secure`、`SameSite` 等属性的要求。

前面提到的 `http://localhost:5173` 和 `http://localhost:8080` 虽然同站，但端口不同，依然跨源。原生 `fetch` 的 `credentials` 默认值为 `same-origin`。

**登录和后续业务请求都跨源时，两次请求都要配置 `credentials: "include"`。** 第一次要让浏览器接受服务端设置的 Cookie，第二次要带上它。用 Axios 的话，可以设置 `withCredentials: true`。

服务端也需要允许携带凭证的跨域请求。这时 `Access-Control-Allow-Origin` 不能配置为 `*`，要明确指定允许的源。

```http
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Credentials: true
```

跨站 `fetch` 请求要携带 Cookie，通常需要设置 `SameSite=None; Secure`，还要考虑浏览器对第三方 Cookie 的限制。使用 Cookie 做身份认证的项目也要做好 CSRF 防护。

顺带提一下，`HttpOnly` 限制的是 JavaScript 通过 `document.cookie` 等方式读取 Cookie。只要满足发送条件，浏览器依然会自动带上它。

### 用 Token 登录，为什么一刷新页面就返回 401？

先看返回 401 的是预检请求还是业务请求。前者按上面的跨域问题排查，后者可以在 Network 里勾选 Preserve log（保留日志），对比刷新前后两次请求的 `Authorization` 请求头。

- **刷新后没带 Token**，先看前端从哪里取 Token。只保存在 JavaScript 变量里的 Token，刷新页面之后就没了。项目有恢复登录状态的逻辑，也要检查发送请求时有没有恢复完。
- **刷新后带了 Token**，结合后端的认证日志查一下令牌是否有效，确认过期之后再检查续签逻辑。用 JWT 的朋友可以看看 [JWT 的续签问题](../system-design/security/advantages-and-disadvantages-of-jwt.md#jwt-的续签问题)。

## 分页和搜索

### 分页接口明明有数据，为什么列表是空的？

先确认一下，接口返回的是总条数大于 0，还是当前页确实有数据。

```http
GET /api/users?page=3&pageSize=10&status=active HTTP/1.1
```

```json
{
  "records": [],
  "total": 7
}
```

这里页码从 1 开始。筛选之后一共就 7 条数据，每页 10 条，查第 3 页当然是空的。

**分页组件显示的是第 1 页，也得看一下发出去的请求。** 下面这段代码执行之前，`query.page` 的值是 3。

```js
const params = { ...query, status: "active" };
query.page = 1;
loadUsers(params);
```

第一行已经把 `query.page` 的值复制给了 `params.page`。第二行把 `query.page` 改成了 1，分页组件跟着变了，传给 `loadUsers` 的 `params.page` 却还是 3。

![分页组件显示第 1 页，实际请求的仍是第 3 页](./images/frontend-backend-interaction-interview-questions/page-snapshot.svg)

切换筛选条件时，可以直接用 `{ ...query, status: "active", page: 1 }` 构造新参数，分页组件和请求方法都使用这份参数。至于为什么有时候改完页码反而发了两次请求，可以看看 [Vue 和 React 中的分页查询](./vue-react-for-backend.md#只点了一次筛选-为什么后端收到了两次请求)。

如果 `records` 里已经有数据了，再去检查前端读取的字段名和请求方法的返回值。

### 清空筛选条件，为什么反倒查不到数据？

**没有传参数和传了空字符串，后端的处理可能不一样。**

```http
GET /api/users?page=1&pageSize=10 HTTP/1.1
GET /api/users?page=1&pageSize=10&status= HTTP/1.1
```

第一条请求没传 `status`，第二条传了 `status`，值是空字符串。后端如果只在没传参数时才取消筛选，第二条请求就会去查状态为空字符串的用户。

在 Spring MVC 中，用 `@RequestParam(name = "status", required = false) String status` 接收参数，没额外配置空字符串转 `null` 的话，第一条请求拿到的是 `null`，第二条拿到的是 `""`。

前端的下拉框经常用空字符串表示“全部”。接口约定查询全部时不传 `status`，就需要显式去掉这个参数。

```js
const params = new URLSearchParams({ page: 1, pageSize: 10, status: "" });
console.log(params.toString()); // page=1&pageSize=10&status=

params.delete("status");
console.log(params.toString()); // page=1&pageSize=10
```

不建议在公共请求方法里用 `if (value)` 过滤参数，`false` 和 `0` 也会被过滤掉。

### 防抖和节流有什么区别？

**防抖（Debounce）** 的常见用法是等用户停止输入一段时间再执行查询。等待期间又有输入，就重新计时。

**节流（Throttle）** 限制的是函数执行的频率。比如，用户一直往下滚动页面，处理滚动事件的函数每 300 ms 最多执行一次。

搜索框每隔 100 ms 输入一个字符，分别用 300 ms 的防抖和节流，结果如下。

![连续输入 Guide 时，防抖和节流各自触发查询的时机](./images/frontend-backend-interaction-interview-questions/debounce-throttle.svg)

图中的节流在第一次输入时就查，之后距离上次查询满 300 ms 才查，否则就跳过，也不补查。输入最后一个字符 `e` 时，距离上次查 `Guid` 才过了 100 ms，查 `Guide` 的请求压根就没发出去。这种场景我更建议用防抖。

### 加了防抖，为什么还会出现请求乱序的问题？

防抖可以减少请求次数，控制不了已经发出去的请求按什么顺序返回。

先搜“电脑”，再搜“电脑包”。第二次查询先返回，第一次查询后返回。要避免旧数据覆盖新数据，可以给每次查询分配一个递增的序号，**只有当前请求的序号和最后一次查询的序号相同，才更新列表**。

![根据请求序号忽略后返回的“电脑”搜索结果](./images/frontend-backend-interaction-interview-questions/latest-search.svg)

大家可以在支持 `Promise.withResolvers()` 的浏览器控制台运行下面这段代码。这里用两个 Promise 模拟两次请求，咱们自己决定哪个请求先返回。

```js
(async () => {
  const a = Promise.withResolvers();
  const b = Promise.withResolvers();
  let latest = 0;
  let result;

  async function search(pending) {
    const id = ++latest;
    const page = await pending;
    if (id === latest) result = page;
  }

  const first = search(a.promise);
  const second = search(b.promise);

  b.resolve({ keyword: "电脑包", total: 2 });
  await second;
  a.resolve({ keyword: "电脑", total: 30 });
  await first;

  console.log(result); // { keyword: "电脑包", total: 2 }
})();
```

把 `if (id === latest)` 这个判断去掉，保留 `result = page`，再运行一次，结果就变成了 `{ keyword: "电脑", total: 30 }`。

除了列表数据，**错误提示和加载状态也要做同样的判断**。否则，旧请求的 `finally` 里把 `loading` 设置为 `false`，新请求还没结束，加载提示就消失了。

如果要求输入内容一变化，之前的查询结果就失效，输入时就得更新序号。等防抖时间到了再更新，这段时间内旧请求依然可以更新列表。使用 `fetch` 的话，还可以借助 `AbortController` 取消之前的请求。

## 提交和导出

### 如何避免重复提交？前端禁用按钮就够了吗？

不够。禁用按钮能防止连续点击，解决不了请求超时后重复提交的问题。请求超时只能说明前端没能及时拿到结果，订单可能已经创建成功了。

如果后端根据请求号做[幂等性校验](../high-availability/idempotency.md)，**同一次操作的重试要复用原来的请求号**。

![同一次下单重试时，复用请求号 A 和换成 B 的区别](./images/frontend-backend-interaction-interview-questions/retry-request-id.svg)

上图中，订单表的用户 ID 和请求号组成一个联合唯一索引。数据库里已经有了 `(7, A)`，再插入 `(7, B)` 依然可以成功。排查时可以对照两次请求，看看拦截器是不是每发一次请求就生成了一个新请求号。

还不清楚接口能不能安全重试，就别在公共请求方法里加上自动重试。

::: details 两个人同时审批同一张订单，靠请求号能解决吗？

不能。两个人用的是不同的请求号。同一轮审批只允许一人通过，可以在更新订单时加上审批轮次和状态两个条件。

```sql
UPDATE purchase_order
SET status = 'approved', approver_id = ?
WHERE id = ? AND approval_round = ? AND status = 'pending';
```

用 MySQL 8.4.8、InnoDB、`REPEATABLE READ` 做了个简单的测试。两个事务都查到了同一轮待审批的订单。第一个事务先更新，等第二个事务的更新被阻塞后再提交第一个事务。

- 只根据订单 ID 更新，两个事务各更新了 1 行，最后保存的是第二位审批人的 ID。
- 加上轮次和状态，第二个事务拿到锁时，订单已经不满足 `status = 'pending'`，更新了 0 行。加上轮次还能防止订单退回重提后，上一轮的审批请求又生效。

只在更新成功时写入审批通过记录，两种写法分别会产生 2 条和 1 条记录。光看页面上的“已通过”，看不出这个区别。

:::

### 点击导出全部，为什么只导出了第 2 页？

我建议先在 Network 里对比列表和导出请求的参数。用 URL 传参，看 Payload 里的 Query string parameters。用 JSON 传参，看 Request payload。

```http
GET /api/orders?keyword=Java&status=paid&page=2&pageSize=10 HTTP/1.1
GET /api/orders/export?keyword=Java&status=paid&page=2&pageSize=10 HTTP/1.1
```

筛选出了 23 条订单，导出请求却和列表请求一样带上了 `page=2&pageSize=10`。后端按这两个参数分页，导出的就只有第 2 页的 10 条。

这里的“导出全部”指的是导出符合筛选条件的全部订单，**去掉分页参数的同时要保留筛选条件**。改完再点一次“导出全部”，可以根据请求里的参数继续排查。

- `page` 和 `pageSize` 还在，看看是不是[只改了 TypeScript 类型](./javascript-typescript-for-backend.md#pick-和-omit-可以删除对象中的属性吗)。
- 一个参数都没了，原来选的关键词和订单状态也就丢了。
- 只剩下 `keyword=Java&status=paid`，文件里却还是只有 10 条，接着查后端有没有默认分页。

**怎么验证导出的订单是对的？**

先让符合筛选条件的订单至少占两页。要是一页就能显示完，“导出当前页”和“导出全部”的结果就一样了。

只看总条数也不够。漏掉一笔订单，又重复导出另一笔，总数还是 23 条。

![排序后逐一核对订单号，发现 22 号重复、23 号缺失](./images/frontend-backend-interaction-interview-questions/export-id-comparison.svg)

写测试时，可以准备两个数组来核对订单号。

- `expectedIds` 根据事先准备的测试数据、筛选条件和账号权限确定，包含应该导出的全部订单号。
- `actualIds` 从实际下载的文件里逐行读取，保留重复的订单号。

如果对导出顺序没有要求，可以把两边的订单号都按字符串处理，分别排序后逐一比较。用 Playwright 写断言只需要一行。

```js
expect([...actualIds].sort()).toEqual([...expectedIds].sort());
```

### 文件下载成功了，为什么打开之后是一段错误信息？

`response.blob()` 可以把响应体读成一个 Blob 对象。后端返回的 CSV 文件可以转成 Blob，JSON 格式的错误信息同样可以。

如果接口约定导出成功返回 `text/csv`，超过导出上限返回 JSON，下载前就得先检查 HTTP 状态码和响应头里的 `Content-Type`。确认是 CSV 文件再保存，否则按照接口约定解析错误信息，提示用户。

还有个文件下载时经常遇到的问题，**Network 中能看到 `Content-Disposition`，前端却获取不到文件名。**

跨域请求中，浏览器默认不会把这个响应头暴露给 JavaScript。服务端可以通过下面的响应头允许前端读取它。

```http
Access-Control-Expose-Headers: Content-Disposition
```

## AI 辅助开发

### 让 AI 根据后端接口生成前端页面，需要提供哪些信息？

我会找一个类似的页面，让 AI 沿用它调用接口和处理异常的方式。再给它一份接口文档和脱敏后的请求、响应示例。能看到后端代码的话，还可以让它对照接口实现和测试用例，核对请求参数和返回字段。

页面的交互得单独说清楚。分页接口的页码从 0 还是从 1 开始，翻一下后端代码就知道了。切换筛选条件时是立即查询，还是等用户点击“查询”按钮再查，接口文档里一般不会写这些。

### 前端页面和 Mock 数据都是 AI 生成的，怎么判断和真实接口是否一致？

建议从后端接口测试或者脱敏后的真实响应中取一份数据，再看 Mock 的是哪一层。页面和 Mock 数据都用了 `items`，测试能通过，实际接口返回的字段却可能是 `records`。

```json
{
  "code": 200,
  "data": {
    "records": [{ "id": "1", "name": "Guide" }],
    "total": 1
  }
}
```

项目里的 Axios 响应拦截器如果返回 `response.data.data`，页面拿到的就是 `{"records":[...],"total":1}`，直接通过 `res.records` 就能获取列表数据。

![Mock HTTP 接口和 Mock 查询方法时，返回的数据结构不同](https://oss.javaguide.cn/github/javaguide/interview-preparation/mock-response-layers.webp)

- **Mock HTTP 接口**时，返回上面完整的 JSON，响应拦截器会取出 `data`。
- **Mock 页面调用的查询方法**时，拦截器不会执行，直接返回包含 `records` 和 `total` 的对象即可。

联调时发现字段名对不上，先确认接口约定和请求方法的返回值。直接让后端把 `records` 改成 `items`，还可能影响[旧版本页面](./spring-dto-compatibility.md)。

### 如何让 AI 帮忙排查前后端联调问题？

同一个接口，Postman 调用正常，浏览器调用失败。我建议把两次请求的方法、URL、请求头、参数和响应都提供给 AI，让它对照后端日志找出区别。

浏览器里复制出来的 cURL 命令可能包含 `Cookie`、`Authorization` 等敏感信息，发给 AI 之前记得脱敏。排查登录问题时，可以保留请求头名称，去掉 Cookie 和 Token 的具体值。

### 怎么判断 AI 把前端的 Bug 改对了？

前面提到了切换筛选条件后列表为空的问题。**筛选后只有 7 条数据，即使每次查询都写死为第 1 页，也发现不了翻页有问题。** 我建议换一组筛选后还有第 2 页的数据再试试。

25 个用户，编号从 31 到 55，按编号升序排列。偶数编号的 12 个用户已启用，每页显示 10 人。打开 Network，翻到第 3 页，等数据出来之后清空请求记录。

| 怎么操作     | 还要检查什么                                                                 |
| ------------ | ---------------------------------------------------------------------------- |
| 选择“已启用” | 只查一次，带上 `status=active` 和 `page=1`。返回 10 条记录，页面显示共 12 人 |
| 点“下一页”   | 请求里仍有 `status=active`，页码变成 2。页面上只有 52 号和 54 号用户         |
| 切换回“全部” | 查询第 1 页，按前面的约定不传 `status`，总人数恢复到 25                      |

最后再测一下没有匹配数据和查询失败这两种情况。搜索一个不存在的用户名，接口正常返回空列表，页面应该提示“暂无数据”，也不应该反复查询第 1 页。

如果接口返回了 500，页面却还是提示“暂无数据”，建议看看 `catch` 里是不是直接返回了 `{ records: [], total: 0 }`。查询失败时，咱们压根就不知道有没有符合条件的用户，这时候应该提示查询失败，让用户稍后重试。

<!-- @include: @article-footer.snippet.md -->
