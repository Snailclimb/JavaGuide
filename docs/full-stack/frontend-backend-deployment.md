---
title: 前后端分离项目部署常见问题总结
description: 从后端开发者的角度介绍前后端分离项目的打包和部署，结合 Vite、Nginx 和 Spring Boot 讲解环境变量、开发代理、跨域、单页应用刷新 404、反向代理、静态资源缓存、滚动发布和回滚等常见问题。
category: 全栈开发实战
tag:
  - Nginx
  - Vite
  - 前后端分离
  - Spring Boot
  - AI 编程
head:
  - - meta
    - name: keywords
      content: 前后端分离部署,Nginx配置,Vite打包,前端环境变量,Vue刷新404,跨域,try_files,proxy_pass,Spring Boot,静态资源缓存,滚动发布,前端回滚
---

这篇文章总结了**前后端分离项目在打包、部署、发布和回滚时常见的问题**。前端用 Vite 打包，Nginx 提供静态文件并转发接口请求，后端用的是 Spring Boot。

排查部署问题时，我建议大家先弄清楚一件事，**浏览器发出的请求应该由谁来处理？**

比如，刷新订单详情页时，浏览器请求 `/orders/21`，Nginx 应该返回 `index.html`。页面加载后再请求 `/api/orders/21` 查询订单，Nginx 就得把这次请求转发给 Spring Boot。

## 前端项目的打包和部署

### 前后端分离一定要分开部署吗？

不一定。简单的管理后台，可以把前端打包后的文件放到 Spring Boot 项目的 `src/main/resources/static/` 目录下，和后端代码一起打成一个 JAR 包。

这样部署比较方便，不过只改了一行前端代码，也得重新打包、部署这个 JAR 包。想单独发布前端的话，可以把静态文件交给 Nginx 处理。

### Vue、React 项目部署时需要安装 Node.js 吗？

**用 Vite 打包单页应用（SPA），构建时需要 Node.js，提供静态文件的服务器上可以不装。** 如果项目还要用 Node.js 做服务端渲染（SSR），部署时就得提供相应的运行环境。

看一下项目 `package.json` 里的 `scripts` 配置。

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

按这份配置，装好依赖后执行 `npm run build`，Vite 默认把构建结果放到 `dist` 目录下。

```text
dist/
├── index.html
└── assets/
    ├── index-B59bsV6j.js
    └── index-CIU-wJRQ.css
```

把 `dist` 里的文件连同子目录复制到 Nginx 的网站根目录就可以了。`npm run dev` 用于本地开发，`npm run preview` 用于在本地预览构建结果，都不建议用作生产服务器。

### 修改了服务器上的环境变量，为什么前端请求的还是旧地址？

**Vite 在构建时就已经把前端代码中用到的环境变量替换掉了。** 改了 Nginx 容器的环境变量，之前生成的 JS 文件可不会跟着变。

比如，`.env.production` 中配置了接口地址。

```text
VITE_API_BASE=https://api.example.com
```

前端通过下面这行代码查询用户信息。

```js
fetch(`${import.meta.env.VITE_API_BASE}/users/1`);
```

默认生产模式下，没有其他配置覆盖这个值的话，打包后的代码就相当于 `fetch("https://api.example.com/users/1")`。

