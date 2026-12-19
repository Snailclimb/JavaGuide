---
title: 后端开发者的全栈开发实战
description: 面向借助 AI 独立做项目的后端开发者，从 Vue 和 React 的选择，到读懂前端代码、排查联调问题、验证测试效果、部署项目和优化页面性能。
category: 全栈开发实战
---

**AI 都能根据接口文档写页面了，后端开发者还要学多少前端？**

比如，你已经用 Spring Boot 写好了订单管理接口，打算让 AI 给它加个管理后台。用 Vue 还是 React？公司已经有一套商品管理系统，有没有必要再起一个前端项目？

好不容易选好了，页面也跑起来了。你让 AI 给订单列表加个“导出全部”的功能。明明筛选出了 23 条订单，文件里却只有 10 条，**AI 写的测试怎么还通过了？**

打开浏览器的 Network 面板，导出请求里带着 `page=2&pageSize=10`，后端按分页参数只查了第 2 页。再看 AI 改过的测试，原来要核对导出的条数，现在文件里有订单就算通过。

这个系列会带大家动手复现这类问题，对照前端代码、浏览器里的请求记录和后端日志查找原因，再用同一份测试验证 AI 修改前后的代码。讲到前端框架时，同一个例子可以切换 Vue 3 和 React 两种写法，选自己项目里用的那种就行。

还拿不准自己要学到什么程度，可以先看[全栈学习路线](../roadmap/full-stack-roadmap.md)。下周就要面试后端岗位，可以直接挑几道[前后端交互常见面试题](./frontend-backend-interaction-interview-questions.md)，结合自己的项目讲讲怎么排查。

## 技术选型与代码阅读

- [前端技术栈怎么选？](./frontend-stack-selection.md) 给订单系统加个管理后台，什么情况下我会用 Vue，什么情况下我更愿意用 React？表格支持跨页勾选，能不能顺便实现“导出全部”？
- [后端开发者需要掌握哪些 JavaScript 和 TypeScript 知识？](./javascript-typescript-for-backend.md) 修改表单还没点“保存”，列表里的数据怎么也变了？类型里去掉了分页参数，发请求时还会带上吗？
- [后端开发者如何看懂 Vue 和 React 项目？](./vue-react-for-backend.md) 只点了一次筛选，后端却收到了两次请求。顺着调用栈找一找，两次请求分别是谁发的？

## 前后端协作与工程实践

- [前后端交互](./frontend-backend-interaction-interview-questions.md) 打开浏览器的 Network 面板，对照请求参数、响应内容和后端日志，排查分页、跨域和登录状态问题。
- [接口兼容](./spring-dto-compatibility.md) 接口把昵称从 `name` 改成 `displayName`，一直没刷新页面的用户还能看到昵称吗？单独回滚前端呢？

## 测试、部署与性能优化

- [测试验证](./ai-generated-tests.md) 让 AI 补一条回归测试。把它放到修复前的代码上跑一次，看看能不能把原来的 Bug 测出来。
- [项目部署](./frontend-backend-deployment.md) 把页面和接口部署到服务器上，检查接口代理、刷新页面时的 404 和静态资源缓存。
- [性能优化](./frontend-backend-performance.md) 如果接口很快，页面却迟迟没有数据，先看浏览器什么时候发出请求，再检查多个请求有没有串行等待。

## 开头的导出问题，怎么自己试一下？

1. 先弄清楚[导出选中、导出本页和导出全部](./frontend-stack-selection.md#表格支持多选就够了吗)分别应该拿到哪些订单。
2. 翻到第 2 页，点“导出全部”，在 [Network 里对比列表和导出请求](./frontend-backend-interaction-interview-questions.md#点击导出全部-为什么只导出了第-2-页)。哪些参数得带上，哪些得去掉？
3. 假如 AI 说已经用 `Omit` 去掉了分页参数，看看[为什么 `page` 和 `pageSize` 还在](./javascript-typescript-for-backend.md#pick-和-omit-可以删除对象中的属性吗)。
4. 从文件里读出订单号，试试[核对订单号的代码](./ai-generated-tests.md#下载了文件-怎么判断文件里的数据是对的)。把最后一条换成其他部门的订单，一共还是 23 条，测试能发现吗？
