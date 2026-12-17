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

最近有不少朋友反馈，明明面试的是后端开发岗位，面试官还问了不少前端相关的问题。

我个人觉得，即使平时很少写前端代码，前后端交互这块的知识还是有必要掌握的。就比如说，自己用 Postman 测试接口一切正常，前端一调用就报跨域错误，这个问题该怎么排查呢？

现在有了 AI，咱们自己写个简单的页面也方便了很多。不过，接口明明返回了 403，AI 写的页面却提示操作成功。遇到这种情况，你能看出来是哪几行代码写错了吗？

这里整理了一些前后端交互相关的面试题，希望对大家有帮助。

## 请求与响应

### 前端常用哪些方式发送 HTTP 请求？

浏览器原生提供了 `XMLHttpRequest`（简称 XHR）和 [Fetch API](https://developer.mozilla.org/zh-CN/docs/Web/API/Fetch_API/Using_Fetch)。除此之外，还可以使用 [Axios](https://axios-http.com/docs/intro) 这类 HTTP 客户端库。

**那咱们经常说的 Ajax 又是什么呢？**

Ajax（Asynchronous JavaScript and XML）指的是一种在不刷新整个页面的情况下，异步地和服务端交换数据并更新部分页面内容的技术。早期实现 Ajax 主要用的是 `XMLHttpRequest`，现在用 `fetch` 同样可以实现。虽说名字里有 XML，不过平时用得比较多的还是 JSON。

### Fetch 和 Axios 有什么区别？

两者都支持 Promise，也都可以配合 `async/await` 使用。假设接口返回的是 JSON 数据，用 `res` 表示 `await` 拿到的响应，咱们对比一下两者的默认行为。

| 对比项               | Fetch                        | Axios            |
| -------------------- | ---------------------------- | ---------------- |
| 如何使用             | 浏览器原生支持               | 需要额外引入     |
| 获取 JSON 数据       | `await res.json()`           | `res.data`       |
| 收到 404、500 等响应 | 仍然可以拿到 `Response` 对象 | 默认进入 `catch` |
| 请求和响应拦截器     | 需要自己封装                 | 内置支持         |

**项目中用的是 Axios，接口返回 404 就一定会进入 `catch` 吗？**

也不一定。Axios 默认将 200～299 的状态码视为成功。假如项目中把 [`validateStatus`](https://axios-http.com/docs/req_config) 配置成了 `status => status < 500`，那么 404 就会进入成功分支，500 才会进入 `catch`。

另外，很多项目会在响应拦截器中统一处理异常。接手一个已有的项目，我建议大家先看一下项目中是怎么封装请求方法的。

### fetch 请求返回 404、500 会进入 catch 吗？

**不会。** `fetch` 不会因为 HTTP 状态码是 404 或者 500 就抛出异常。

大家看下面这段代码，有什么问题？

```js
try {
  await fetch(url, { method: "POST" });
  showSuccess("审批成功");
} catch (error) {
  showError("审批失败");
}
```

假如当前用户没有审批权限，后端返回了 403，`await fetch(...)` 依然可以拿到一个 `Response` 对象，接下来就会执行 `showSuccess("审批成功")`。

那什么情况下会进入 `catch` 呢？网络异常、请求被取消、浏览器的跨域检查失败等都可能导致 `fetch` 返回的 Promise 被拒绝。

![服务器返回 403 时，fetch 仍能拿到 ok 为 false 的 Response。断网导致请求失败时，await fetch 会抛出异常，进入 catch](https://oss.javaguide.cn/github/javaguide/interview-preparation/fetch-http-vs-network.webp)

**那怎样才能让上面的代码在收到 403 时也进入 `catch` 呢？**

可以判断一下 `Response` 对象的 `ok` 属性。响应状态码在 200～299 之间，`ok` 的值为 `true`。咱们把这个判断放到公共的请求方法中，遇到 `ok` 为 `false` 的情况就主动抛出异常。

```js
async function requestJSON(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error("HTTP " + response.status);
  }
  if (response.status === 204) {
    return;
  }
  return response.json();
}
```

这样，调用 `await requestJSON(url, { method: "POST" })` 时，如果接口返回 403，就会抛出异常，进入 `catch`。

这里为什么要单独判断一下 204？`204 No Content` 表示请求成功，响应没有正文。这个时候再调用 `response.json()`，解析空字符串反而会报错。

**那返回 200 就一定有 JSON 数据吗？** 大家看一下下一道题中的 `addUser` 方法，返回类型是 `void`。把它放在 `@RestController` 中，默认情况下，添加成功后返回的是 200，响应体却是空的。用上面的 `requestJSON` 调用，用户添加成功了，前端反倒会收到一个 [`SyntaxError`](https://developer.mozilla.org/zh-CN/docs/Web/API/Response/json)。

上面的封装约定，除了 204，其他成功响应都返回 JSON。如果添加成功后不需要返回数据，后端可以在方法上加上 `@ResponseStatus(HttpStatus.NO_CONTENT)`，明确返回 204。

有些项目还会在响应体中定义自己的业务状态码。即使 HTTP 状态码为 200，也得根据接口约定判断业务是否执行成功。

### 前端明明传了参数，为什么 Spring Boot 接收不到？

举个例子，后端用 Spring MVC 提供了这样一个接口。

```java
@PostMapping("/users")
public void addUser(@RequestParam("name") String name) {
    // ...
}
```

前端通过 POST 请求，在请求体中传了 `{"name":"Guide"}`，`Content-Type` 为 `application/json`。后端却提示缺少必填的 `name` 参数。

**参数名都对上了，为什么还会报错呢？**

我在本地发了两次 POST 请求。打开浏览器开发者工具的 [Network（网络）面板](https://developer.chrome.com/docs/devtools/network/reference?hl=zh-cn)，分别点开这两条请求，切换到 Payload。两次传的 `name` 值都是 `Guide`，大家留意一下 `name` 所在的位置。

![两次 POST 请求的 Payload 对比，上面的 name 在 URL 查询参数里，下面的 name 在 JSON 请求体里](https://oss.javaguide.cn/github/javaguide/interview-preparation/network-name-payload.webp)

图中上半部分对应的是 `POST /users?name=Guide`，`name` 在 Query string parameters（查询参数）下面。Spring MVC 中的 [`@RequestParam`](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestparam.html) 可以获取 URL 中的查询参数、表单参数等，这次就能接收到 `name`。

下半部分的 `name` 在 Request payload（请求体）的 JSON 里。点开这条请求的 Headers，可以看到 `Content-Type` 是 `application/json`。这就和开头报错的情况一样了，`@RequestParam("name")` 不会去 JSON 里找这个字段。

如果约定使用 JSON 传参，可以定义一个包含 `name` 属性的 `UserDTO`，通过 [`@RequestBody`](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestbody.html) 将请求体中的 JSON 数据转换成 Java 对象。

```java
@PostMapping("/users")
public void addUser(@RequestBody UserDTO user) {
    // ...
}
```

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

### TypeScript 已经定义好了类型，为什么还可能拿到 undefined？

```ts
interface User {
  id: string;
  name: string;
}

const user = JSON.parse('{"name":"Guide"}') as User;
console.log(user.id); // undefined
```

明明规定了 `id` 是必填的，类型为 `string`，这段代码竟然可以编译通过。

这是因为 `as User` 属于 [TypeScript 的类型断言](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#type-assertions)，编译成 JavaScript 之后就被移除了。`JSON.parse` 只负责解析 JSON，并不会帮咱们检查 `id` 字段是否存在。需要保证 `id` 是字符串的话，就要在运行时校验，比如判断 `typeof user.id === "string"`。

同理，AI 帮你把 `id: number` 改成了 `id: string`，后端返回的 JSON 数据会跟着变吗？打开 Network 看一下原始响应，数字两边有没有双引号，一目了然。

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

[同源策略（Same-Origin Policy，SOP）](https://developer.mozilla.org/zh-CN/docs/Web/Security/Same-origin_policy)是浏览器的一种安全机制，限制了一个源的文档或脚本与另一个源的资源进行交互。

举个例子，你已经登录了 A 网站，又打开了 B 网站。假如 B 网站的 JavaScript 代码可以随意读取 A 网站返回给你的个人信息，那就麻烦了。

### 什么是 CORS？

[CORS（Cross-Origin Resource Sharing，跨源资源共享）](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Guides/CORS) 允许服务端通过 HTTP 响应头告诉浏览器，哪些源的页面可以读取响应。

比如，前端项目运行在 `http://localhost:5173`，后端项目运行在 `http://localhost:8080`。前端通过 `fetch` 跨域请求后端接口，浏览器会在请求头中加上 `Origin`，表示这个请求来自哪里。

```http
Origin: http://localhost:5173
```

后端允许该来源访问的话，可以在响应头中加上下面这行。

```http
Access-Control-Allow-Origin: http://localhost:5173
```

注意，这里填的是**前端页面的源**。如果把 `http://localhost:8080` 填进去了，依然会报跨域错误。

### 浏览器为什么会先发送一个 OPTIONS 请求？

明明前端代码只发了一次 POST 请求，打开 Network 一看，怎么还有一个 OPTIONS 请求呢？

这个 OPTIONS 请求是浏览器自动发送的，称为**预检请求（Preflight Request）**。浏览器先问一下服务端，是否允许当前页面使用指定的请求方法和请求头跨域访问该资源。

**所有的跨域请求都需要预检吗？** 满足一定条件的跨域请求可以直接发送，咱们通常称这类请求为**简单请求**。判断一个请求是否为简单请求，除了看请求方法，还要看请求头等信息。

举几个常见的例子，假设还没有缓存预检结果。

- 普通的 GET 请求，不额外设置请求头，一般不需要预检。
- 同样是 GET 请求，手动加上了 `Authorization` 请求头，就需要预检。
- POST 请求只提交普通的 `application/x-www-form-urlencoded` 表单数据，没有额外的自定义请求头，一般不需要预检。将 `Content-Type` 换成 `application/json`，就需要预检了。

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

- **只有 OPTIONS 请求，返回了 401**。预检请求不带登录 Cookie，也不会带上业务请求中 `Authorization` 的值。你在 `Access-Control-Request-Headers` 中看到的 `authorization` 只是[请求头的名字](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Headers/Access-Control-Request-Headers)。如果先校验登录状态，预检请求就可能被拦截。用 Spring Security 的朋友可以看一下 [CORS 和认证过滤器的执行顺序](https://docs.spring.io/spring-security/reference/servlet/integrations/cors.html)。
- **OPTIONS 返回了 204，后续的 POST 请求没发出去**。再看一下响应头。比如，前端请求中带了 `Authorization`，服务端返回的 `Access-Control-Allow-Headers` 却只允许 `Content-Type`。
- **POST 请求已经发出去了，甚至返回了 200**。检查 POST 请求的响应头中有没有正确设置 `Access-Control-Allow-Origin`。只给 OPTIONS 请求加上这个响应头是不够的。

最后一种情况尤其要注意。浏览器不允许 JavaScript 读取响应，后端却可能早就把数据写入数据库了。

### 登录成功了，为什么后续请求没有携带 Cookie？

这里假设项目使用 Cookie 保存 Session ID。

建议大家分两步排查。

1. **浏览器有没有保存 Cookie？** 在 Network 中找到登录请求，看响应头中有没有 `Set-Cookie`。再打开 Application → Cookies，看看浏览器有没有存下来。如果没存下来，可以在登录请求的 Cookies 选项卡中查看被拦截的原因。
2. **浏览器有没有发送 Cookie？** 点开后续的业务请求，看请求头中有没有 `Cookie`。如果没有，检查请求的域名、路径、协议等是否满足 Cookie 的 [`Domain`、`Path`、`Secure`、`SameSite` 等属性](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Headers/Set-Cookie)的要求。

**前后端只有端口不同，发送 Cookie 还需要额外配置吗？**

如果通过 `fetch` 直接跨源请求并且要携带 Cookie，就需要。比如页面在 `http://localhost:5173`，接口在 `http://localhost:8080`，这两个地址虽然同站，但不同源。判断是否同站时，通常看协议和可注册域名，不比较端口。原生 `fetch` 的 [`credentials`](https://developer.mozilla.org/zh-CN/docs/Web/API/Request/credentials) 默认值为 `same-origin`。

如果登录和获取用户信息都要跨源请求，登录时要让浏览器接受服务端设置的 Cookie，后续请求又要带上 Cookie，这两处都需要配置 `credentials: "include"`。使用 Axios 的话，可以设置 `withCredentials: true`。

服务端也需要允许携带凭证的跨域请求。这时 `Access-Control-Allow-Origin` 不能配置为 `*`，要明确指定允许的源。

```http
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Credentials: true
```

如果前后端还跨站了，跨站 `fetch` 请求要携带 Cookie，通常需要设置 `SameSite=None; Secure`，同时还要考虑浏览器对第三方 Cookie 的限制。使用 Cookie 做身份认证的项目，也要做好 CSRF 防护。

**设置了 `HttpOnly`，前端还能带上这个 Cookie 吗？**

可以。`HttpOnly` 限制的是 JavaScript 通过 `document.cookie` 等方式读取 Cookie。只要满足发送条件，浏览器依然会自动带上它。

## 接口联调与异常处理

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

构造查询参数的时候直接指定 `page: 1` 即可。分页组件和请求方法都使用这次更新后的参数。至于为什么有时候改完页码反而发了两次请求，可以看一下 [Vue 3 和 React 中处理分页查询的例子](./vue-react-for-backend.md#只点了一次筛选-为什么后端收到了两次请求)。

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

### 如何避免重复提交？前端禁用按钮就够了吗？

不够。禁用按钮可以避免用户连续点击提交按钮。假如后端已经处理成功了，响应却由于网络原因没有到达客户端，用户等了一会儿又提交了一次，怎么办？

这就涉及到[接口的幂等性](../high-availability/idempotency.md)了。对于同一个操作，执行一次和执行多次对系统产生的影响应该是一样的。

举个例子，创建订单时，可以在第一次提交之前生成一个唯一的请求号。后端可以给用户 ID 和请求号加一个联合唯一索引，避免重复创建订单。收到重复请求时，还要核对请求参数。参数相同，返回已有的处理结果或提示正在处理中。同一个请求号对应的参数变了，就应该拒绝。

假如 7 号用户下单时用的请求号是 A，订单已经写入数据库了，响应却丢了。商品、数量都没变，重试时把请求号换成 B，刚才加的唯一索引还能拦住吗？

![第一次下单已经写入了 (7, A)。重试时沿用 A 会命中原记录，改用 B 得到的 (7, B) 不受原记录的唯一性约束，可能再下一单](./images/frontend-backend-interaction-interview-questions/retry-request-id.svg)

数据库里已经有一条 `(7, A)`，再插入一条 `(7, B)` 当然没问题。所以，**同一次操作的重试要复用原来的请求号**。

另外，**请求超时并不代表后端处理失败**。对于创建订单这类操作，在没有确认接口具备幂等性，也无法确定上一次请求是否生效的情况下，不建议在公共请求方法里配置[自动重试](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2)。

::: details 两个人同时审批同一张订单，靠请求号能解决吗？

两位审批人的请求号各不相同，两个请求都能通过请求号的唯一性校验。假设同一轮审批只允许一人通过，可以在更新的时候加上审批轮次和状态这两个条件。

```sql
UPDATE purchase_order
SET status = 'approved', approver_id = ?
WHERE id = ? AND approval_round = ? AND status = 'pending';
```

用 MySQL 8.4.8、InnoDB、`REPEATABLE READ` 做了个简单的测试。两个事务都查到了同一轮待审批的订单，第一个事务先更新，等第二个事务的更新被阻塞之后再提交第一个事务。

- 只根据订单 ID 更新，两个事务各更新了 1 行，订单上最终保存的是第二位审批人的 ID。
- 加上轮次和状态，第一个事务更新了 1 行，第二个事务更新了 0 行。等第二个事务拿到锁，订单的状态已经不满足 `status = 'pending'` 这个条件了。

只有更新成功才写入审批通过记录的话，两种写法分别会产生 2 条和 1 条记录。假如测试只判断订单最终是不是已通过，两种写法都能通过测试。

为什么还要判断审批轮次呢？订单被退回后重新提交，状态又变成了待审批，这时上一轮的请求就不能再审批这张订单了。

:::

### 前端已经做了表单校验，后端还需要校验吗？

当然需要！前端校验可以及时给用户反馈，减少不必要的请求。但后端收到的请求不一定来自咱们写的页面。

就拿修改密码来说，前端可以判断两次输入的新密码是否一致、长度是否符合要求。后端同样要校验新密码是否符合要求，还要验证当前用户的身份。

关于[前后端数据校验](../system-design/security/data-validation.md)，之前专门写过一篇文章介绍，这里就不多说了。

### 前端已经做了按钮权限控制，后端还需要校验权限吗？

需要。页面打开的时候用户还有权限，过了一会儿管理员把权限收回了，页面没有刷新，按钮还在。

另外，**有审批权限就可以审批所有人的申请吗？** 假如规定部门负责人只能审批本部门员工提交的申请，后端除了校验当前用户有没有审批权限，还要判断这份申请是否属于他所管理的部门。

这也是做[权限校验](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)时比较容易遗漏的地方。只检查了用户能不能调用这个接口，没检查用户能不能操作这条数据。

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

假如项目中已经有一个类似的页面，我建议优先让 AI 参考这个页面，尤其是看一下它用到了哪些公共组件、怎么调用后端接口、怎么处理异常。

除此之外，还有两类信息需要提供给 AI。

- **接口是怎么定义的？** 可以提供 OpenAPI 文档、请求和响应示例。如果 AI 能读取后端代码，还可以让它看一下对应的 Controller、DTO 和接口测试。
- **页面要实现什么功能？** 比如点击导出按钮，是导出当前页、勾选的数据，还是所有符合筛选条件的数据？这几种需求对应的代码差别就挺大的。

分页接口的页码从 0 还是从 1 开始，这个问题可以从接口文档或代码里找到答案。切换筛选条件之后，要不要回到第一页，翻遍后端代码也未必找得到答案。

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

同一个接口，Postman 调用正常，浏览器调用失败。只告诉 AI“接口调不通”，它也只能猜。

可以把两次请求的方法、URL、请求头、参数和响应内容放在一起对比，再结合对应的后端日志来排查。比如，两次都是 POST 请求，一次使用表单提交，另一次传的是 JSON。让 AI 找到对应的 Controller 方法，看看后端是怎么接收参数的，往往就能找到原因。

有一点需要提醒大家，浏览器中复制出来的 cURL 命令可能包含 `Cookie`、`Authorization` 等敏感信息。发给 AI 之前记得脱敏。排查登录问题时，可以保留请求头名称，注明有没有携带 Cookie、Token，具体的值去掉即可。

### 怎么判断 AI 把前端的 Bug 改对了？

就拿切换筛选条件之后列表为空这个问题来说。假如 AI 给出的解决方案是“查询结果为空就重新查询第 1 页”，原本查不到的 7 条数据确实能看到了。

**那我要是搜索一个根本不存在的用户名呢？** 第 1 页也是空的，照这个逻辑写下去，页面就有可能一直发请求。

我建议大家打开 Network，除了看页面上有没有数据，再看一下发了几次请求，每次请求带的页码是多少。切换筛选条件应该直接查第 1 页，查不到数据就展示空列表。再找一个有多页数据的筛选条件，点一下第 2 页，看看这次请求带的是不是 `page=2`。要是 AI 把所有查询的页码都写死成了 1，只测切换筛选条件还真发现不了。

### 如何判断 AI 生成的测试用例是否有效？

举个例子，需求是导出所有符合筛选条件的采购订单。符合条件的订单一共有 23 条，每页展示 10 条，点击导出之后，文件里却只有 10 条。

看一下请求参数，原来 AI 把列表查询的 `page=2` 和 `pageSize=10` 一并传给了导出接口，后端也沿用了分页查询，结果就只导出了第 2 页。如果测试只判断文件有没有下载成功，这个 Bug 就发现不了。

**那我判断一下导出的订单是不是有 23 条，总可以了吧？**

假如少导出了一条本部门的订单，多导出了一条其他部门的订单，数量还是 23 条。

可以在测试数据里额外放入 3 条不应该导出的订单，每条只改一个条件。一条状态不符，一条关键词不匹配，还有一条属于其他部门。用只能查看本部门订单的账号，在第 2 页点击导出，读出文件中的订单号，和事先准备好的 23 个订单号分别排序后逐一比较。

还有一种验证方法，大家在让 AI 修复 Bug 的时候可以试试。**拿同一份回归测试，分别跑一下修复前后的代码。** 修复前应该能复现问题，修复后测试应该通过。如果修复前就能通过，就得看看这条测试有没有覆盖到出问题的那段代码了。

感兴趣的朋友可以在浏览器控制台跑一下[核对导出订单号的代码](./ai-generated-tests.md#下载了文件-怎么判断文件里的数据是对的)。`["3", "2", "1"]`、`["1", "2", "4"]` 和 `["1", "2", "2"]` 都有 3 条记录，为什么只有第一组能通过？

<!-- @include: @article-footer.snippet.md -->