![Vite 在构建时将接口地址写入 JS 文件](https://oss.javaguide.cn/github/javaguide/full-stack/vite-build-env.webp)

想让测试环境和生产环境共用一份构建结果，可以统一请求 `/api/users/1`，由各个环境的反向代理决定请求转发到哪个后端服务。

顺便提醒一下，默认情况下，`VITE_` 开头的自定义环境变量可以在客户端代码中访问。打包后的 JS 文件用户自己就能下载，数据库密码、模型 API Key 等敏感信息千万别放在这里。

## 接口代理与跨域

### Vite 配置了代理，为什么部署后接口还是访问不了？

`vite.config.js` 里的 `server.proxy` 配置的是 Vite 开发服务器的代理。

```js
export default {
  server: {
    proxy: {
      "/api/": "http://127.0.0.1:18081",
    },
  },
};
```

本地开发时，页面地址为 `http://localhost:5173/`。执行 `fetch("/api/users")`，浏览器请求的是 `http://localhost:5173/api/users`，再由 Vite 转发给 18081 端口上的 Spring Boot 应用。

![浏览器请求 5173，Vite 保留 /api/users 转发到 18081](./images/frontend-backend-deployment/vite-proxy.svg)

浏览器的 Network 面板里只能看到第一条请求。第二条请求由 Vite 发出，部署到 Nginx 上的 `dist` 目录里可没有这个开发服务器。

要让 Nginx 继续转发请求，可以在 `server` 中加上下面这段配置。这里 Nginx 和 Spring Boot 运行在同一台机器上，Spring Boot 监听 `127.0.0.1:18081`。

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:18081;
}
```

**验证代理配置，记得从 Nginx 提供的地址打开页面。** 按上面的配置，`npm run preview` 启动的 Vite 预览服务器默认沿用 `server.proxy`。即使 Nginx 没启动，预览页面也可能查到数据。

本地测试时可以停掉 Vite 的开发和预览服务器，再从 Nginx 监听的地址（本文用的是 `http://127.0.0.1:18080/`）打开页面。对照 Network 里的 Request URL 和后端访问日志，确认 `/api/users` 到了后端。

### Nginx 配了反向代理，为什么浏览器还报跨域错误？

我建议先看一下 Network 面板中这条请求的 **Request URL**。

页面部署在 `https://a.test/`，反向代理也配在 `a.test` 上。如果前端直接请求 `https://b.test/api/users`，即使两个域名指向同一台服务器，也用不上 `a.test` 的代理。

检查一下前端请求方法里的 `baseURL` 和打包时的环境变量。改成请求 `/api/users`，重新打包部署，浏览器访问的就应该是 `https://a.test/api/users`。

