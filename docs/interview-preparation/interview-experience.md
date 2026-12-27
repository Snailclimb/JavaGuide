---
title: 优质面经汇总
cguideBanner: false
description: 精选 4 篇实习、校招和社招面经。结合美团二面的项目追问、字节教育的项目复盘和一道缓存一致性练习，聊聊怎么用别人的面经准备自己的面试。
category: 面试准备
icon: "mdi:chart-timeline-variant"
head:
  - - meta
    - name: keywords
      content: Java面经,实习面经,校招面经,社招面经,项目面试,面试复盘,Java后端面试,Java面试指北
---

美团一面，面试官跟月色真美聊了不少技术以外的话题，比如喜欢哪位程序员、有什么书值得推荐。到了二面，光是简历上的一个项目，就问了大约 90 分钟。

这是月色真美在[《校招进入飞书的个人经验》](../high-quality-technical-articles/interview/my-personal-experience-in-2021.md)里分享的一段经历。你要是只把这一轮遇到的面试题摘出来，笔记里可能就剩下四个字，**项目深挖**。

那这篇面经还值不值得看？我觉得很值得。你可以把自己的简历拿出来，选一个最熟悉的项目。假设花两分钟介绍完了，面试官对你写的“使用 Redis 缓存商品详情”很感兴趣。接下来，你能跟他聊多久？

## 准备实习、校招和社招，分别推荐看哪些面经？

下面这 4 篇在 JavaGuide 上都可以直接阅读。几位作者求职的时间、岗位各不相同，大家挑跟自己情况接近的看就行。

- **第一次找实习**，推荐[《普通人的春招总结（阿里、腾讯 offer）》](../high-quality-technical-articles/interview/summary-of-spring-recruitment.md)。重点看「项目」那一节，作者把缓存、消息队列和数据库串在了一起。对照自己的项目想想，假如消息发出去了，消费端一直没处理，用户会看到什么？
- **正在准备校招**，可以接着看开头那篇[飞书校招面经](../high-quality-technical-articles/interview/my-personal-experience-in-2021.md)。百度二面时，作者的归并排序写出了错，面试官又出了一道树的广度优先遍历，最后这轮过了。面试中一道题没做出来，后面还有机会。
- **工作几年准备跳槽**，推荐[《一位大龄程序员所经历的面试的历炼和思考》](../high-quality-technical-articles/interview/the-experience-and-thinking-of-an-interview-experienced-by-an-older-programmer.md)。作者面试字节教育时，选了一个近 4 年前做的周期购项目。设计方案他还记得，当初为什么这么设计，已经说不清了。
- **面了几轮，项目总是讲不好**，可以看看[《斩获 20+ 大厂 offer 的面试经验分享》](../high-quality-technical-articles/interview/the-experience-of-get-offer-from-over-20-big-companies.md)。看完项目介绍那部分，再读一遍自己的简历，有几句话换成组里其他人来说也完全成立？

想知道面试官为什么会顺着简历上的某一句话问下去，推荐再读一下[《从面试官和候选者的角度谈如何准备技术初试》](../high-quality-technical-articles/interview/technical-preliminary-preparation.md)。

## 面经里只写了“问了缓存一致性”，怎么拿来练习？

回到开头那行简历。我拿商品改价编了一段模拟面试，大家可以先挡住下面的回答，自己试试。

**商家把商品从 99 元改成 89 元，Redis 里缓存的还是 99 元，怎么办？**

> 我们以 MySQL 里的价格为准。商品详情页允许短时间显示旧价，所以改价事务提交后，删掉商品详情缓存。下次有人访问，缓存没命中，就从 MySQL 读出新价格并写回 Redis。到结算这一步，服务端还要重新核价，金额变了就请用户重新确认。

**缓存删除成功了，为什么过了一会儿，Redis 里又有了 99 元？**

如果你正准备说“删除失败就重试”，留意一下题目里的“删除成功”。除了商家改价，用户打开详情页时，读请求也有机会往缓存里写价格。

假设小王打开详情页，缓存刚好过期。他的请求从 MySQL 查到了 99 元，还没来得及写回 Redis。

![小王先读到 99 元，商家提交新价 89 元并删除缓存，小王的请求随后把 99 元写回 Redis](./images/interview-experience/cache-aside-stale-refill.svg)

就在**查完数据库、写回缓存之前**，商家把价格改成了 89 元，提交了事务，也成功删掉了缓存。等小王的请求接着执行，手里拿的还是刚才查到的 99 元。

你看，**删缓存的时候，那份旧数据还没写进去**。如果允许短时间显示旧价，可以给缓存设置过期时间，限制这次旧价能保留多久。至于为什么结算时还要重新核价，这时也就有了答案。

再把例子换成你的项目。首页推荐、搜索结果、商品详情页里都有价格，你们缓存了哪几份？只删商品详情这一个 key 够不够？想复习具体的读写顺序，可以看[这篇缓存读写策略总结](../database/redis/3-commonly-used-cache-read-and-write-strategies.md)。

## 面试结束，趁还记得追问，把它写下来

如果是我来记上面这道题，我会给自己留这样一条笔记。

> 面试官特意强调删除成功，我当时还在讲失败重试。回去找到商品详情的查询代码，在查完数据库、写缓存之前打个断点，只暂停当前线程。用另一个请求改完价格，再放开断点，看看 Redis 里最后是多少钱。

下次面试前，看到这几行就知道该复习什么了。算法题也一样，合并两个有序数组时漏了末尾的元素，把能复现错误的输入 `[1, 4]` 和 `[2, 3]` 留下来，隔天重写一遍，看看 4 还在不在。

## 更多 Java 后端面经

如果你最近也在准备项目介绍，可以接着读[后端项目面试怎么讲](./backend-project-interview-guide.md)。想看看自己遇到追问能答到哪一步，也可以先做一遍[常见面试题自测](./self-test-of-common-interview-questions.md)。

我在[《Java 面试指北》](../zhuanlan/java-mian-shi-zhi-bei.md)的「面经篇」里整理了 **30 多篇 Java 后端面经**，校招、社招都有，还附上了对应的复习资料。读到同一个技术点在不同轮次被问了好几次，可以把几位面试官的追问放在一起，试着用自己做过的项目答一遍。

![《Java 面试指北》面经篇目录](https://oss.javaguide.cn/githubjuejinjihua/thinkimage-20220612185810480.png)

<!-- @include: @original-column.snippet.md -->
