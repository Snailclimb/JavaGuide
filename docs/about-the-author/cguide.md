---
title: AI 时代的程序员成长指南：AI 全栈开发、Agent 开发、实战项目、求职指导
description: CGuide 是 JavaGuide 作者小 G 创办的程序员学习平台，提供 Java 后端、AI 全栈开发和 AI Agent 实战教程。AI 模拟面试系统和多 Agent 股票分析两个开源项目均配有源码解析、简历示例和项目面试题。针对校招和社招，CGuide 还提供后端系统设计专栏、简历修改和一对一求职答疑。
category: CGuide
star: 6
prev: false
next: false
---

<!-- markdownlint-disable-next-line MD033 -->
<script setup>
// 随页面加载，避免项目列表和会员卡片在锚点定位后才撑开正文。
import CGuideProjects from "@source/.vuepress/components/CGuideProjects.vue";
import CGuideMembership from "@source/.vuepress/components/CGuideMembership.vue";
</script>

你好，我是小 G。2018 年，我还在读大三，正忙着准备找工作。那时候，我把自己学习 Java 和准备面试过程中整理的笔记开源了出来，也就有了后来的 JavaGuide。

一晃八年过去了，没想到今天，我又有了不少和当年类似的困惑。

AI 发展得实在是太快了。哪些技术值得花时间学习？程序员未来的职业发展会怎么样？除了上班写代码，我们还有哪些机会？

**说实话，我自己也在不断学习和摸索，很多问题我也没有答案。**