项目确实需要浏览器直接访问 `b.test` 的话，再检查[跨域预检请求和 Cookie](./frontend-backend-interaction-interview-questions.md#跨域与登录状态)。

### Nginx 的 proxy_pass 后面加不加斜杠有什么区别？

以 `location /api/` 匹配到的 `/api/orders/21` 为例，不使用变量，也没有其他路径改写规则。

```nginx
# 后端收到 /api/orders/21
proxy_pass http://127.0.0.1:18081;

# 后端收到 /orders/21
proxy_pass http://127.0.0.1:18081/;

# 后端收到 /v1/orders/21
proxy_pass http://127.0.0.1:18081/v1/;
```

![proxy_pass 是否指定 URI 对后端请求路径的影响](./images/frontend-backend-deployment/proxy-prefix.svg)

第一种写法只指定上游服务器地址，原请求路径会传给后端。后两种写法给 [`proxy_pass`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) 指定了 URI，Nginx 会把请求路径中匹配 `location` 的前缀替换掉。**第二种写法多出来的那个 `/` 本身就是一个 URI。**

本地测试用的 Spring Boot 项目中，Controller 上有 `@RequestMapping("/api")`，方法上有 `@GetMapping("/orders/{id}")`。第一种写法能查到数据，换成第二种，后端就返回了 404。

### Nginx 和 Spring Boot 分别部署在两个 Docker 容器中，为什么会报 502？

遇到 `Connection refused`，先看 Nginx 错误日志里连接的地址。两个容器有各自独立的网络命名空间时，Nginx 容器里的 `127.0.0.1` 指向它自己。

同一个 Docker Compose 默认网络里的容器，可以通过服务名和容器端口互相访问。后端服务名为 `backend`，Spring Boot 在容器内监听 `0.0.0.0:8080`，即使端口映射为 `18081:8080`，Nginx 也应该写 `proxy_pass http://backend:8080;`。18081 是映射到宿主机上的端口。

![同一 Compose 网络里的 Nginx 通过 backend:8080 访问 Spring Boot](https://oss.javaguide.cn/github/javaguide/full-stack/compose-backend-address.webp)

不确定两个容器是不是在同一个网络里，可以用 [`docker inspect`](../tools/docker/docker-in-action.md#常见排查命令) 看一下。

## 前端路由与静态资源

### 单页应用为什么从列表点进详情页正常，刷新却报 404？

以使用 History 模式的单页应用为例，`/orders/21` 是订单详情页的地址，`/api/orders/21` 是查询详情的接口地址。

打开 Network 面板，选中 Doc（文档），对比一下这两种操作。

- **从列表页点击详情链接**。前端路由修改浏览器地址栏，切换页面。Doc 里看不到新的文档请求，切换到 Fetch/XHR 能看到查询详情的接口请求。
- **在详情页按刷新键**。浏览器先向服务器请求 `/orders/21` 这个文档。Nginx 按路径找不到对应的文件，又没有配置回退，就会返回 404。

![站内跳转和刷新详情页时，浏览器发出的请求不同](https://oss.javaguide.cn/github/javaguide/full-stack/spa-link-vs-reload.webp)

解决办法是让 Nginx 收到这类页面请求时返回入口文件 `index.html`，浏览器加载并执行 JS 之后，再由前端路由决定展示哪个页面。

用 Hash 模式访问 `https://www.example.com/#/orders/21` 就没有这个问题。`#` 及其后面的内容不会发送给服务器，刷新时请求的文档路径依然是 `/`。

### 部署到子目录后，为什么 JS 和 CSS 文件都报 404？

项目部署在 `/admin/` 下，浏览器却去 `/assets/` 下找文件，先看打包后 `index.html` 中 `script` 的 `src` 和 `link` 的 `href`。使用 Vite 的话，在 `vite.config.js` 中配置公共基础路径。

```js
export default {
  base: "/admin/",
};
```

重新打包之后，原来的 `/assets/index-xxx.js` 就变成了 `/admin/assets/index-xxx.js`。

前端路由的根路径也得改。Vue Router 可以用 `createWebHistory("/admin/")`，React Router 的 `BrowserRouter` 可以设置 `basename="/admin"`。刷新 `/admin/users/1` 时，Nginx 也得能返回 `/admin/index.html`。

注意，`base` 改了，代码里手写的 `fetch("/api/users/1")` 依然请求网站根路径下的 `/api/users/1`。

### Nginx 的 try_files 有什么用？

解决刷新 404 的问题时，大家可能见过下面这段配置。

```nginx
location / {
    try_files $uri /index.html;
}
```

`try_files` 先根据当前请求的 URI 查找文件，找不到就内部重定向到 `/index.html`。浏览器地址栏中的地址不会变。

**如果只配了这一个 `location`，接口和静态文件也可能拿到入口 HTML。** 前端调用 `response.json()` 解析一段以 `<!doctype html>` 开头的内容会报错。请求不存在的 JS 文件拿到 HTML，浏览器加载模块时还可能提示 MIME 类型错误。

项目里另有 `location /api/` 的话，在这两条前缀规则中，`/api/` 匹配的前缀更长，接口请求依然会被转发给后端。

### 如何让 Nginx 区分页面、静态资源和接口请求？

下面的项目部署在网站根路径下，页面只有首页、订单列表和数字订单号的详情页。`/assets/` 下都是文件名带内容哈希的公开静态资源。

这几段配置放在同一个 `server` 中，`root` 已指向打包后的静态文件目录，上层已配置好 MIME 类型。

```nginx
location ^~ /api/ {
    proxy_pass http://127.0.0.1:18081;
}

location ^~ /assets/ {
    try_files $uri =404;
    add_header Cache-Control "public, max-age=31536000, immutable";
}

location ~ ^/(orders(/[0-9]+)?|index\.html)?$ {
    try_files /index.html =404;
    add_header Cache-Control "no-store";
}

location / {
    return 404;
}
```

按 Nginx 的 [`location` 匹配规则](https://nginx.org/en/docs/http/ngx_http_core_module.html#location)，最长的匹配前缀带有 `^~`，就不用再匹配正则表达式了。这里 `/api/` 下的请求交给后端，`/assets/` 下的文件找不到就返回 404。

`/orders/21` 会匹配第三个 `location`。`try_files /index.html =404` 检查的是入口文件本身。只要入口文件存在，即使没有 21 号订单，页面也能拿到 HTML。订单是否存在，还得看 `/api/orders/21` 的响应。

![Nginx 分别处理详情页、详情接口和不存在的 JS 文件](https://oss.javaguide.cn/github/javaguide/full-stack/nginx-route-targets.webp)

这里容易漏掉的是**项目中其他的页面路由**。按上面的配置，刷新 `/users/42` 会走到最后的 `return 404`。要支持登录页、用户列表和数字用户 ID 的详情页，可以把第三个 `location` 换成下面这段。

```nginx
location ~ ^/((orders|users)(/[0-9]+)?|login|index\.html)?$ {
    try_files /index.html =404;
    add_header Cache-Control "no-store";
}
```

网站根目录下的 `favicon.ico` 也需要单独处理，可以加上 `location = /favicon.ico { try_files $uri =404; }`。

这种写法每增加一类页面路由，都得检查 Nginx 配置。页面较多的项目，可以把管理后台统一放到 `/admin/` 下，给这个前缀配置入口回退，静态资源和 API 再单独处理。

### 怎么验证 Nginx 配置？

配置改完之后，先用 `nginx -t` 检查语法，Nginx 还会尝试打开配置中引用的文件。重新加载配置后，我建议大家分别请求**一个详情页、一条能查到数据的接口和一个确定不存在的 JS 文件**。

```bash
curl -i http://127.0.0.1:18080/orders/21
curl -i http://127.0.0.1:18080/api/orders/21
curl -i http://127.0.0.1:18080/assets/missing.js
```

下面是本地用 Nginx 1.28.3 和 Spring Boot 4.1.3 测试的结果。第一种配置保留 API 代理，其他请求用 `try_files $uri $uri/ =404`。第二种只保留 `location /`，找不到文件就回退到首页。第三种按前面的配置分别处理。

| 请求        | 找不到文件就返回 404 | 统一回退到首页 | 分别处理 |
| ----------- | -------------------- | -------------- | -------- |
| 详情页      | 404                  | 200 HTML       | 200 HTML |
| 详情接口    | 200 JSON             | 200 HTML       | 200 JSON |
| 不存在的 JS | 404                  | 200 HTML       | 404      |

第二种配置下，三次请求全都返回了 200，拿到的却是同一份 `index.html`。让 AI 帮忙解决刷新 404 的问题时，记得检查它有没有保留原来的接口代理和静态文件配置。

除了状态码，还要看 `Content-Type` 和响应正文。这里的接口应该返回 `application/json`，正文里的订单号应该是 21。详情页应该拿到 `text/html`，里面引用的 JS 文件也得能正常加载。

**接口返回 HTML 还有一个常见原因，登录失效后请求被重定向到了登录页。** 下面是我在本地模拟登录失效时的请求记录。

![订单接口返回 302，浏览器根据 Location 请求登录页并收到 200](https://oss.javaguide.cn/github/javaguide/full-stack/network-login-redirect.webp)

前端只调用了一次 `fetch("/api/orders/21")`。订单接口返回 302，响应头中的 `Location` 指向 `/login`，返回 200 的是登录页。排查时可以在已登录的浏览器里再试一次，看看请求还会不会重定向。

## 静态资源缓存

### index.html 和 JS、CSS 文件的缓存策略有什么区别？

入口 HTML 的地址固定，发版后内容可能会变。JS、CSS 文件名里通常带有内容哈希，内容变了，文件名也会跟着变。两类文件可以分别设置缓存策略。

| 文件                | Cache-Control                         |
| ------------------- | ------------------------------------- |
| `index.html`        | `no-cache`                            |
| `index-B59bsV6j.js` | `public, max-age=31536000, immutable` |

- **`no-cache` 允许缓存，再次使用之前要先向服务器验证。** 上次响应带有 `ETag: "v1"`，浏览器可以带上 `If-None-Match: "v1"` 发起请求。文件没变，服务器返回 304，浏览器就能复用本地的 HTML。
- 前面的 Nginx 配置用了 **`no-store`**，要求缓存不存储这次响应。浏览器没有本地副本，文件没变也得再下载一遍。

![文件未变时，no-cache 可验证后复用，no-store 需要重新下载](./images/frontend-backend-deployment/html-revalidation.svg)

只是担心发版后浏览器还在用旧的入口 HTML，用 `no-cache` 就可以了。具体可以看一下[强缓存和协商缓存](../cs-basics/network/the-whole-process-of-accessing-web-pages.md#浏览器缓存检查)。

带内容哈希的公开静态文件可以缓存得久一些。这里的 `31536000` 秒就是 365 天，`immutable` 表示在有效期内资源内容不会变。文件名固定、内容可能更新的 `config.js` 就不适合这么配了。

### Nginx 配置了缓存，为什么原来的响应头没了？

默认情况下，只有当前层级没有配置任何 `add_header` 指令时，才会继承上一级的 `add_header` 配置。即使 `server` 中设置的是 `X-Release`，`location` 中只添加了 `Cache-Control`，原来的 `X-Release` 也会丢失。

本地用 Nginx 1.28.3 验证时，我把 `add_header X-Release v1;` 放到公共配置文件里，在 `server` 和设置了缓存的两个 `location` 中分别通过 `include` 引入。入口 HTML 和 JS 文件都拿到了 `X-Release: v1`，各自的缓存策略也保留了下来。Nginx 1.29.3 起还可以用 [`add_header_inherit merge;`](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header_inherit) 合并上下两层的配置。

## 版本发布与回滚

### 为什么滚动发布时，偶尔会有 JS 文件报 404？

滚动发布期间，浏览器有可能从已经更新的节点拿到新版 `index.html`，却去还没更新的节点下载新版 JS 文件。

我在 macOS 上用 Vite 8.4.4 构建了两次，只修改页面显示的版本号 `VITE_RELEASE`。用 Nginx 的两个本地端口模拟两个节点，A 只放 v2，B 只放 v1。分别向两个端口请求两版入口脚本。

| 请求路径                          | A（v2） | B（v1） |
| --------------------------------- | ------- | ------- |
| `/assets/index-B59bsV6j.js`（v1） | 404     | 200     |
| `/assets/index-DUkY022W.js`（v2） | 200     | 404     |

两个节点的入口 HTML 都不动，给它们都补齐新旧两版的静态资源。再发同样的 4 次请求，这次全部返回了 200。

![节点 B 补齐新版静态资源后，来自节点 A 的页面可以正常加载脚本](./images/frontend-backend-deployment/rolling-assets.svg)

所以我建议**先把新版静态资源同步到所有节点，确认能够访问，再逐步切换入口 HTML**。静态资源统一放在对象存储上的话，也要先确认能通过实际的资源地址访问新文件。

### 新版本发布完了，旧版的 JS 文件就可以删了吗？

别急着删。用户一直没关的旧页面，可能在发版后才第一次访问某个按需加载的页面。对应的 JS 文件之前根本没下载过，缓存时间设得再长也没用。

旧版的 JS、CSS 等资源要保留多久，得看用户可能停留多久、需要支持多久的回滚，以及存储成本。

### 前端项目怎么回滚？

如果两版前端只有入口 HTML 和带哈希的静态资源发生了变化，两版资源都还在，就可以直接换回上个版本的入口 HTML。

我在本地先发布 v1，再发布 v2，最后换回 v1 的入口文件。每次切换后，都根据打包时保存的文件清单逐个请求 `assets/` 下的静态文件。

| 操作                | 入口 HTML 引用的 JS | 能正常读取的静态文件数 |
| ------------------- | ------------------- | ---------------------- |
| 发布 v1             | `index-B59bsV6j.js` | 9                      |
| 发布 v2，保留旧资源 | `index-DUkY022W.js` | 10                     |
| 换回 v1 的入口 HTML | `index-B59bsV6j.js` | 10                     |

两个版本的 `assets/` 目录下各有 9 个文件，其中 8 个文件相同，所以一共只有 10 个。

大家可以打开 Network 面板，找到文档请求，看看 Response 里的 `<script src="...">` 引用了哪个文件，再确认浏览器能正常加载它。

**前端回滚不会撤销后端已经处理完的业务操作。** 本地测试时，在 v2 发布后审批了一张订单，保留后端进程和数据，只把入口 HTML 换回 v1。再次请求 `/api/orders/21`，拿到的依然是这条记录。

```json
{ "id": "21", "dept": "A", "status": "approved", "opinion": "同意" }
```

![入口文件回滚到 v1，订单的审批状态仍为 approved](./images/frontend-backend-deployment/entry-rollback.svg)

发布之前，我建议大家用旧页面调一下新接口，检查[接口的向后兼容性](./spring-dto-compatibility.md)。即使旧版静态文件都能正常加载，接口不再返回旧页面用到的字段，页面照样可能显示不全。

<!-- @include: @article-footer.snippet.md -->
