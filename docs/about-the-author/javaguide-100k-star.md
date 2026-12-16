---
title: JavaGuide 开源项目 100K Star 了！
description: 2021 年 3 月，JavaGuide 在 GitHub 上有了 10 万 Star。大三准备秋招时整理的几份面试资料，后来有了 207 位贡献者。聊聊我自己答错的面试题和小伙伴们帮忙改过的那些地方。
category: 走近作者
tag:
  - 个人经历
---

2021 年 3 月 21 号凌晨，我刚肝完手头一个项目的前端功能，随手打开了[自己的 GitHub 主页](https://github.com/Snailclimb)。

好家伙！几天没注意，[JavaGuide](https://github.com/Snailclimb/JavaGuide) 这个项目竟然已经 **100K Star** 了！

![GitHub 主页上，JavaGuide 的 Star 数到了 100K](https://oss.javaguide.cn/github/javaguide/1&e=1643644799&token=kIxbL07-8jAj8w1n4s9zv64FuZZNEATmlU_Vm6zD:zANqh9HQEvvLPm6smyrjvjAt-Ik=.png)

你们看下截图右上角的时间，凌晨 0 点 10 分。0 点 12 分，我就跑去发了条朋友圈，“100k。继续加油！”

中午又给大家分享了一下这个消息。有个小伙伴在下面评论了一句。

> 看到推送我以为 guide 哥月薪 100k 了，赶紧进来学学经验。

真要是月薪 100K，我也想找这个 Guide 哥学学经验，哈哈！

![分享 100K Star 消息后，小伙伴们的留言](https://oss.javaguide.cn/github/javaguide/about-the-author/20210323132635635.png)

说起来，我连“Guide 哥”这个称呼都是托了 JavaGuide 的福。我最早写文章用的笔名叫 SnailClimb，后来叫我 Guide 哥的小伙伴越来越多，干脆就把笔名也改成了 Guide。

关注我公众号的很多小伙伴都是通过这个项目认识我的。今天（2021 年 3 月 23 号）趁着午休，跟大家聊聊最早我是怎么折腾起这么个项目的。

## 最早的 JavaGuide 长啥样？

2018 年 5 月 7 号，我还在读大三，准备找 Java 后端开发的工作。Java 学到啥程度就可以出去找工作了？面试官会问些啥？说实话，我自己也挺迷茫的。

那天晚上 9 点 26 分，我在 GitHub 上提交了[第一版 README](https://github.com/Snailclimb/JavaGuide/blob/dca88edf55ca4514599606b441cf85c547a65c97/README.md)。就这么一行。

```markdown
# Java_Guide
```

我数了下，[那天晚上一共提交了 19 次](https://github.com/Snailclimb/JavaGuide/commits/8e8c005011cd6d9ca3bdf6e4d9af29972225a107/)。第二次提交，我新建了个叫“数据结构”的空文件。过了 19 秒，第三次提交又给删了。隔了几分钟，重新建了个 `数据结构.md`。

大家有兴趣的话，可以去看下[当天晚上 11 点多的 JavaGuide](https://github.com/Snailclimb/JavaGuide/tree/8e8c005011cd6d9ca3bdf6e4d9af29972225a107)。当时一共整理了 5 部分内容，Java 基础、数据结构、计算机网络、多线程和 JVM。

说是整理了 5 部分，你点开 `计算机网络.md` 看下，一共就 4 个链接。Java 基础那篇稍微好点，我还把每篇文章都讲了哪些面试题列在了链接下面。第一道题是“重载和重写的区别”，想看答案还得自己点进去找。

6 月 23 号，我在朋友圈里给这个项目打了个广告。当时已经有 270 多个 Star 了，我用的词居然是“目前只有”。大家注意看倒数第二句，找人要个 Star，我还用上了敬语，“最后请您给我个 star！”

![2018 年 6 月，JavaGuide 有了 270 多个 Star](https://oss.javaguide.cn/about-the-author/college-life/the-birth-of-javaguide.jpeg)

那年暑假，我留在学校跟着老师做项目，等项目做得差不多了才开始投简历。我翻了下自己当年写的[秋招总结](https://github.com/Snailclimb/JavaGuide/commit/ecce9b3963018387469ff1854e430855402a67b0)，9 月 6 号投出去第一份简历，10 月 18 号左右才拿到第一个 Offer。

也就是说，我在网上给大家整理了好几个月的 Java 面试题，自己连一份简历都还没投。

## 标了“非常重要”的那道题，我自己答错了

2018 年 8 月 7 号，我往 JavaGuide 里加了一篇文章，叫[《最最最常见的几道 Java 基础知识面试题总结》](https://github.com/Snailclimb/JavaGuide/commit/c73d1edf75128d65a9a1eab70cff10e55909f983)。

第一道题讲的是 Java 中的值传递和引用传递。我特意在标题后面标了个“（非常重要）”，答案一上来就是“首先要明确的是”，然后加粗告诉大家，基本类型是值传递，对象是引用传递。

结果，我自己就搞错了。**Java 中只有值传递。** 把对象作为参数传给方法时，方法拿到的是对象引用的副本。

更搞笑的是，我当时举的例子恰好就能说明这个问题。

```java
StringBuffer str = new StringBuffer("公众号：Java面试通关手册");
```

不知道还有多少小伙伴记得，我的公众号以前就叫“Java 面试通关手册”。

我把 `str` 传给一个方法，在方法里执行了 `str = new StringBuffer("abc")`。这么一改，方法里的 `str` 指向了新对象，外面的 `str` 还指着原来的对象。调用方法前后，我分别打印了一次外面的 `str`，两次输出的都是“公众号：Java面试通关手册”。

这道题没给大家讲明白，倒是给自己的公众号打了两遍广告。

9 月 27 号，我把[这道题的答案重新写了一遍](https://github.com/Snailclimb/JavaGuide/commit/a15058a4258642ee91facae9d1a31af3eb8ab3b7)，补了 3 个例子。

我自己搞明白了，回来把文章改了就行了。这中间一个多月，万一有小伙伴刚好拿这篇文章准备面试，把我加粗的那句话记得牢牢的，面试官一问，照着我的答案一说，这不就坑人了么？

## 给 JavaGuide 提个 Issue 有用吗？

维护 JavaGuide 的过程中，我也被人 diss 过，“md 项目，没啥含金量，给国人丢脸！”

单看 Star 数量，确实没啥好嘚瑟的。教程类的项目受众比较广，大家觉得不错，点个 Star 就相当于收藏了。很多我自己觉得特别牛的框架，可能也就几千个 Star。

JavaGuide 也算是赶上了当时的风口。可能是那会儿国内这类开源项目比较少，有段时间在 GitHub 的 Trending 榜单上经常能看到 JavaGuide。

不过，你要问我把这一堆 Markdown 文件放到 GitHub 上有啥好处，就拿上面那道题来说吧。要是 8 月 7 号晚上就有个小伙伴给我提个 Issue，说“Guide，你这第一道题就写错了”，那该多好！

这个月还真碰到了件类似的事情。JavaGuide 里收录了一篇 MyBatis 面试题，里面有道题问 Dao 接口里的方法能不能重载。原来的答案说得很绝对，“Dao 接口里的方法，是不能重载的”。

3 月 10 号，有个小伙伴在 [Issue #1122](https://github.com/Snailclimb/JavaGuide/issues/1122) 里贴了自己写的代码。同一个接口里，两个方法都叫 `getAllStu`，一个不传参数，一个传学生 ID。两个方法共用 XML 里的一个 `<select>`，传了 ID 就根据 ID 查，没传就查全部。人家跑了一下，都能正常查出来。

我给这个 Issue 打了个 `perfect` 的标签，当天晚上就[把原答案里那句话划掉了](https://github.com/Snailclimb/JavaGuide/commit/aa9cef3a2afdcda65e28db3d966cbee26562f985)，把这位小伙伴的例子补了进去。

过了几天，又有个小伙伴在下面留言，说这个答案只说了一半，还得考虑接口里的 `default` 方法。前一位小伙伴用的是 MyBatis 3.3.0，这位直接翻了 3.5.6 的源码。

我建项目那天就在 README 里写了句“我自己一个人的力量毕竟有限，希望各位有想法的朋友可以提 issue”。差不多一个月之后，JavaGuide 有了[第一个 Issue](https://github.com/Snailclimb/JavaGuide/issues/1)。

我自己提的，标题叫“欢迎大家提建议啊~~~”。

到今天为止，JavaGuide 已经有了 **2933 次提交，207 位贡献者**。

![JavaGuide 的提交记录和 207 位贡献者](https://oss.javaguide.cn/github/javaguide/about-the-author/watermark,type_ZmFuZ3poZW5naGVpdGk,shadow_10,text_aHR0cHM6Ly9ibG9nLmNzZG4ubmV0L3FxXzM0MzM3Mjcy,size_16,color_FFFFFF,t_70.png)

一共收到了 **551 个 Issue、575 个 PR**。所有的 PR 都已经处理了。还有 45 个 Issue 没关，其中 15 个左右我还没抽出时间处理。下面这张图里的第三个，就是刚才聊到的 MyBatis 那个问题。

![GitHub 上还有 45 个 Issue 和 0 个 PR 处于打开状态](https://oss.javaguide.cn/github/javaguide/about-the-author/watermark,type_ZmFuZ3poZW5naGVpdGk,shadow_10,text_aHR0cHM6Ly9ibG9nLmNzZG4ubmV0L3FxXzM0MzM3Mjcy,size_16,color_FFFFFF,t_70-20230309224044850.png)

## 就加个分号也值得提个 PR 吗？

给大家看下我昨天晚上合并的两个 PR。

晚上 11 点多，我合并了 [jaywhen 提的 PR](https://github.com/Snailclimb/JavaGuide/pull/1133)。我在 Java 基础那篇文章里写了段演示泛型擦除的代码，最后一行 `System.out.println(list)` 漏了个分号。整个 PR 就加了这么一个分号。

这行代码是我去年 5 月 25 号提交的。这个分号一漏就漏了快 10 个月。

隔了不到一分钟，我又合并了 [zh-Spike 提的 PR](https://github.com/Snailclimb/JavaGuide/pull/1134)。他把 README 里介绍 Paxos 算法那段话里的 1900 年改成了 1990 年。

我这一不小心，直接给人家提前了 90 年，哈哈！

再往前翻，2018 年 7 月份我合并的[第一个 PR](https://github.com/Snailclimb/JavaGuide/pull/3)，改动也不大。Linux 那篇文章里有两张表格显示不正常，一个小伙伴在两张表格前面各加了个空行，顺带着把表头前面多余的空格删了。

哪怕你就发现文章里有个错别字，也欢迎直接给我提个 PR！要是嫌麻烦，提个 Issue 告诉我哪篇文章的哪句话写错了也行。

当然了，人家花时间帮我找问题，我也得抽时间去处理。刚参加工作那会儿，有天打开 GitHub 一看，人家 14 天前给我提的 PR，我还没处理。这事我自己都在文章里吐槽过。

我个人觉得，想了解一个开源项目维护得怎么样，可以去翻翻它的 Issue 和 PR。大家在用的过程中碰到了哪些问题，有没有人管，最后是怎么解决的，基本上都能看到。

感谢这几年一直给我挑错的各位！**未来几年，我还是会持续完善 JavaGuide。**

还有个事，前天凌晨发完朋友圈，过了一分钟，我又跑到自己朋友圈底下补了句“希望后面能造一个有价值的轮子”。

大家看文章开头那张截图，JavaGuide 下面紧挨着的就是我去年写的 [RPC 框架](https://github.com/Snailclimb/guide-rpc-framework)，1.3K Star。这个轮子我也得接着捣鼓捣鼓了。

## 后记

这篇文章是 2021 年 3 月 23 号午休的时候写的。这次重新整理，顺手点开了上面截图里的[第 2933 次提交](https://github.com/Snailclimb/JavaGuide/commit/ccdea6cf595a194386e609a73e71d0f26463ff58)。前一天晚上 11 点 25 分，我刚合并完那两个 PR 没多久，自己也提交了一次，备注是 `[fix]错别字修复`。

当时 Kafka 那篇文章里有这么一句话，你们看下我多打了几个字。

> 我们手动关闭闭自动提交 offset，每次在真正消费完消息之后之后再自己手动提交 offset。

我把“关闭闭”多出来的那个“闭”删了，就提交了。

后面那个“之后之后”呢？

2021 年 9 月 16 号，[anaer 提了个 PR](https://github.com/Snailclimb/JavaGuide/pull/1401)，帮我删掉了一个“之后”。

就这么一句话，多打了 3 个字，我俩前后花了快半年才给删完，哈哈！
