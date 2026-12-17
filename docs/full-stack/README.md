---
title: 后端开发者的全栈开发实战
description: 面向想独立开发页面的后端开发者，按写页面、联调接口、测试、部署和性能排查整理 JavaScript、TypeScript、Vue、React 与前后端协作实践。
category: 全栈开发实战
next:
  text: 后端开发者全栈学习路线
  link: /roadmap/full-stack-roadmap
---

**AI 都能根据接口文档写页面了，后端开发者还要学多少前端？**

如果你想借助 AI 独立做项目，我建议从自己写过的后端接口入手。先看懂页面怎么发请求、怎么处理响应。等 AI 告诉你“代码改好了，测试也通过了”，自己还得知道怎么验证。

比如，你让 AI 给订单列表加个“导出全部”的功能。明明筛选出了 23 条订单，文件里却只有 10 条，**AI 写的测试怎么还通过了？**

打开浏览器的 Network 面板，发现导出请求也带上了列表查询的分页参数 `pageSize=10`。再看测试代码，原来只检查了文件能不能下载。要是逐一核对导出的订单号，漏掉的 13 条订单就能查出来了。

这个系列会带大家动手复现这类问题，对照前端代码、浏览器里的请求记录和后端日志查找原因，再用同一份测试验证 AI 修改前后的代码。讲到前端框架时，同一个例子可以切换 Vue 3 和 React 两种写法，选自己项目里用的那种就行。

想独立做项目，可以从[全栈学习路线](../roadmap/full-stack-roadmap.md)开始。准备后端面试，建议先看[前后端交互常见面试题](./frontend-backend-interaction-interview-questions.md)。

## 写出第一个页面

- [JavaScript 与 TypeScript](./javascript-typescript-for-backend.md) 用 `async/await` 请求用户列表，给响应数据定义类型，再把结果转换成表格需要的格式。
- [Vue 与 React](./vue-react-for-backend.md) 选一个框架练习组件、状态和表单。试试连续切换两次筛选条件，旧请求返回得更晚时，页面显示的是哪次结果？

## 联调接口

- [前后端交互](./frontend-backend-interaction-interview-questions.md) 打开浏览器的 Network 面板，对照请求参数、响应内容和后端日志，排查分页、跨域和登录状态问题。
- [接口兼容](./spring-dto-compatibility.md) 假设要给响应字段改名，想想还没刷新页面的用户能否继续使用旧版表单，以及后端回滚后新版页面会怎样。

## 测试、部署和排查性能问题

- [测试验证](./ai-generated-tests.md) 给筛选条件加一个边界值，检查 AI 生成的测试能不能发现判断条件写错了。
- [项目部署](./frontend-backend-deployment.md) 把页面和接口部署到服务器上，检查接口代理、刷新页面时的 404 和静态资源缓存。
- [性能优化](./frontend-backend-performance.md) 如果接口很快，页面却迟迟没有数据，先看浏览器什么时候发出请求，再检查多个请求有没有串行等待。
