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

前后端分离的项目，前端和后端一定要分开部署吗？Nginx 已经配了反向代理，为什么浏览器还是报跨域错误？

还有一个问题，大家在部署 Vue 或者 React 项目的时候可能遇到过。从列表页点进详情页一切正常，按一下浏览器的刷新按钮，怎么就 404 了呢？

这里整理了一些前后端分离项目部署相关的常见问题。文中的例子用 Vite 打包前端项目，Nginx 提供静态文件并转发接口请求，后端用的是 Spring Boot。

## 前端项目的打包和部署

### 前后端分离一定要分开部署吗？

不一定。前端负责页面展示和交互，后端通过接口提供数据，至于前端打包后的文件放在哪儿，有多种选择。

比如，Spring Boot 默认就可以提供[静态资源](https://docs.spring.io/spring-boot/reference/web/servlet.html#web.servlet.spring-mvc.static-content)。对于一个简单的管理后台，可以把前端打包后的文件放到 `src/main/resources/static/` 目录下，和后端代码一起打成一个 JAR 包。

这样做挺方便，不过只改了一行前端代码，也得重新打包、部署这个 JAR 包。想单独发布前端的话，可以把静态文件交给 Nginx 处理。

### Vue、React 项目部署时需要安装 Node.js 吗？

假设咱们用 Vite 构建的是一个在浏览器中运行的单页应用（Single Page Application，简称 SPA）。项目的 `package.json` 中有这样一段配置。

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

装好依赖之后，执行 `npm run build`，[Vite](https://vite.dev/guide/static-deploy.html) 默认会把构建结果放到 `dist` 目录下。简化一下，目录结构如下。

```text
dist/
├── index.html
└── assets/
    ├── index-B59bsV6j.js
    └── index-CIU-wJRQ.css
```

把 `dist` 目录下的文件连同子目录一起复制到 Nginx 的网站根目录，浏览器就可以下载这些文件并执行 JavaScript 了。**在这种部署方式下，构建项目时需要 Node.js，提供静态文件的服务器上可以不装。**

`npm run dev` 用于本地开发，`npm run preview` 用于在本地预览构建结果，两者都不建议用作生产服务器。假如项目还需要在服务端运行 Node.js 做服务端渲染（SSR），那就另当别论了。

### 修改了服务器上的环境变量，为什么前端请求的还是旧地址？

假设前端项目的 `.env.production` 文件中有这样一行配置。

```text
VITE_API_BASE=https://api.example.com
```

前端通过下面这行代码查询用户信息。

```js
fetch(`${import.meta.env.VITE_API_BASE}/users/1`);
```

用默认的生产模式执行 `vite build`，假设没有其他配置覆盖这个值，打包之后的代码相当于 `fetch("https://api.example.com/users/1")`。

假如打好包之后，又把 Nginx 容器里的 `VITE_API_BASE` 改成了新地址，咱们看看浏览器最后拿到的 JS 文件里写的是什么。

![vite build 把旧地址写进了 JS 文件。部署后只修改 Nginx 容器的环境变量，浏览器仍然请求旧地址](https://oss.javaguide.cn/github/javaguide/full-stack/vite-build-env.webp)

还是 `https://api.example.com/users/1`。**[Vite 环境变量](https://vite.dev/guide/env-and-mode.html)的值在构建时就已经被替换到前端代码中了。** 改了容器的环境变量，之前生成的 JS 文件可不会跟着变。

那测试环境和生产环境的接口地址不一样，就得打两次包吗？

不一定。可以让前端统一请求 `/api/users/1`，由各个环境的反向代理决定转发到哪个后端服务。这样，两个环境就可以用同一份构建结果了。

另外，默认情况下，`VITE_` 开头的自定义环境变量可以在客户端代码中访问。数据库密码、模型 API Key 等敏感信息千万别放在这里，打包后的 JS 文件用户自己就能下载。

## 接口代理与跨域

### Vite 配置了代理，为什么部署后接口还是访问不了？

在本地开发时，可以通过 Vite 的 [`server.proxy`](https://vite.dev/config/server-options.html#server-proxy) 配置代理。比如在 `vite.config.js` 中加上下面的配置。

```js
export default {
  server: {
    proxy: {
      "/api/": "http://127.0.0.1:18081",
    },
  },
};
```

假设前端开发服务器的地址为 `http://localhost:5173`，Spring Boot 监听的是 18081 端口。调用 `fetch("/api/users")` 查询用户列表，打开 Network 面板，怎么只看到一条发往 5173 端口的请求？

![浏览器请求 5173，Vite 保留 /api/users 转发到 18081](./images/frontend-backend-deployment/vite-proxy.svg)

看一下图中两次请求分别是谁发的。浏览器只请求了 `http://localhost:5173/api/users`，接下来访问 `http://127.0.0.1:18081/api/users` 的是 Vite 开发服务器。第二次请求自然不会出现在浏览器的 Network 面板里。

部署到 Nginx 上的时候，咱们只复制了 `dist` 目录下的静态文件。**Vite 开发服务器没跟着过去，谁来转发请求呢？**

可以在 Nginx 的 `server` 中配置反向代理。假设 Nginx 和 Spring Boot 运行在同一台机器上，Spring Boot 监听 `127.0.0.1:18081`。

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:18081;
}
```

这时浏览器只需要访问 Nginx，具体请求交给哪个后端服务处理，由 Nginx 决定。

**AI 改完 Nginx 配置，执行了 `npm run build` 和 `npm run preview`，打开预览页面也查到了用户。能说明配置改对了吗？**

看一下它打开的是哪个地址。按前面 `package.json` 里的写法，`npm run preview` 启动的是 Vite 预览服务器，[预览服务器的代理配置](https://vite.dev/config/preview-options.html#preview-proxy)默认沿用 `server.proxy`。即使 Nginx 压根没启动，照样可能查到用户。

假设 Nginx 监听的是 18080 端口，咱们把 `dist` 部署过去，停掉 Vite 的开发和预览服务器，再从 `http://127.0.0.1:18080/` 打开页面查一次。对照 Network 里的 Request URL 和后端访问日志，看看发往 18080 端口的 `/api/users` 到了后端没有。

### Nginx 配了反向代理，为什么浏览器还报跨域错误？

假设页面地址是 `https://a.test/`，上面的 `location /api/` 也配在了 `a.test` 上。打开 Network 面板，点开查询用户的请求，看看 Headers 里的 **Request URL**。

假如看到的是 `https://b.test/api/users`，浏览器请求的就是 `b.test`。哪怕两个域名指向同一台服务器，给 `a.test` 配的代理也用不上。

这时候，我建议先查一下前端请求方法里的 `baseURL` 和打包时的环境变量。改成请求 `/api/users`，重新打包部署，再查一次。Network 里看到的应该是 `https://a.test/api/users`。至于 Nginx 把请求转发给了谁，得去看 Nginx 和后端的访问日志。

假如项目要求浏览器直接访问 `b.test`，再对照[跨域与登录状态](./frontend-backend-interaction-interview-questions.md#跨域与登录状态)里的例子，检查预检请求和 Cookie。

### Nginx 的 proxy_pass 后面加不加斜杠有什么区别？

假设匹配请求的是 `location /api/`，请求路径为 `/api/orders/21`。不使用变量，也没有其他路径改写规则。大家看看下面三种写法，后端收到的路径分别是什么？

```nginx
# 写法一
proxy_pass http://127.0.0.1:18081;

# 写法二
proxy_pass http://127.0.0.1:18081/;

# 写法三
proxy_pass http://127.0.0.1:18081/v1/;
```

先看下图右边，三种写法里的 `orders/21` 都没变，区别就在它前面的 `/api/` 上。

![请求 /api/orders/21 时，proxy_pass 不指定 URI 会保留 /api/，指定 / 或 /v1/ 则只替换这一前缀](./images/frontend-backend-deployment/proxy-prefix.svg)

第一种写法只指定了上游服务器的地址，原请求路径会传给后端。后两种写法给 [`proxy_pass`](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) 指定了 URI，Nginx 会把请求路径中匹配 `location` 的那一部分替换掉。

第二种写法最容易搞混，多出来的那个 `/` 本身就是一个 URI。把 `/api/` 替换成 `/`，后端收到的就是 `/orders/21`。

本地测试用的 Spring Boot 项目中，Controller 上有 `@RequestMapping("/api")`，方法上有 `@GetMapping("/orders/{id}")`。第一种写法能查到数据，换成第二种就收到了后端返回的 404。假如后端本来就只提供 `/orders/21`，那第二种写法反倒合适。

### Nginx 和 Spring Boot 分别部署在两个 Docker 容器中，为什么会报 502？

假如 Nginx 的错误日志里有 `Connection refused`，先看看它连接的是哪个地址。

两个容器使用各自独立的网络命名空间时，Nginx 容器里的 `127.0.0.1` 指向它自己。Spring Boot 在另一个容器里启动得好好的，Nginx 去自己容器的 18081 端口找它，自然连不上。

假设两个服务加入了同一个 Docker Compose 默认网络，后端服务名为 `backend`，应用在容器内监听 `0.0.0.0:8080`，端口映射为 `18081:8080`。那 Nginx 转发请求的时候，端口该填 18081 还是 8080 呢？

![同一个 Compose 网络里，Nginx 访问 127.0.0.1:18081 找到的是自己，访问 backend:8080 才能连到另一个容器里的 Spring Boot](https://oss.javaguide.cn/github/javaguide/full-stack/compose-backend-address.webp)

18081 是映射到宿主机上的端口。Nginx 通过[服务名和容器端口](https://docs.docker.com/compose/how-tos/networking/)直接访问后端，写成 `proxy_pass http://backend:8080;` 就可以了。不确定两个容器是不是在同一个网络里，可以用 [`docker inspect`](../tools/docker/docker-in-action.md#常见排查命令) 看一下。

## 前端路由与静态资源

### 单页应用为什么从列表点进详情页正常，刷新却报 404？

先区分两个容易混淆的地址。

- `/orders/21` 是页面地址。
- `/api/orders/21` 是查询详情的接口地址。

以 Vue Router 的 [HTML5 模式](https://router.vuejs.org/zh/guide/essentials/history-mode.html)为例。从列表页点击 `RouterLink` 跳转到详情页时，前端路由修改了浏览器地址栏，JavaScript 根据路由参数去查询详情。

你可以在 Network 面板里选中 Doc（文档），再点一次详情链接。这时看不到新加载的 `/orders/21` 文档。换成 Fetch/XHR，就能看到查询详情的接口请求。

**按一下刷新试试。** 这次浏览器得先拿到一个网页。

```http
GET /orders/21 HTTP/1.1
```

假如 Nginx 只按路径查找静态文件，它就会去网站根目录下找 `orders/21`。前端打包后只有一份入口文件 `index.html`，哪有一张订单对应一个 HTML 文件？

![同样是 /orders/21，站内点击由前端路由切换页面，刷新时浏览器要请求文档，Nginx 找不到文件又没有配置回退就会返回 404](https://oss.javaguide.cn/github/javaguide/full-stack/spa-link-vs-reload.webp)

要解决这个问题，需要让 Nginx 在收到这类页面请求时返回 `index.html`，浏览器加载并执行 JS 之后，再由前端路由决定展示哪个页面。

**为什么换成 Hash 模式就没这个问题了？** 假设访问的地址是 `https://www.example.com/#/orders/21`，`#` 及其后面的内容不会发送给服务器。刷新时，服务器收到的文档请求路径依然是 `/`。

### 部署到子目录后，为什么 JS 和 CSS 文件都报 404？

假设网站的后台管理系统部署在 `https://www.example.com/admin/` 下，JS 文件放在 `/admin/assets/` 下。打开首页，浏览器却跑到 `/assets/` 下找文件了。

这种情况先看一下打包后的 `index.html`，检查 `script` 标签的 `src` 和 `link` 标签的 `href`。使用 Vite 的话，可以在 `vite.config.js` 中配置[公共基础路径 `base`](https://vite.dev/guide/build.html#public-base-path)。

```js
export default {
  base: "/admin/",
};
```

重新打包之后，原来的 `/assets/index-xxx.js` 就变成了 `/admin/assets/index-xxx.js`。

如果用到了前端路由，还要核对路由的根路径。比如，Vue Router 可以使用 `createWebHistory("/admin/")`，React Router 的 [`BrowserRouter`](https://reactrouter.com/api/declarative-routers/BrowserRouter#basename) 可以设置 `basename="/admin"`。刷新 `/admin/users/1` 时，Nginx 也得能返回 `/admin/index.html`。

注意，`base` 改了，代码里手写的 `fetch("/api/users/1")` 依然请求网站根路径下的 `/api/users/1`。

### Nginx 的 try_files 有什么用？

很多同学在解决刷新 404 的问题时，都会用到下面这段配置。

```nginx
location / {
    try_files $uri /index.html;
}
```

[`try_files`](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files) 会按顺序检查文件是否存在。这里先根据当前请求的 URI 查找文件，如果找不到，就内部重定向到 `/index.html`。浏览器地址栏中的地址不会变。

**假如只保留上面这一个 `location`，请求 `/api/orders/21` 会怎么样？**

找不到对应的文件，同样返回 `index.html`！前端拿着一段以 `<!doctype html>` 开头的 HTML 去调用 `response.json()`，自然会报错。再请求一个不存在的 JS 文件，服务器还是返回这段 HTML，浏览器加载模块时就可能提示 MIME 类型错误。

如果原来的 `location /api/` 还在，只有这两条前缀规则，`/api/` 匹配的前缀更长，接口请求依然会被转发给后端。看 AI 给出的 Nginx 配置时，别漏看它删掉的那几行。

### 如何让 Nginx 区分页面、静态资源和接口请求？

这里给出一种写法。假设项目部署在网站根路径下，只有首页、订单列表和数字订单号详情这几条页面路由，`/assets/` 下都是带内容哈希的公开静态文件。下面几段放在同一个 `server` 中，`root` 已指向打包后的静态文件目录，上层已配置好 MIME 类型。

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

按 Nginx 的 [`location` 匹配规则](https://nginx.org/en/docs/http/ngx_http_core_module.html#location)，假如匹配到的最长前缀带有 `^~`，就不用再匹配正则表达式了。这里把 `/api/` 交给后端，`/assets/` 下的文件不存在就返回 404。

页面路径用正则表达式匹配。比如，`/orders/21` 会命中第三个 `location`。这里的 `try_files /index.html =404` 会检查入口文件本身是否存在，找不到就返回 404。

拿 21 号订单的详情页、详情接口，再加一个不存在的 JS 文件，对照上面的配置走一遍。这三条请求中，只有一条会转发给后端。

![按示例配置，Nginx 给详情页返回 index.html，把详情接口转给后端，找不到的 JS 文件返回 404](https://oss.javaguide.cn/github/javaguide/full-stack/nginx-route-targets.webp)

**换成用户详情页，刷新 `/users/42` 能拿到入口 HTML 吗？** 按上面的配置，`/users/42` 匹配不到第三个 `location`，会走到最后的 `return 404`。假如项目里还有登录页、用户列表和用户详情页，用户 ID 也是数字，可以把第三个 `location` 换成下面这段。

```nginx
location ~ ^/((orders|users)(/[0-9]+)?|login|index\.html)?$ {
    try_files /index.html =404;
    add_header Cache-Control "no-store";
}
```

这样刷新 `/users/42` 就能拿到入口 HTML，查询用户详情的 `/api/users/42` 仍然由第一个 `location` 转发给后端。

这种写法有个麻烦，每次增加新的页面路由，都得考虑要不要改 Nginx 的配置。页面比较多的项目，可以把管理后台统一放到 `/admin/` 下，给这个前缀配置入口回退，静态资源和 API 再单独处理。

**这段配置能直接复制到自己的项目中吗？** 假如你的网站根目录下还有个 `favicon.ico`，它会匹配到最后的 `return 404`。即使文件还在，网站图标也没了。需要的话可以单独加一条 `location = /favicon.ico { try_files $uri =404; }`。

### 怎么检查 AI 改的 Nginx 配置有没有问题？

配置改完之后，可以先用 [`nginx -t`](https://nginx.org/en/docs/switches.html) 检查语法，Nginx 还会尝试打开配置中引用的文件。检查通过了，实际请求就一定能拿到预期的结果吗？

拿刷新 404 的问题来说。假如只验证“能不能刷新详情页”，把所有找不到的文件都指向首页的配置也能通过。

下面是本地用 Nginx 1.28.3 和 Spring Boot 4.1.3 测试的结果。第一种配置保留了 API 代理，其他请求使用 `try_files $uri $uri/ =404`。第二种只保留了 `location /`，统一回退到首页。第三种把请求分开处理。

| 请求        | 第一种   | 第二种   | 第三种   |
| ----------- | -------- | -------- | -------- |
| 详情页      | 404      | 200 HTML | 200 HTML |
| 详情接口    | 200 JSON | 200 HTML | 200 JSON |
| 不存在的 JS | 404      | 200 HTML | 404      |

对照前面那张图，第三种配置才符合预期。第二种配置三次请求全都返回了 200，拿到的却是同一份 `index.html`。

大家也可以把下面的端口和路径换成自己项目的，选一个详情页、一条能查到数据的接口和一个确定不存在的 JS 文件试试。

```bash
curl -i http://127.0.0.1:18080/orders/21
curl -i http://127.0.0.1:18080/api/orders/21
curl -i http://127.0.0.1:18080/assets/missing.js
```

除了状态码，还要看响应头中的 `Content-Type` 和响应正文。页面应该拿到 `text/html`，里面引用的 JS 文件也得能正常加载。这里的接口应该返回 `application/json`，再核对一下正文里的订单号。

还可以再查一张不存在的订单。访问 `/orders/999`，Nginx 仍然返回 200 和入口 HTML。它只知道这个地址符合详情页的格式。有没有 999 号订单，得看 `/api/orders/999` 的响应。这个例子里，后者返回 404 和 `{"message":"订单不存在"}`。

**接口返回了 HTML，就一定是 Nginx 配错了吗？**

再看一种情况。我在本地模拟了登录失效后的跳转，前端只调用了一次 `fetch("/api/orders/21")`。下图上半部分是 Network 里的请求记录，下半部分是第一条请求的 Headers。返回 200 的是哪一条？

![订单接口返回 302，响应头中的 Location 指向 /login，随后登录页返回 200](https://oss.javaguide.cn/github/javaguide/full-stack/network-login-redirect.webp)

订单接口返回的是 302。顺着响应头里的 `Location: /login` 往上找，第二条请求正好就是 `login`。返回 200 的是登录页，前端拿到的自然也是登录页的 HTML。

所以，排查需要登录才能访问的接口时，建议大家直接在已登录的浏览器里再试一次，看看这次请求还会不会重定向。

## 静态资源缓存

### index.html 和 JS、CSS 文件的缓存策略有什么区别？

大家可以打开一个网站，看看入口 HTML 和它引用的 JS 文件的响应头。下面是两种常见的 [`Cache-Control`](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Reference/Headers/Cache-Control) 配置。

| 文件                | Cache-Control                         |
| ------------------- | ------------------------------------- |
| `index.html`        | `no-cache`                            |
| `index-B59bsV6j.js` | `public, max-age=31536000, immutable` |

入口 HTML 的地址固定，内容却经常会变。**`no-cache` 允许缓存，不过再次使用之前需要先向服务器验证。**

**前面的 Nginx 配置里用的是 `no-store`，这里怎么又用上 `no-cache` 了？**

`no-store` 要求缓存不存储这次响应。假设咱们分别清空缓存，用这两种配置各访问两次 `index.html`。服务器返回了 `ETag: "v1"`，两次访问之间文件没变。再看第二次请求，有什么区别呢？

![文件没变时，使用 no-cache 的浏览器带上 If-None-Match 验证，收到 304 后复用本地 HTML。使用 no-store 时没有保存副本，第二次要重新下载正文](./images/frontend-backend-deployment/html-revalidation.svg)

两种情况下，浏览器都发了请求。区别在于，用 `no-cache` 的这次请求带上了 `If-None-Match: "v1"`。服务器发现文件没变，返回 304，浏览器就能复用本地的 HTML。用 `no-store` 的话，本地没有副本，文件没变也得再下载一遍。

假如只是担心发版后浏览器还在用旧的入口 HTML，用 `no-cache` 就可以了。关于这块的知识，可以看一下[强缓存和协商缓存](../cs-basics/network/the-whole-process-of-accessing-web-pages.md#浏览器缓存检查)。

JS、CSS 文件名里通常会带上内容哈希。文件内容变了，文件名也会跟着变。对于这类公开静态文件，可以把缓存时间设置得长一些。这里的 `31536000` 秒就是 365 天，`immutable` 表示在有效期内资源内容不会变。

如果项目里还有一个文件名固定的 `config.js`，每次发布都可能修改它的内容，就不建议照搬这个配置了。否则服务器上已经改了接口地址，浏览器却还在用缓存里的旧配置。

### Nginx 配置了缓存，为什么原来的响应头没了？

假设 `server` 中有一行 `add_header X-Release v1;`，现在想给 JS 文件加个缓存策略，在 `location` 里又写了一行 `add_header Cache-Control ...;`。

再去请求 JS 文件，`Cache-Control` 有了，`X-Release` 却没了。明明设置的是两个不同的响应头，怎么还会有影响呢？

默认情况下，只有当前层级没有配置任何 [`add_header`](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header) 指令时，才会继承上一级的 `add_header` 配置。

本地用 Nginx 1.28.3 验证时，把 `add_header X-Release v1;` 放到一个公共配置文件里，在 `server` 和设置了缓存的两个 `location` 中分别通过 `include` 引入。重新请求入口 HTML 和 JS 文件，两边都拿到了 `X-Release: v1`，各自的缓存策略也保留了下来。Nginx 1.29.3 起还可以通过 `add_header_inherit merge;` 合并上下两层的配置。

## 版本发布与回滚

### 为什么滚动发布时，偶尔会有 JS 文件报 404？

假设有两台 Nginx 服务器，A 已经发布了新版，B 还在跑旧版。用户从 A 拿到了新版的 `index.html`，接下来请求里面引用的 JS 文件，恰好被转发到了 B。这时候 B 上哪有这个文件呢？

我在 macOS 上用 Vite 8.4.4 构建了两次，只修改了页面显示的版本号 `VITE_RELEASE`。再用 Nginx 的两个本地端口模拟两个节点，各自只放一个版本的文件。直接向两个端口请求两版入口脚本，结果如下。

| 请求路径                          | A（v2） | B（v1） |
| --------------------------------- | ------- | ------- |
| `/assets/index-B59bsV6j.js`（v1） | 404     | 200     |
| `/assets/index-DUkY022W.js`（v2） | 200     | 404     |

看表格右下角的 404，B 上缺少的是 v2 的 JS 文件。咱们先不动两个节点的入口 HTML，给它们都补齐新旧两版的静态资源。

![浏览器从 A 拿到 v2 页面，再向 B 请求 v2 脚本，补齐资源前返回 404，补齐后返回 200](./images/frontend-backend-deployment/rolling-assets.svg)

再发同样的 4 次请求，这次全部返回了 200。

所以，滚动发布的时候，可以**先把新版的静态资源同步到所有节点，确认能够访问，再逐步切换入口 HTML**。静态资源统一放在对象存储上的话，也要先确认新文件能通过实际的资源地址访问。

### 新版本发布完了，旧版的 JS 文件就可以删了吗？

别急着删。比如，你上午打开了网站，一直没关。下午发布新版本之后，第一次点进某个[按需加载的页面](https://vite.dev/guide/build.html#load-error-handling)，旧代码这时才去下载对应的 JS 文件。

**这个文件之前根本没下载过，缓存一年有什么用呢？**

发布的时候如果先清空原来的目录，旧页面请求这个文件就会报 404。保留多久要看用户可能停留多久、要支持多久的回滚，以及存储成本。除了入口 HTML 里直接引用的文件，按需加载的 JS、CSS 等资源也要一起保留。

### 前端项目怎么回滚？

假如前端版本之间只有入口 HTML 和带哈希的静态资源发生了变化，两版资源都还在，就可以直接换回上个版本的入口 HTML。怎么判断回滚成功了呢？在 Network 面板中找到文档请求，看一下 Response 中的 `<script src="...">` 引用了哪个文件，再看浏览器能不能正常加载它。

下面是本地先发布 v1、再发布 v2，最后换回 v1 入口文件的测试结果。每次切换后，都根据打包时保存的文件清单逐个请求 `assets/` 下的静态文件。

| 操作                | 入口 HTML 引用的 JS | 能正常读取的静态文件数 |
| ------------------- | ------------------- | ---------------------- |
| 发布 v1             | `index-B59bsV6j.js` | 9                      |
| 发布 v2，保留旧资源 | `index-DUkY022W.js` | 10                     |
| 换回 v1 的入口 HTML | `index-B59bsV6j.js` | 10                     |

两个版本的 `assets/` 目录下各有 9 个文件，其中 8 个文件相同，所以一共只有 10 个。

**前端回滚了，之前通过新版页面提交的数据也会回滚吗？**

本地测试时，在 v2 发布后调用接口审批了一张测试订单，保留后端进程和数据，只把入口 HTML 换回 v1。再次请求 `/api/orders/21`，拿到的依然是这条记录。

```json
{ "id": "21", "dept": "A", "status": "approved", "opinion": "同意" }
```

![入口 HTML 改回引用 v1 脚本，服务器仍保留两版共 10 个静态文件，21 号订单的审批状态仍为 approved](./images/frontend-backend-deployment/entry-rollback.svg)

前端回滚不会撤销后端已经处理完的审批。假如新版接口还把 `opinion` 改成了别的名字，旧页面只认 `opinion`，即使所有 JS 文件都加载成功，审批意见也可能显示不出来。所以发布之前，我建议大家再用旧页面调一下新接口，检查一下[接口的向后兼容性](./spring-dto-compatibility.md)。

<!-- @include: @article-footer.snippet.md -->
