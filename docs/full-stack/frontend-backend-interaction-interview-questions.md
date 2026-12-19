---
title: 后端开发者必知的前后端交互常见面试题
description: 整理后端开发者需要了解的前后端交互面试题，涵盖 Fetch 和 Axios、Spring MVC 参数绑定、Long 精度丢失、跨域、Cookie、请求乱序、接口幂等性，以及如何检查 AI 生成的前端代码和 Mock 数据。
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

假设你用 Spring Boot 写好了审批接口，让 AI 帮忙写了个订单详情页。点一下“审批”，页面提示“审批成功”。刷新一下，订单怎么还是“待审批”？

查了一下后端日志，原来这个用户没有审批权限。打开浏览器开发者工具的 Network（网络）面板一看，审批接口确实返回了 403。

**那页面上的“审批成功”是哪儿来的？**

## 请求与响应

### Fetch 和 Axios 有什么区别？

拿刚才的 403 来说，在 `try` 里调用 `await axios.post(url)`，默认会进入 `catch`。换成 `await fetch(url, { method: "POST" })` 呢？

假设接口返回 JSON 数据，`res` 表示 `await` 拿到的响应。

| 对比项               | Fetch                        | Axios            |
| -------------------- | ---------------------------- | ---------------- |
| 如何使用             | 浏览器原生支持               | 需要额外引入     |
| 获取 JSON 数据       | `await res.json()`           | `res.data`       |
| 收到 404、500 等响应 | 仍然可以拿到 `Response` 对象 | 默认进入 `catch` |
| 请求和响应拦截器     | 需要自己封装                 | 内置支持         |

**项目里用了 Axios，收到 404 就一定会进入 `catch` 吗？** 假如项目把 `validateStatus` 配置成了 `status => status < 500`，404 就会进入成功分支。接手已有项目时，我建议大家先看看请求方法用的是哪个 Axios 实例，实例上配了哪些拦截器。

### fetch 请求返回 404、500 会进入 catch 吗？

`fetch` 不会因为 HTTP 状态码是 404 或者 500 就抛出异常。

举个例子。打开订单详情页时，你还有审批权限。过了一会儿，管理员收回了权限，你没刷新页面，“审批”按钮还在。点一下这个按钮，下面的代码会提示什么？

```js
try {
  await fetch(url, { method: "POST" });
  showSuccess("审批成功");
} catch (error) {
  showError("审批失败");
}
```

后端做了[权限校验](../system-design/security/design-of-authority-system.md)，拒绝了这次审批，返回 403。可 `await fetch(...)` 依然能拿到一个 `Response` 对象，下一行就执行了 `showSuccess("审批成功")`。

遇到断网、请求被取消、浏览器的跨域检查失败等情况，`fetch` 返回的 Promise 可能会被拒绝。这时 `await fetch(...)` 就会抛出异常，进入 `catch`。

