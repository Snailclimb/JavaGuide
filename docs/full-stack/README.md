---
title: 后端开发者的全栈开发实战
description: 面向借助 AI 独立做项目的后端开发者，从 Vue 和 React 的选择，到读懂前端代码、排查联调问题、验证测试效果、部署项目和优化页面性能。
category: 全栈开发实战
---

**AI 都能根据接口文档写页面了，后端开发者还要学多少前端？**

如果主要是和前端同事联调接口，我建议先学会用浏览器的 Network 面板。能对照实际发出的请求、接口返回的数据和后端日志，很多问题自己就能查清楚。

想借助 AI 独立做个项目，还得能看懂它写的代码，知道改动会影响哪些页面，怎么验证功能有没有问题。

还拿不准自己要学到什么程度，可以先看[全栈学习路线](../roadmap/full-stack-roadmap.md)。手头已经有项目的朋友，直接挑感兴趣的文章看就好。

## 技术选型与代码阅读

- [前端技术栈怎么选？](./frontend-stack-selection.md) 结合业务需求、团队经验和维护成本，聊聊 Vue 和 React 怎么选，哪些依赖值得引入。
- [后端开发者需要掌握哪些 JavaScript 和 TypeScript 知识？](./javascript-typescript-for-backend.md) 从批量请求、编辑表单和列表查询入手，看看异步调用、对象赋值和类型检查有哪些容易出错的地方。
- [后端开发者如何看懂 Vue 和 React 项目？](./vue-react-for-backend.md) 从一次筛选发出两条请求查起。同一个功能可以切换 Vue 3 和 React 两种写法，选自己项目里用的那种就行。

## 前后端协作与工程实践

- [前后端交互](./frontend-backend-interaction-interview-questions.md) 打开浏览器的 Network 面板，对照请求参数、响应内容和后端日志，排查分页、跨域和登录状态问题。
- [接口兼容](./spring-dto-compatibility.md) 接口字段改名时，如何兼容旧页面，前后端按什么顺序发布，回滚时要注意什么。

## 测试、部署与性能优化

- [测试验证](./ai-generated-tests.md) 让 AI 补一条回归测试。把它放到修复前的代码上跑一次，看看能不能把原来的 Bug 测出来。
- [项目部署](./frontend-backend-deployment.md) 把页面和接口部署到服务器上，检查接口代理、刷新页面时的 404 和静态资源缓存。
- [性能优化](./frontend-backend-performance.md) 如果接口很快，页面却迟迟没有数据，先看浏览器什么时候发出请求，再检查多个请求有没有串行等待。

## 点了“导出全部”，为什么只导出了当前页？

想动手试试的朋友，可以把这几篇文章连起来看。订单列表筛选出了 23 条订单，每页显示 10 条。翻到第 2 页，点“导出全部”，文件里却只有 10 条，AI 写的测试还通过了。

1. 先弄清楚[导出选中、导出本页和导出全部](./frontend-stack-selection.md#表格支持多选就够了吗)分别应该拿到哪些订单。
2. 在 [Network 里对比列表和导出请求](./frontend-backend-interaction-interview-questions.md#点击导出全部-为什么只导出了第-2-页)，检查导出请求里有没有带上 `page=2&pageSize=10`。
3. 看看 TypeScript 中用 `Omit` 去掉了分页字段，[为什么请求里还有 `page` 和 `pageSize`](./javascript-typescript-for-backend.md#pick-和-omit-可以删除对象中的属性吗)。
4. 从文件里读出订单号，试试[核对订单号的代码](./ai-generated-tests.md#下载了文件-怎么判断文件里的数据是对的)。把最后一条换成其他部门的订单，一共还是 23 条，看看测试能不能发现问题。