我希望能有一个地方，把自己做过的项目、踩过的坑分享出来，也能和大家一起聊聊这些问题。这也是我做 [**CGuide**](https://cguide.cn/) 这个网站的初衷。

[![CGuide｜AI 时代的程序员成长指南，点击或扫码免费试读 AI 全栈开发、Java 实战项目和后端面试专栏](https://oss.javaguide.cn/github/javaguide/about-the-author/cguide-bookshelf-poster-v1.webp)](https://cguide.cn/)

在 CGuide，我主要和大家分享哪些内容呢？

- 🚀 **AI 全栈开发实战**。我一直做后端，前端是我的短板。这次借助 AI，我花了 3 天时间，独立开发并上线了一个[插件推荐网站](https://dshnav.com/)。从梳理需求、画原型，到写前后端代码、测试、部署上线，整个过程我都写进了[《AI 全栈开发实战》](https://cguide.cn/books/dsh-picks/)。
- 🤖 **AI 应用开发**。结合实际项目，聊聊大模型、RAG、Agent、MCP、Skills 等怎么用。比如，怎么让 AI 面试官根据你简历里的项目经历追问？
- 💻 **实战项目**。[AI 模拟面试](../zhuanlan/interview-guide.md)、[RAG 知识库](../zhuanlan/interview-guide.md#知识库)、[多 Agent 股票分析](../zhuanlan/agent-invest.md)、[手写 RPC 框架](../zhuanlan/handwritten-rpc-framework.md)等，都有源码和配套教程。
- 📚 **后端技术**。Java、数据库、中间件、分布式、系统设计这些内容，我也会继续写。
- 🎯 **求职与成长**。从准备面试、选 Offer 到今后的职业发展，都可以聊。大家如果对做自媒体感兴趣，我也很乐意分享自己这些年的经验。简历和提问也是也会亲自回复。

为了让大家在电脑和手机上读长文都舒服，我在 **CGuide 的阅读体验**上花了非常多心思。

![CGuide 电脑端首页书架（左）和带有双侧目录的文章阅读页（右）](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-cguide-desktop-reading.webp)

![CGuide 手机端阅读体验：书架、正文、阅读设置、目录、收藏和阅读足迹](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-cguide-mobile-reading.webp)

::: tip 加入过 JavaGuide 知识星球？

星球已过期也能领，无需续费。[**领取老球友权益**](https://cguide.cn/membership/zsxq/) · [查看到账情况](https://cguide.cn/membership/#star-benefits)

:::

## CGuide 能为你提供什么？

### 实战项目

准备校招或社招，想找个能写进简历的项目？点开下面的卡片就能看到项目介绍和教程目录。我会带你在本地跑通项目，再结合源码讲解核心功能怎么实现、出了问题怎么排查。

<!-- markdownlint-disable-next-line MD033 -->
<CGuideProjects />

AI 模拟面试、多 Agent 股票分析等项目还配有**简历示例和项目面试题**。比如，你在简历里写了“优化了知识库的检索效果”，面试官可能会追问：“你是怎么测的？哪些问题以前搜不到答案，现在能搜到了？”你可以用 AI 模拟面试项目自带的评测题集跑一遍，拿实际结果来回答。

[查看全部项目和专栏](https://cguide.cn/books/)

### 后端面试专栏

[《后端面试系统设计》](https://cguide.cn/books/backend-system-design/)讲了短链、秒杀、消息推送、超时关单等常见面试题。每道题从业务需求讲起，再结合面试官的追问，讨论方案该怎么调整。

![《后端面试系统设计》专栏目录](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-cguide-backend-system-design-toc-v2.webp)

现在的技术面试，纯问八股的已经比较少了，更多的是结合你的项目提问，以及考察系统设计能力。

### 简历修改

我做过 **3 年面试官**，也帮 **13000 多位读者**改过简历。

简历可以先用 AI 润色一遍。**这些年积累的一手面试经验，我觉得 AI 替代不了。**

比如，你写“接口响应时间从 2 秒降到了 200 毫秒”，如果我是面试官，我会接着问你：“怎么定位到瓶颈的？优化前后是在同样的并发量下测的吗？”

![简历修改邮件记录](https://oss.javaguide.cn/github/javaguide/about-the-author/screenshot-cguide-resume-review-inbox.webp)

把简历和目标岗位的要求一起发给我。**每份简历我都会亲自看**，告诉你哪些经历值得展开，哪些写法容易给自己挖坑，面试前还要准备好哪些追问。

![](https://oss.javaguide.cn/xingqiu/image-20220725093504807.png)

### 一对一提问

我在 JavaGuide 知识星球里累计答疑 **10000 多次**，也通过微信和 **5000 多位球友**一对一交流过。

比如，你来问我：“小 G，面了三家公司，每次讲完项目，面试官都要问一句‘那你具体做了什么？’是不是我的项目太普通了，得换一个？”

我会先看看你的项目，帮你分析一下是不是项目太普通。然后，再问问你当时是怎么介绍的。

假设你花了五分钟讲团队的秒杀架构，却没提自己花了两天才解决的积分重复发放问题。

**我会建议你先别换项目，下次面试就讲这个 Bug。** 是消息发了两次，还是同一条消息被消费了两次？你是怎么从日志里看出来的？

![部分星球答疑](https://oss.javaguide.cn/xingqiu/image-20220211223559179.png)

不管是选项目、准备面试，还是纠结选哪个 Offer，都可以把你的情况和顾虑告诉我。**每个问题我都会亲自回复，给出我的建议，也告诉你为什么。**

### 学习交流群与活动

大家可以在群里找伙伴一起做项目，也可以把面试时没答好的问题拿出来，听听其他人会怎么答。想参加什么活动，也欢迎在群里跟我说。

## 如何开通 JavaGuide 会员？

**会员有效期内，CGuide 上的实战项目和技术专栏都可以阅读全文**，包括后续更新和新上线的内容，无需单独购买。

::: tip 老球友请先领权益，再付款

加入过 JavaGuide 知识星球的同学，先[免费领取老球友权益](https://cguide.cn/membership/zsxq/)。等权益到账后，再到会员中心查看专属优惠，决定是否开通或升级会员。

:::

<!-- markdownlint-disable-next-line MD033 -->
<CGuideMembership />

**年度会员和永久会员都可以加我微信领取原知识星球的两本专栏**[《Java 面试指北》](../zhuanlan/java-mian-shi-zhi-bei.md)和[《Java 必读源码系列》](../zhuanlan/source-code-reading.md)。开通后，在会员中心就能看到我的微信，添加时请备注“网站会员”。

## 老球友如何领取权益？

以前我在 [JavaGuide 知识星球](./zhishixingqiu-two-years.md#知识星球和-cguide-有什么区别)里写专栏、分享实战项目，大家也经常在星球里提问、聊面经。不过，很多球友反馈使用体验比较一般。

于是，根据球友的反馈，我把专栏和实战项目陆续搬到了 CGuide，这样阅读和使用体验更好。

**大家支持了我这么多年，我肯定不能因为换了个平台，就让大家之前的支持打了水漂。**

只要加入过星球，哪怕已经过期好几年了，也能免费领取四本专栏的永久阅读权，不用续费。

如果你还在星球里，还可以免费领取网站会员和其他福利。

**老球友权益领取指南和申请入口** <https://cguide.cn/membership/zsxq/>