![服务器返回 403 时，fetch 仍能拿到 ok 为 false 的 Response。断网导致请求失败时，await fetch 会抛出异常，进入 catch](https://oss.javaguide.cn/github/javaguide/interview-preparation/fetch-http-vs-network.webp)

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

把 `fetch` 换成 `requestJSON`，收到 403 时就会抛出异常。调用方可以根据 `error.status` 提示“没有审批权限”，重新获取当前用户的权限，隐藏审批按钮。要是点击按钮时前端就把“待审批”改成了“已通过”，还得重新查一下订单，把状态也更新过来。

这里约定成功时返回 JSON，没内容时返回 204，所以遇到 204 就直接返回。假如接口返回的是 200，响应体却是空的，调用 `response.json()` 反而会报错。

**再把刚才的审批接口改一下。** 假设项目约定 HTTP 状态码和响应体里的 `code` 都是 200 才算成功。现在 HTTP 状态码是 200，响应体如下。

```json
{ "code": 403, "message": "没有审批权限" }
```

这次 `requestJSON` 可以正常解析 JSON。要是紧接着就调用 `showSuccess("审批成功")`，开头的问题又出现了。

我会找一个能正确提示审批失败的页面，顺着它调用的方法看看，项目在哪儿判断业务状态码。假如 Axios 响应拦截器已经统一处理了，直接复用那个实例就行。有时候，[文件开头的 `import` 改了一行](./javascript-typescript-for-backend.md#只改了一行-import-为什么列表就空了)，原来的拦截器就用不上了。

### 前端明明传了参数，为什么 Spring Boot 接收不到？

前端提交了 `{"name":"Guide"}`，后端用 `@RequestParam("name") String name` 接收，结果提示缺少必填的 `name` 参数。**参数名都对上了，怎么还会报错？**

我在本地发了两次 POST 请求。打开 Network，分别点开这两条请求，切换到 Payload。两次传的值都是 `Guide`，大家留意一下 `name` 在哪儿。

![两次 POST 请求的 Payload 对比，上面的 name 在 URL 查询参数里，下面的 name 在 JSON 请求体里](https://oss.javaguide.cn/github/javaguide/interview-preparation/network-name-payload.webp)

- 上面是 `POST /users?name=Guide`。`name` 在 Query string parameters（查询参数）里，`@RequestParam("name")` 能拿到。
- 下面这次，`name` 在 Request payload（请求体）的 JSON 里。点开 Headers，`Content-Type` 是 `application/json`。`@RequestParam("name")` 不会去 JSON 里找这个字段。

接口约定传查询参数，就把 `name` 放到 URL 里。约定传 JSON，就看后端有没有用 [`@RequestBody` 接收请求体](../system-design/framework/spring/spring-common-annotations.md#参数绑定)。前端做过表单校验，后端收到参数后依然要[校验数据](../system-design/security/data-validation.md)。

### Java 的 Long 传给前端为什么可能丢失精度？

Java 中的 `long` 能表示的最大值为 `2⁶³ - 1`，而 JavaScript 中 `Number` 能表示的[最大安全整数](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER)为 `2⁵³ - 1`，也就是 `9007199254740991`。

超过这个范围，相邻的两个整数就有可能被当成同一个数。大家可以在浏览器控制台试一下。

```js
const data = JSON.parse('{"id":9007199254740993}');
console.log(data.id); // 9007199254740992
```

**那我在前端用 `String(data.id)` 转成字符串不就行了吗？**

大家对照一下后端返回的 ID 和前端解析出来的 ID，重点看最后一位。

![后端以数字返回 9007199254740993，JSON.parse 解析后末位从 3 变成了 2。以字符串返回时，末位仍然是 3](./images/frontend-backend-interaction-interview-questions/long-id-precision.svg)

左边在 `JSON.parse` 这一步就已经丢失了精度，再调用 `String(data.id)`，拿到的也是 `"9007199254740992"`。

如果这个字段只是用来标识一条记录，比如使用[雪花算法](../distributed-system/distributed-id.md)生成的 ID，后端可以直接以字符串的形式返回 `{"id":"9007199254740993"}`，前端也用字符串接收。

**只让 AI 把前端的 `id: number` 改成 `id: string` 呢？** 打开 Network，点开请求的 Response，看看原始响应里 ID 两边有没有双引号。改 TypeScript 类型不会改变后端返回的 JSON。就算少了 `id` 字段，写上 `as User` 也发现不了。可以参考[用 `unknown` 接收并校验接口数据的例子](./javascript-typescript-for-backend.md#any-和-unknown-有什么区别)。

## 跨域与登录状态

### 什么是同源策略？什么情况下会跨域？

如果两个 URL 的**协议、主机和端口**都相同的话，就称这两个 URL 同源。只要有一项不同，就不同源，也就是咱们平时说的跨域。

假设当前页面的地址是 `https://a.test/x`。

| URL                     | 是否同源 | 原因               |
| ----------------------- | -------- | ------------------ |
| `https://a.test/y`      | 是       | 只有路径不同       |
| `https://b.test/x`      | 否       | 主机不同           |
| `http://a.test/x`       | 否       | 协议和默认端口不同 |
| `https://a.test:8080/x` | 否       | 端口不同           |

假如你已经登录了 A 网站，又打开了 B 网站，B 网站的 JavaScript 能随意读取 A 网站返回给你的个人信息吗？浏览器的**同源策略**就限制了这类读取操作。

**前端和后端不同源，怎么让前端读取接口返回的数据呢？**

可以用 [CORS（跨源资源共享）](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Guides/CORS)。举个例子，页面在 `http://localhost:5173`，接口在 `http://localhost:8080`。在 Network 里点开这次跨域的 `fetch` 请求，对照一下 Headers 中的两行内容。

- 浏览器发送的请求头是 `Origin: http://localhost:5173`。
- 假设服务端允许这个页面读取响应，可以返回 `Access-Control-Allow-Origin: http://localhost:5173`。

这里填的是**前端页面的源**。如果把后端的 `http://localhost:8080` 填进去了，依然会报跨域错误。

### 浏览器为什么会先发送一个 OPTIONS 请求？

明明前端代码只发了一次 POST 请求，打开 Network 一看，怎么还有一个 OPTIONS 请求呢？

这是浏览器自动发送的**预检请求（Preflight Request）**，用来确认服务端是否允许当前页面使用指定的方法和请求头跨域访问这个资源。

**所有的跨域请求都需要预检吗？** 满足一定条件的简单请求可以直接发出去。假设还没有缓存预检结果，咱们改一下请求头试试。

- 普通的 GET 请求一般不需要预检，手动加上 `Authorization` 请求头就需要了。
- POST 请求只提交普通的 `application/x-www-form-urlencoded` 表单数据，没有额外的自定义请求头，一般也不需要预检。把 `Content-Type` 换成 `application/json` 就需要了。

以跨域提交 JSON 数据为例，预检请求的部分内容如下。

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

两次请求访问的都是 `/api/users`。大家留意一下，JSON 数据是跟着哪一次请求发出去的。

![浏览器先用 OPTIONS 确认允许的请求方法和请求头，预检通过后才用 POST 提交 JSON 数据](./images/frontend-backend-interaction-interview-questions/cors-preflight.svg)

预检通过后，浏览器才会发送带有 JSON 数据的 POST 请求。上面响应头中的 `Access-Control-Max-Age` 指定了预检结果可以缓存 600 秒，浏览器本身也会限制最长缓存时间。

### 为什么 Postman 调用接口正常，浏览器却报跨域错误？

浏览器会执行同源策略，Postman 桌面客户端直接发送 HTTP 请求时没有这个限制。

遇到跨域问题，建议大家先打开 Network 看一下，**真正的业务请求发出去了吗？**

- **只有 OPTIONS 请求，返回了 401**。预检请求不带登录 Cookie。`Access-Control-Request-Headers` 里的 `authorization` 也只是请求头的名字，里面没有 Token。先看看预检请求是不是被登录校验拦住了。
- **OPTIONS 返回了 204，后续的 POST 请求没发出去**。再看一下响应头。比如，前端请求中带了 `Authorization`，服务端返回的 `Access-Control-Allow-Headers` 却只允许 `Content-Type`。
- **POST 请求已经发出去了，甚至返回了 200**。检查 POST 请求的响应头中有没有正确设置 `Access-Control-Allow-Origin`。只给 OPTIONS 请求加上这个响应头是不够的。

最后一种情况尤其要注意。浏览器不允许 JavaScript 读取响应，后端却可能早就把数据写入数据库了。

### 登录成功了，为什么后续请求没有携带 Cookie？

假设项目用 Cookie 保存 Session ID。我会先看登录请求，再看登录后的第一条业务请求。

1. **浏览器有没有保存 Cookie？** 在 Network 中找到登录请求，看响应头中有没有 `Set-Cookie`。再打开 Application → Cookies，看看浏览器有没有存下来。如果没存下来，可以在登录请求的 Cookies 选项卡中查看被拦截的原因。
2. **浏览器有没有发送 Cookie？** 点开后续的业务请求，看请求头中有没有 `Cookie`。如果没有，检查请求的域名、路径、协议等是否满足 Cookie 的 [`Domain`、`Path`、`Secure`、`SameSite` 等属性](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Headers/Set-Cookie)的要求。

**前后端只有端口不同，发送 Cookie 还需要额外配置吗？**

页面在 `http://localhost:5173`，接口在 `http://localhost:8080`，这两个地址虽然同站，但端口不同，依然跨源。原生 `fetch` 的 `credentials` 默认值为 `same-origin`。

假如登录和获取用户信息都要跨源请求，**这两次请求都得配置 `credentials: "include"`**。第一次要让浏览器接受服务端设置的 Cookie，第二次要带上它。用 Axios 的话，可以设置 `withCredentials: true`。

服务端也需要允许携带凭证的跨域请求。这时 `Access-Control-Allow-Origin` 不能配置为 `*`，要明确指定允许的源。

```http
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Credentials: true
```

如果前后端还跨站了，跨站 `fetch` 请求要携带 Cookie，通常需要设置 `SameSite=None; Secure`，同时还要考虑浏览器对第三方 Cookie 的限制。使用 Cookie 做身份认证的项目，也要做好 CSRF 防护。

**设置了 `HttpOnly`，前端还能带上这个 Cookie 吗？**

可以。`HttpOnly` 限制的是 JavaScript 通过 `document.cookie` 等方式读取 Cookie。只要满足发送条件，浏览器依然会自动带上它。

### 用 Token 登录，为什么一刷新页面就返回 401？

假设项目约定通过 `Authorization: Bearer <token>` 传递访问令牌。登录后第一次查询用户列表能拿到数据，按一下刷新，还是这个接口，却返回了 401。Token 这么快就过期了？

在 Network 里勾选 Preserve log（保留日志），对比刷新前后两次 `GET /api/users` 的请求头。假如第一次有 `Authorization`，第二次压根就没带，先看看前端是从哪里取 Token 的。

比如，登录成功后把 Token 赋给了模块里的一个变量，请求拦截器每次都从这个变量里取。页面内切换菜单时，这个变量还在。刷新之后，JavaScript 重新执行，变量又变成了初始值。还有一种情况，项目中明明有恢复登录状态的逻辑，查询列表的时候却还没执行完。

**假如返回 401 的是 `OPTIONS` 呢？** 这时要先排查前面讲过的跨域预检，看看业务请求发出去了没有。假如返回 401 的是 `GET`，请求头里也带了 `Authorization`，再结合后端的认证日志看看 Token 有没有过期。

如果项目用的是 JWT，确认令牌已经过期之后，可以再看看后端是怎么处理 [JWT 续签](../system-design/security/advantages-and-disadvantages-of-jwt.md#jwt-的续签问题)的。

## 分页和搜索

### 分页接口明明有数据，为什么列表是空的？

大家看一下这次请求的参数和返回结果。假设页码从 1 开始。

```http
GET /api/users?page=3&pageSize=10&status=active HTTP/1.1
```

```json
{
  "records": [],
  "total": 7
}
```

筛选之后一共就 7 条数据，每页 10 条，查第 3 页当然是空的。

**假如分页组件上明明显示的是第 1 页，怎么发出去的还是 `page=3` 呢？**

假设切换筛选条件之前，`query.page` 的值是 3，前端是这么重置页码的。

```js
const params = { ...query, status: "active" };
query.page = 1;
loadUsers(params);
```

第一行就已经把 `query.page` 的值复制给了 `params.page`。第二行把 `query.page` 改成了 1，分页组件跟着变了，传给 `loadUsers` 的 `params.page` 却还是 3。

![先复制参数再重置页码，分页控件显示第 1 页，实际请求的仍是第 3 页。筛选后共 7 条，每页 10 条，第 3 页为空](./images/frontend-backend-interaction-interview-questions/page-snapshot.svg)

构造查询参数的时候直接指定 `page: 1` 即可。分页组件和请求方法都使用这次更新后的参数。至于为什么有时候改完页码反而发了两次请求，可以看一下 [Vue 3 和 React 中处理分页查询的例子](./vue-react-for-backend.md#只点了一次筛选-为什么后端收到了两次请求)。

### 清空筛选条件，为什么反倒查不到数据？

把“已启用”切换回“全部”，页码也回到了 1，结果列表又空了。大家看看下面两条请求，后端收到的参数一样吗？

```http
GET /api/users?page=1&pageSize=10 HTTP/1.1
GET /api/users?page=1&pageSize=10&status= HTTP/1.1
```

假设后端用 `@RequestParam(name = "status", required = false) String status` 接收参数，没有配置把空字符串转成 `null` 的逻辑。第一条请求没传 `status`，拿到的是 `null`。第二条传了，值是空字符串。

如果后端的判断是 `status == null || status.equals(user.status())`，第一条请求不限制用户状态，第二条却要找状态为空字符串的用户。哪有这样的用户呢？

再看看前端。下拉框用空字符串表示“全部”，直接把表单里的值交给 `URLSearchParams`，它会自动帮咱们去掉这个参数吗？

```js
const params = new URLSearchParams({ page: 1, pageSize: 10, status: "" });
console.log(params.toString()); // page=1&pageSize=10&status=

params.delete("status");
console.log(params.toString()); // page=1&pageSize=10
```

如果接口约定查询全部时不传 `status`，就在选中“全部”时去掉这个参数。假如 AI 顺手改了公共请求方法，拼接 URL 之前只保留 `if (value)` 判断为真的参数，会怎么样？另一个页面传入 `{ enabled: false }`，想查已禁用的用户，结果连这个条件也被过滤掉了。

### 防抖和节流有什么区别？

防抖（Debounce）和节流（Throttle）都可以用来减少函数的执行次数。

- **防抖**。以搜索框为例，用户停止输入 300 ms 之后再去查询。假如 300 ms 内又输入了一个字符，就重新计时。
- **节流**。以监听页面滚动为例，用户一直往下滚动，限制处理滚动事件的函数每 300 ms 最多执行一次。

**那搜索框用节流会怎么样呢？**

假设咱们在搜索框里输入 `Guide`，每隔 100 ms 输入一个字符。这里约定，节流时第一次输入就查。之后每次输入，距离上次查询满 300 ms 才查，否则就跳过，也不补查。

![每隔 100 ms 输入一个字符，防抖在第 700 毫秒查 Guide。按这里的节流规则，第 0 毫秒查 G，第 300 毫秒查 Guid](./images/frontend-backend-interaction-interview-questions/debounce-throttle.svg)

大家发现没有？输入最后一个字符 `e` 的时候，距离上次查 `Guid` 才过了 100 ms，查 `Guide` 的请求压根就没发出去。换成上面的防抖，停止输入 300 ms 之后，查的正好是 `Guide`。

### 加了防抖，为什么还会出现请求乱序的问题？

先搜索“电脑”（请求 A），停顿的时间超过了防抖时间，又加了一个“包”字（请求 B）。B 先返回，页面上已经显示了 2 条“电脑包”的搜索结果。过了一会儿，A 也返回了，列表又变成了 30 条“电脑”的搜索结果。

防抖可以减少请求次数，控制不了已经发出去的请求按什么顺序返回。

一种比较简单的做法是给每次查询分配一个递增的序号。咱们再按刚才的顺序把两个请求各执行一次。

![电脑包的查询先返回 2 条结果，核对请求序号后，迟到的 30 条电脑搜索结果不会覆盖它](./images/frontend-backend-interaction-interview-questions/latest-search.svg)

A 的序号是 1，最后一次查询的序号已经是 2 了。**只有两个序号相同，才更新列表。**

大家可以在支持 [`Promise.withResolvers()`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise/withResolvers) 的浏览器控制台运行下面这段代码。这里用两个 Promise 模拟两次请求，咱们自己决定哪个请求先返回。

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

实际开发中，除了列表数据，**错误提示和加载状态也要做同样的判断**。比如，B 还没返回，A 先执行完了，A 的 `finally` 里直接把 `loading` 设置为 `false`，加载提示就提前消失了。

如果要求输入内容一变化，之前的查询结果就失效，那就要在输入的时候更新序号。等防抖时间到了再更新，这段时间内旧请求依然可以更新列表。使用 `fetch` 的话，还可以借助 [`AbortController`](https://developer.mozilla.org/zh-CN/docs/Web/API/AbortController/abort) 取消之前的请求。

## 提交和导出

### 如何避免重复提交？前端禁用按钮就够了吗？

禁用按钮可以防止连点。假如 7 号用户点了一次“下单”，订单已经写进数据库，响应却丢了。页面提示超时，用户点了一次“重试”，会不会再下一单？

假设下单接口用请求号做[幂等性校验](../high-availability/idempotency.md)，用户 ID 和请求号上有联合唯一索引。第一次下单用的请求号是 A。商品、数量都没变，重试时前端却生成了一个新的请求号 B。这个索引还能拦住吗？

![第一次下单已经写入了 (7, A)。重试时沿用 A 会命中原记录，改用 B 得到的 (7, B) 不受原记录的唯一性约束，可能再下一单](./images/frontend-backend-interaction-interview-questions/retry-request-id.svg)

数据库里已经有了 `(7, A)`，再插入 `(7, B)` 当然没问题。**同一次操作的重试要复用原来的请求号**。打开 Network 对照两次请求，假如请求号变了，看看 AI 写的拦截器是不是每发一次请求就生成一个新的请求号。

请求超时只能说明没能及时拿到结果。还不清楚下单接口能不能安全重试，就别在公共请求方法里加上自动重试。

::: details 两个人同时审批同一张订单，靠请求号能解决吗？

不能。两个人用的是不同的请求号。假设同一轮审批只允许一人通过，更新订单时可以加上审批轮次和状态两个条件。

```sql
UPDATE purchase_order
SET status = 'approved', approver_id = ?
WHERE id = ? AND approval_round = ? AND status = 'pending';
```

用 MySQL 8.4.8、InnoDB、`REPEATABLE READ` 做了个简单的测试。两个事务都查到了同一轮待审批的订单。第一个事务先更新，等第二个事务的更新被阻塞后再提交第一个事务。

- 只根据订单 ID 更新，两个事务各更新了 1 行，最后保存的是第二位审批人的 ID。
- 加上轮次和状态，第二个事务拿到锁时，订单已经不满足 `status = 'pending'`，更新了 0 行。加上轮次还能防止订单退回重提后，上一轮的审批请求又生效。

只在更新成功时写入审批通过记录，两种写法分别会产生 2 条和 1 条记录。假如只看页面上的“已通过”，能看出区别吗？

:::

### 点击导出全部，为什么只导出了第 2 页？

订单列表里明明有 23 条，点“导出全部”，文件里却只有第 2 页的 10 条。假设接口约定，导出全部筛选结果时只传关键词和订单状态。

打开 Network，先翻到第 2 页，再点“导出全部”。分别点开列表和导出请求，对比 Payload 里的 Query string parameters。假如两次请求的 URL 是这样的，大家能看出来哪里有问题吗？

```http
GET /api/orders?keyword=Java&status=paid&page=2&pageSize=10 HTTP/1.1
GET /api/orders/export?keyword=Java&status=paid&page=2&pageSize=10 HTTP/1.1
```

导出请求也带上了 `page=2&pageSize=10`。后端沿用列表的分页查询，拿到的自然只有第 2 页。如果导出接口用 JSON 传参，记得看 Request payload 里的内容。

让 AI 去掉分页参数，再点一次“导出全部”。**这次发出去的请求里还剩哪些参数？**

- `page` 和 `pageSize` 还在，看看 AI 是不是[只改了 TypeScript 类型](./javascript-typescript-for-backend.md#pick-和-omit-可以删除对象中的属性吗)。
- 一个参数都没了，原来选的关键词和订单状态也就丢了。
- 只剩下 `keyword=Java&status=paid`，文件里却还是只有 10 条，就得接着查后端有没有默认分页。

至于文件里恰好有 23 条，怎么知道导出的就是要找的那 23 条？大家可以试试[逐一核对导出的订单号](./ai-generated-tests.md#下载了文件-怎么判断文件里的数据是对的)。

### 文件下载成功了，为什么打开之后是一段错误信息？

`response.blob()` 可以把响应体读成一个 Blob 对象。后端返回的 CSV 文件可以转成 Blob，返回的 JSON 格式的错误信息同样可以。

假如接口约定导出成功返回 `text/csv`，超过导出上限返回 JSON，就需要先判断 HTTP 状态码和响应头中的 `Content-Type`。确认返回的是 CSV 文件再保存，否则就应该按照接口约定解析错误信息，提示用户。

**Network 中明明能看到 `Content-Disposition`，为什么前端获取不到文件名？**

跨域请求中，浏览器默认不会把 `Content-Disposition` 这个响应头暴露给 JavaScript。服务端可以通过 [`Access-Control-Expose-Headers`](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Headers/Access-Control-Expose-Headers) 显式指定允许前端读取的响应头。

```http
Access-Control-Expose-Headers: Content-Disposition
```

## AI 辅助开发

### 让 AI 根据后端接口生成前端页面，需要提供哪些信息？

我会找一个类似的页面，让 AI 沿用它调用接口和处理异常的方式。再给它一份接口文档和实际的请求、响应示例。有后端代码的话，还可以让它对照一下 Controller、DTO 和接口测试。

**后端代码都能看了，还有哪些信息需要自己补充呢？**

分页接口的页码从 0 还是从 1 开始，翻一下后端代码就知道了。可用户在第 3 页勾选“只看已启用”的时候，页面该不该马上发请求？查第 3 页还是回到第 1 页？这些就得咱们把需求说清楚了。

### 前端页面和 Mock 数据都是 AI 生成的，怎么判断和真实接口是否一致？

假设 AI 写的页面通过 `res.items` 获取列表数据，生成的 Mock 数据中用的也是 `items`，测试自然没什么问题。

实际联调的时候，后端返回的数据如下。

```json
{
  "code": 200,
  "data": {
    "records": [{ "id": "1", "name": "Guide" }],
    "total": 1
  }
}
```

**把 `res.items` 改成 `res.data.records` 就可以了吗？**

还得看一下 `res` 是怎么来的。如果项目中的 Axios 响应拦截器已经返回了 `response.data.data`，那么页面拿到的就是 `{"records":[...],"total":1}`，直接通过 `res.records` 就可以获取列表数据了。

这里有个建议，尽量从后端接口测试或者脱敏后的真实响应中取一份数据作为样本。至于上面这段 JSON 能不能原封不动地拿来用，得看 Mock 的是哪一层。

![Mock HTTP 接口时由响应拦截器取出 data 里的 records 和 total，Mock 查询方法时直接把这两个字段交给页面](https://oss.javaguide.cn/github/javaguide/interview-preparation/mock-response-layers.webp)

Mock HTTP 接口时，可以直接用完整的响应体，响应拦截器会帮咱们取出 `data`。假如 Mock 的是页面调用的查询方法，响应拦截器就没机会执行了。再把整段 JSON 返回给页面，`res.records` 拿到的就是 `undefined`。

如果 AI 为了让前端跑通，顺手把后端的 `records` 改成了 `items`，那还得考虑[旧版本的页面能不能正常使用](./spring-dto-compatibility.md)。

### 如何让 AI 帮忙排查前后端联调问题？

同一个接口，Postman 调用正常，浏览器调用失败。我建议把两次请求的方法、URL、请求头、参数和响应都提供给 AI，让它对照后端日志找一下区别。

比如，浏览器只发出了 `OPTIONS`，后端日志里压根没有那条 `POST` 请求。这时候让 AI 去改 Controller 接收参数的方式，有用吗？

浏览器里复制出来的 cURL 命令可能包含 `Cookie`、`Authorization` 等敏感信息，发给 AI 之前记得脱敏。排查登录问题时，可以保留请求头名称，去掉 Cookie 和 Token 的具体值。

### 怎么判断 AI 把前端的 Bug 改对了？

就拿切换筛选条件之后列表为空这个问题来说。假如 AI 给出的解决方案是“查询结果为空就重新查询第 1 页”，原本查不到的 7 条数据确实能看到了。

**那我要是搜索一个根本不存在的用户名呢？** 第 1 页也是空的，照这个逻辑写下去，页面就有可能一直发请求。

只用这 7 条数据还有个问题。假如 AI 把重置页码的条件写成了“只要传了 `status`，就查第 1 页”，筛选之后压根就没有第 2 页，怎么发现这个问题呢？

咱们换一组数据。25 个用户，编号从 31 到 55，按编号升序排列。偶数编号的 12 个用户已启用，每页显示 10 人。打开 Network，翻到第 3 页，等数据出来之后清空请求记录。

| 怎么操作     | 还要检查什么                                                                 |
| ------------ | ---------------------------------------------------------------------------- |
| 选择“已启用” | 只查一次，带上 `status=active` 和 `page=1`。返回 10 条记录，页面显示共 12 人 |
| 点“下一页”   | 请求里仍有 `status=active`，页码变成 2。页面上只有 52 号和 54 号用户         |
| 切换回“全部” | 查询第 1 页，按前面的约定不传 `status`，总人数恢复到 25                      |

**最后再让查询失败一次。** 假如 AI 在 `catch` 里返回了 `{ records: [], total: 0 }`，上面几步都能通过。

先搜一个不存在的用户名，接口返回 200，`records` 是空数组，`total` 为 0。页面提示“暂无数据”，没问题。再让测试里的接口返回一次 500，页面怎么还提示“暂无数据”？到底有没有符合条件的用户，咱们根本就不知道。这时候应该提示查询失败，让用户稍后重试。

<!-- @include: @article-footer.snippet.md -->
