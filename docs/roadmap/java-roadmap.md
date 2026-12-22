---
title: Java 后端学习路线（2026 最新版）
description: 面向初学者和准备面试的 Java 后端开发者，介绍 Java 基础、数据库、常用框架和开发工具的学习顺序，推荐并发、JVM、分布式和微服务等进阶学习资料。
category: 学习路线
head:
  - - meta
    - name: keywords
      content: Java学习路线,Java后端学习路线,2026Java学习路线,Java后端,Java面试,Spring Boot,MySQL,Redis,JVM,Java并发,分布式,微服务,AI应用开发
---

<!-- markdownlint-configure-file { "MD033": { "allowed_elements": ["span"] } } -->

这篇文章按知识点整理了我推荐的 Java 后端学习资料，包括书籍、视频教程以及 JavaGuide 里对应的文章和面试题。

## Java 后端学习路线概览

如果你是零基础，我建议先学 [Java 基础和集合](#java-基础)，接着学 [MySQL](#mysql) 和 JDBC，再学 [Spring Boot](#常用框架) 和 [MyBatis](#mybatis)。**不用等到学完并发和 JVM 才开始做项目。**

[IDEA](#idea)、[Git](#git)、[Maven](#maven) 这些工具平时写代码就会用到，边用边学就行。等到要部署项目了，再花点时间熟悉 [Linux](#linux) 和 [Docker](#docker)。

已经做过项目、准备找工作的朋友，建议重点复习 [Java 并发](./java-roadmap.md#java-并发-进阶)、[JVM](./java-roadmap.md#jvm-进阶)、MySQL 索引和事务、[Redis](#redis)。至于微服务、消息队列、分库分表，结合项目和目标岗位的要求选着学就好。

下面这张图整理了 Java 后端开发涉及的主要知识点，可以用来查漏补缺。

![Java 后端学习路线概览](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/java-learning-route-2024.png)

在 **JavaGuide** 公众号后台回复“**学习路线**”，可以获取原图和 PDF 版本。

![JavaGuide 官方公众号](https://oss.javaguide.cn/github/javaguide/gongzhonghaoxuanchuan.png)

网络、操作系统、数据结构和算法也要抽时间学，可以配合项目里遇到的问题看[计算机基础书籍推荐](../books/cs-basics.md)。关于学习方法和技术成长，我另外推荐几篇文章。

- [程序员如何快速学习新技术](../high-quality-technical-articles/advanced-programmer/programmer-quickly-learn-new-technology.md)
- [程序员的技术成长战略](../high-quality-technical-articles/advanced-programmer/the-growth-strategy-of-the-technological-giant.md)
- [给想成长为高级别开发同学的七条建议](../high-quality-technical-articles/advanced-programmer/seven-tips-for-becoming-an-advanced-programmer.md)

<span id="已经淘汰的-java-技术"></span>

## 旧教程里的哪些内容可以跳过？

翻到一套几年前的 Java 教程，前半部分讲集合、异常，后半部分要花好几天学 JSP、Struts。还有必要从头跟到尾吗？

如果你的目标是写 Spring Boot 后端接口，我建议这样取舍。

- 学 **Java Web** 时，保留 HTTP 和 [Servlet](#servlet) 相关的内容，页面用 JSP 怎么写、Struts 怎么配，等维护这类项目时再补。学习构建工具也一样，先选 Maven 或 Gradle，暂时用不上 Ant 就跳过。
- 做**企业应用**，先用 Spring 管理对象和事务，学会设计和调用 HTTP 接口。遇到需要对接的系统，再按它的要求了解 EJB、SOAP、JAX-WS 或 RMI。
- Swing、JavaFX 用来做**桌面应用**，和这条后端路线关系不大。旧书里用 Java Applet 写浏览器小程序的例子也可以直接跳过。

我在[已经淘汰的 Java 技术，不要再学了！](../about-the-author/deprecated-java-technologies.md)里也聊过这个话题。如果你接手的项目还在用其中某项技术，能看懂现有代码、定位问题，当然就值得花时间学。

## 面试题自测

学完一块知识，可以挑几道对应的面试题，试着用自己的话讲一遍。比如，学完集合后，能不能解释清楚 `HashSet` 是怎么判断两个对象是否重复的？

各节都附了相关的学习资料。想集中复习的话，我还整理了一份 [Java 后端学习路线配套高频面试题集](https://t.zsxq.com/0eM78gbAr)（[JavaGuide 知识星球](https://javaguide.cn/about-the-author/zhishixingqiu-two-years.html)专属）。

## Java 核心

### Java 基础

如果你之前没有学习过编程的话，我建议你可以看看视频教程。像尚硅谷的 [《Java 基础教程系列》](https://www.bilibili.com/video/BV1PY411e7J6/)和韩顺平老师的[《零基础 30 天学会 Java》](https://www.bilibili.com/video/BV1fh411y7R8)就很不错。

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210409143842888.png)

👉我整理了尚硅谷最新的 Java 后端学习系列完整的视频教程&资料，喜欢看视频的朋友可以点此链接下载： [【最新整理】尚硅谷 Java 后端全套教程 & 实战项目](https://mp.weixin.qq.com/s/jkZthmOSDgTF1PrCeNus_A)（推荐）。

![](https://oss.javaguide.cn/github/javaguide/books/88714e9becd0485aae247772b6ed9949.png)

看视频的同时，配套一本好书也是非常有作用的。

优秀的 Java 基础书籍非常多，我这里只推荐 3 本。

**1、《Head First Java》**

![《Head First Java》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424103035793.png)

《Head First Java》这本书的内容很轻松有趣，可以说是我学习编程初期最喜欢的几本书之一了。同时，这本书也是我的 Java 启蒙书籍。我在学习 Java 的初期多亏了这本书的帮助，自己才算是跨进 Java 语言的大门。我在 Java 这块能够坚持下来，这本书有很大的功劳。我身边的很多朋友学习 Java 初期都是看的这本书。

有很多小伙伴就会问了：**这本书适不适合编程新手阅读呢？**

我个人觉得这本书还是挺适合编程新手阅读的，毕竟是 “Head First” 系列。

**2、《Java 核心技术卷 1+卷 2》**

![《Java 核心技术卷 1》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424101217849.png)

《Java 核心技术卷 1+卷 2》这两本书的内容很多，全看的话比较费时间，比较适合当工作书。我当时在大学的时候就买了两本放在寝室，没事的时候就翻翻。个人建议有点 Java 基础之后再读这两本，介绍的还是比较深入和全面的。

**3、《Java 编程的逻辑》**

《Java 编程的逻辑》是一本非常低调的好书，相比于入门书来说，内容更有深度。适合初学者，同时也适合大家拿来复习 Java 基础知识。这篇文章中有这本书的阅读建议：[八股文骚套路之 Java 基础](https://mp.weixin.qq.com/s/UceEYGWM9qq9WvntV7y-Aw) 。

![《Java编程的逻辑》](https://oss.javaguide.cn/github/javaguide/books/image-20230721153650488.png)

Java 基础部分，除了语法和面向对象，建议大家多花点时间在异常、泛型和集合上。尤其是集合，平时写代码经常要在 `List`、`Set`、`Map` 之间做选择。先把常用方法和各自适用的场景搞清楚，等用熟了再去看源码。

上面几本书选一本适合自己的就行。有一定编码经验后，再翻翻《Effective Java》和《重构》。复习时可以配合下面这几篇文章。

- **Java 基础**：

  - [Java 基础常见面试题总结(上)](https://javaguide.cn/java/basis/java-basic-questions-01.html)（Java 语言的基本概念、语法、数据类型、变量、方法等）

  - [Java 基础常见面试题总结(中)](https://javaguide.cn/java/basis/java-basic-questions-02.html)（面向对象基础、字符串、对象的比较与拷贝等）

  - [Java 基础常见面试题总结（下）](https://javaguide.cn/java/basis/java-basic-questions-03.html)（异常、泛型、反射、SPI、序列化、注解等）

- **Java 集合**：

  - [Java 集合常见面试题总结（上）](https://javaguide.cn/java/collection/java-collection-questions-01.html)（Java 集合基础、`ArrayList`、`LinkedList`、`HashSet`、`ArrayDeque`、`PriorityQueue`、`BlockingQueue` 等）
  - [Java 集合常见面试题总结（下）](https://javaguide.cn/java/collection/java-collection-questions-02.html)（ `HashMap`、`ConcurrentHashMap` 等）

### Java 并发（进阶）

刚学完 Java 基础，先了解进程和线程的区别、什么是共享变量就行。等你写过接口，再回头学线程安全、锁、线程池和并发集合。

比如，`ConcurrentHashMap` 是线程安全的。先用 `containsKey()` 判断一个键是否存在，不存在就调用 `put()`，这两步合在一起还能保证原子性吗？可以对照 `putIfAbsent()` 的用法想一想。

Java 并发书籍的话，挺多写的还不错的，比如《实战 Java 高并发程序设计》、《Java 并发编程之美》、《Java 并发实现原理：JDK 源码剖析》。

![《实战 Java 高并发程序设计》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424112554830.png)

![《Java 并发编程之美》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424112413660.png)

![《Java 并发实现原理：JDK 源码剖析》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/0b1b046af81f4c94a03e292e66dd6f7d.png)

这几本书选一本认真读就行，遇到不懂的地方再对照其他资料看。

视频的话，还是推荐尚硅谷周阳老师讲的：[Java 并发编程视频教程](https://www.bilibili.com/video/BV1ar4y1x727/)。

👉我整理了尚硅谷最新的 Java 后端学习系列完整的视频教程&资料，喜欢看视频的朋友可以点此链接下载： [【最新整理】尚硅谷 Java 后端全套教程 & 实战项目](https://mp.weixin.qq.com/s/jkZthmOSDgTF1PrCeNus_A)（推荐）。

![](https://oss.javaguide.cn/github/javaguide/books/88714e9becd0485aae247772b6ed9949.png)

学习的过程中，强烈建议配合上我总结的常见问题和重要知识点：

- [Java并发常见面试题总结（上）](https://javaguide.cn/java/concurrent/java-concurrent-questions-01.html)（多线程基础知识，例如线程和进程的概念、死锁）
- [Java并发常见面试题总结（中）](https://javaguide.cn/java/concurrent/java-concurrent-questions-02.html)（各种锁，例如乐观锁和悲观锁、`synchronized`关键字、`ReentrantLock`）
- [Java并发常见面试题总结（下）](https://javaguide.cn/java/concurrent/java-concurrent-questions-03.html)(`ThreadLocal`、线程池、`Future`、AQS、虚拟线程等)

### JVM（进阶）

JVM 可以放到学完常用框架之后。先搞清楚对象分配在哪里、什么时候能被回收、类是怎么加载的，再学排查问题用得到的工具。

比如，批量导出数据时，程序报了 `OutOfMemoryError: Java heap space`。可以在本地把一次性加载全部记录改成分批读取、分批写出，比较两种写法的堆内存占用。带着这个问题再去看对象的生命周期和垃圾回收，会更有体会。

书籍的话，《深入理解 Java 虚拟机》 这本书是首先要推荐的。

![《深入理解 Java 虚拟机》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/20210710104655705.png)

这本书就一句话形容：**国产书籍中的战斗机，实实在在的优秀！** （真心希望国内能有更多这样的优质书籍出现！加油！💪）

这本书的第三版已经出来挺久了，新增了很多不错的内容比如 ZGC 等新一代 GC 的原理剖析。

不论是你面试还是你想要在 Java 领域学习的更深，你都离不开这本书籍。这本书不光要看，你还要多看几遍，里面都是干货。这本书里面还有一些需要自己实践的东西，我建议你也跟着实践一下。

类似的书籍还有 《实战 Java 虚拟机》、《虚拟机设计与实现:以 JVM 为例》，这两本都是非常不错的！

![《实战 Java 虚拟机》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424113158144.png)

![《虚拟机设计与实现:以 JVM 为例》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424113210153.png)

如果你对实战比较感兴趣，想要自己动手写一个简易的 JVM 的话，可以看看 《自己动手写 Java 虚拟机》 这本书。

![《自己动手写 Java 虚拟机》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424113445246.png)

书中的代码是基于 Go 语言实现的，搞懂了原理之后，你可以使用 Java 语言模仿着写一个，也算是练练手！ 如果你当前没有能力独立使用 Java 语言模仿着写一个的话，你也可以在网上找到很多基于 Java 语言版本的实现，比如[《zachaxy 的手写 JVM 系列》](https://zachaxy.github.io/tags/JVM/)。

另外，R 大在豆瓣发的[《从表到里学习 JVM 实现》](https://www.douban.com/doulist/2545443/)这篇文章中也推荐了很多不错的 JVM 相关的书籍，推荐小伙伴们去看看。

视频的话，尚硅谷的宋红康老师讲的[《JVM 全套教程》](https://www.bilibili.com/video/BV1PJ411n7xZ)内容非常硬，一共有接近 400 小节（对应的浓缩精华版：[《尚硅谷 JVM 精讲与 GC 调优教程》](https://www.bilibili.com/video/BV1Dz4y1A7FB/)）。

课程的内容分为 3 部分：

1. 《内存与垃圾回收篇》
2. 《字节码与类的加载篇》
3. 《性能监控与调优篇》

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210409181534319.png)

👉我整理了尚硅谷最新的 Java 后端学习系列完整的视频教程&资料，喜欢看视频的朋友可以点此链接下载： [【最新整理】尚硅谷 Java 后端全套教程 & 实战项目](https://mp.weixin.qq.com/s/jkZthmOSDgTF1PrCeNus_A)（推荐）。

![](https://oss.javaguide.cn/github/javaguide/books/88714e9becd0485aae247772b6ed9949.png)

学习的过程中，强烈建议配合上我总结的常见问题和重要知识点：

- [Java 内存区域详解（重点）](https://javaguide.cn/java/jvm/memory-area.html)
- [JVM 垃圾回收详解（重点）](https://javaguide.cn/java/jvm/jvm-garbage-collection.html)
- [类文件结构详解](https://javaguide.cn/java/jvm/class-file-structure.html)
- [类加载过程详解](https://javaguide.cn/java/jvm/class-loading-process.html)
- [类加载器详解（重点）](https://javaguide.cn/java/jvm/classloader.html)

## 数据库

<span id="基础-可选"></span>

### 数据库系统原理（可选）

表、主键、索引、事务这些概念，学 MySQL 时就会用到。想先动手的朋友，可以直接看[下一节](#mysql)，遇到问题再翻教材。

书籍的话，强烈推荐《数据库系统概念》，这本书涵盖了数据库系统的全套概念，知识体系清晰，是学习数据库系统非常经典的教材！不是参考书！

![](https://oss.javaguide.cn/github/javaguide/booksimage-20220409150441742.png)

如果你觉得书籍比较枯燥，自己坚持不下来的话，我推荐你可以先看看一些不错的视频。就比如北京师范大学的[《数据库系统原理》](https://www.icourse163.org/course/BNU-1002842007)这个就很不错。

这个课程的老师讲的非常详细，而且每一小节的作业设计的也与所讲知识很贴合，后面还有很多配套实验。

![](https://oss.javaguide.cn/github/javaguide/books/up-e113c726a41874ef5fb19f7ac14e38e16ce.png)

如果你比较喜欢动手，对于理论知识比较抵触的话，我推荐你看看[《如何开发一个简单的数据库》](https://cstack.github.io/db_tutorial/) ，这个 project 会手把手教你编写一个简单的数据库。

![](https://oss.javaguide.cn/github/javaguide/books/up-11de8cb239aa7201cc8d78fa28928b9ec7d.png)

### MySQL

初学时先选一种关系型数据库就好。下面我用 MySQL 举例，如果你手头的项目用的是 PostgreSQL，直接拿它练习也可以。

MySQL 入门可以找一些视频看看，比如黑马的[《MySQL 数据库入门到精通》](https://www.bilibili.com/video/BV1Kr4y1i7ru/)。看视频的过程中，可以配套一本 MySQL 入门类的书籍比如[《MySQL 必知必会》](https://book.douban.com/subject/3354490/)。

入门先掌握[常用 SQL 语法](../database/sql/sql-syntax-summary.md)，会建表、增删改查、多表连接和分组统计。主键、外键、唯一约束分别有什么用，事务怎么提交和回滚，最好自己在数据库里操作几次。

学 MyBatis 之前，建议先用 JDBC 写一次数据库查询。用 Maven 引入 MySQL 驱动，获取连接，用 [`PreparedStatement`](https://docs.oracle.com/javase/tutorial/jdbc/basics/prepared.html) 传参并执行 SQL，再把查询结果转成 Java 对象。这样学 MyBatis 的时候，就知道框架替你做了哪些事情。

视图、存储过程、游标和触发器可以等项目用到时再学。准备面试的话，建议多花些时间看索引和事务，学会用 [`EXPLAIN` 看执行计划](../database/mysql/mysql-query-execution-plan.md)。

更进一步的话，可以找一些优秀的书籍来学习底层原理和性能优化，比如[《高性能 MySQL》](https://book.douban.com/subject/23008813/)和[《MySQL 技术内幕》](https://book.douban.com/subject/24708143/)。

![](https://oss.javaguide.cn/github/javaguide/books/up-3d31e762933f9e50cc7170b2ebd8433917b.png)

另外，强推一波 [《MySQL 是怎样运行的》](https://book.douban.com/subject/35231266/) 这本书，内容很适合拿来准备面试。讲的很细节，但又不枯燥，内容非常良心！

![](https://oss.javaguide.cn/github/javaguide/csdn/20210703120643370.png)

复习 MySQL 时，我建议重点看下面这几项。

1. 索引的代价、B 树和 B+ 树、聚簇索引和二级索引、覆盖索引
2. 事务的 ACID 特性、并发事务可能出现的问题、事务隔离级别
3. InnoDB 的多版本并发控制（MVCC）
4. 记录锁、间隙锁和临键锁的作用

学习的过程中，强烈建议配合上我总结的常见问题和重要知识点：

- [MySQL 常见面试题总结](https://javaguide.cn/database/mysql/mysql-questions-01.html)（MySQL 基础、存储引擎、事务、索引、锁、性能优化等）
- [MySQL 索引详解](https://javaguide.cn/database/mysql/mysql-index.html)
- [MySQL 三大日志(binlog、redo log 和 undo log)详解](https://javaguide.cn/database/mysql/mysql-logs.html)
- [MySQL 事务隔离级别详解](https://javaguide.cn/database/mysql/transaction-isolation-level.html)
- [InnoDB 存储引擎对 MVCC 的实现](https://javaguide.cn/database/mysql/innodb-implementation-of-mvcc.html)
- [SQL 语句在 MySQL 中的执行过程](https://javaguide.cn/database/mysql/how-sql-executed-in-mysql.html)

### PostgreSQL（可选）

和 MySQL 一样，PostgreSQL 也是开源免费且功能强大的关系型数据库。PostgreSQL 的 Slogan 是“**世界上最先进的开源关系型数据库**” 。

![](https://oss.javaguide.cn/github/javaguide/books/image-20220702144954370.png)

学过 MySQL 的朋友，可以把自己写过的建表和查询语句放到 PostgreSQL 里试试。看看自增主键怎么定义，同一条查询的执行计划又有什么不同。查语法时，建议在 [PostgreSQL 官方文档](https://www.postgresql.org/docs/)里选择和项目对应的版本，书籍可以看[数据库书籍推荐](../books/database.md#postgresql)。

### Redis

第一次学 Redis，先熟悉常用数据类型和命令，再结合项目学缓存。建议重点搞清楚三个问题。哪些数据适合缓存？缓存的过期时间怎么定？数据库里的数据更新了，怎样避免一直读到旧数据？

视频可以看 GeekHour 的[《一小时 Redis 教程》](https://www.bilibili.com/video/BV1Jj411D7oG/)和尚硅谷的[《Redis 7 系列教程》](https://www.bilibili.com/video/BV13R4y1v7sP/)。前者适合快速入门，后者讲得更细。

想了解数据结构和底层实现，可以看[《Redis 设计与实现》](https://book.douban.com/subject/25900156/)和《Redis 核心原理与实践》。更喜欢结合应用场景练习的话，可以看看[《Redis 实战》](https://book.douban.com/subject/26612779/)。这些书出版都有一段时间了，命令的具体用法记得对照 [Redis 命令文档](https://redis.io/docs/latest/commands/)核实。

![Redis 参考书](https://oss.javaguide.cn/github/javaguide/books/redis-books.png)

付费专栏的话，推荐一个极客时间的[《Redis 核心技术与实战》](https://time.geekbang.org/column/intro/100056701?utm_campaign=geektime_search&utm_content=geektime_search&utm_medium=geektime_search&utm_source=geektime_search&utm_term=geektime_search)，虽然未涉及到太多新版 Redis 的内容，但胜在内容全面且清晰易懂。我当时看这个专栏确实学了不少东西，尤其是评论区有很多大佬的精彩的评论。

学习的过程中，强烈建议配合上我总结的常见问题和重要知识点：

- [缓存基础常见面试题总结](https://javaguide.cn/database/redis/cache-basics.html)
- [Redis 常见面试题总结（上）](../database/redis/redis-questions-01.md)
- [Redis 常见面试题总结（下）](../database/redis/redis-questions-02.md)
- [Redis 5 种基本数据类型详解](https://javaguide.cn/database/redis/redis-data-structures-01.html)
- [Redis 3 种特殊数据类型详解](https://javaguide.cn/database/redis/redis-data-structures-02.html)
- [Redis 持久化机制详解](https://javaguide.cn/database/redis/redis-persistence.html)
- [Redis 内存碎片详解](https://javaguide.cn/database/redis/redis-memory-fragmentation.html)

### MongoDB（可选）

MongoDB 作为 Java 后端开发来说，是可选择性学习的，用的不多，面试一般也不会问，除非你的项目用到了 MongoDB 。

这里就不推荐视频或者书籍了，推荐两篇我写的文章：

- [MongoDB 常见面试题总结（上）](https://javaguide.cn/database/mongodb/mongodb-questions-01.html)
- [MongoDB 常见面试题总结（下）](https://javaguide.cn/database/mongodb/mongodb-questions-02.html)

## 常用开发工具

这些工具可以边写代码边学。写第一个程序就用 IDEA 调试，用 Git 保存改动。需要引入第三方依赖时学 Maven，部署服务时再学 Docker。如果你打算把练习放到 GitHub 上，可以看看 [GitHub 使用技巧](../tools/git/github-tips.md)。

### IDEA

我个人比较喜欢用 IntelliJ IDEA。初学先掌握运行程序、打断点、单步执行和查看变量。遇到一段看不懂的代码，可以打个断点，跟着程序一步一步看变量的值是怎么变的。

具体操作可以查 [IntelliJ IDEA 官方中文文档](https://www.jetbrains.com/zh-cn/help/idea/getting-started.html)。另外，我还创建了一个 [IDEA 高效使用指南](https://idea.javaguide.cn/)网站，主要分享下面这些内容。

- IDEA 使用技巧
- IDEA 必备插件
- IDEA 插件开发入门
- 使用 IDEA 进行重构的小技巧
- 使用 IDEA 进行源码阅读的技巧

![IDEA 高效使用指南网站首页](https://oss.javaguide.cn/github/awesome-idea-tutorial/awesome-idea-tutorial-website-homepage%20%20%20%20%20%20.png)

### Maven

入门 Maven，先学会在 `pom.xml` 中引入依赖，再试着脱离 IDE，进入项目根目录用 `mvn test` 跑测试、用 `mvn package` 打包。项目自带 [Maven Wrapper](https://maven.apache.org/tools/wrapper/) 的话，也可以用 `./mvnw`（Windows 下用 `mvnw.cmd`）代替 `mvn`。

- [Maven 核心概念总结](https://javaguide.cn/tools/maven/maven-core-concepts.html)
- [Maven 最佳实践](https://javaguide.cn/tools/maven/maven-best-practices.html)
- [四十五图，一万五千字！一文让你走出迷雾玩转 Maven！](https://juejin.cn/post/7238823745828405308)

学完之后，务必要搞懂下面这些问题（初学者搞懂前两个问题即可）：

1. Maven 项目如何创建？如何引入依赖？
2. Maven 依赖冲突如何解决？
3. Maven 多模块项目的构建、运行、打包如何做？
4. Maven 私服如何搭建？

### Git

每完成一个小功能，就用 `git diff` 看看改了什么，确认好要提交的文件再提交。接着学会创建分支、合并分支和解决冲突。

学习 Git 的话，强烈推荐给大家一个可以交互式学习 Git 的网站 [Learn Git Branching](https://learngitbranching.js.org/ "Learn Git Branching")。效果真的非常非常棒，通过游戏的方式让你学习 Git 的常见操作。

整个教程分为很多关，每一关都有非常详细的指导，还会有详细的动图展示结果。并且，你做错了之后还可以使用 `reset` 命令从头开始。

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210423182350378.png)

如果你实在不知道答案的话，还可以使用 `show solution` 命令查看答案。

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210423181725451.png)

这种即时反馈的学习让过程变得有趣！真心感谢这个网站的作者，太爱了！

另外，你可以看看这篇 [Git 极简入门](https://javaguide.cn/tools/git/git-intro.html) ，像版本控制和 Git 的相关概念、Git 常见操作这篇文章都有介绍到。

如果想要详细了解 Git 的话，可以看看[《Pro Git》](https://git-scm.com/book/zh/v2 "《Pro Git》")这本书，介绍的非常全面，免费，支持阅读，并且有中文版！

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210423183640734.png)

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210423183749743.png)

这是这本书的另外一个在线阅读地址：<https://git-scm.com/book/zh/v2>。

如果你比较喜欢看视频教程的话，可以看看极客时间的[《玩转 Git 三剑客》](http://gk.link/a/10qcT)，课程的作者是携程代码平台负责人苏玲，讲的挺不错的！

### Docker

第一次用 Docker，可以先只启动一个 MySQL 容器，Java 程序仍然在本机运行。搞清楚端口映射、数据卷和环境变量各有什么用，再把 Java 程序也打成镜像。

给自己留一个排错练习。原来 JDBC 连接地址里的 `localhost` 能连上 MySQL，把应用和数据库放到两个独立的容器里之后，为什么就连不上了？试着用 [Docker Compose](https://docs.docker.com/compose/how-tos/networking/) 把它们放到同一个网络里，改用数据库的服务名和容器内的端口连接。

Docker 常见概念解读，可以看 JavaGuide 的这篇[Docker 基本概念解读](https://javaguide.cn/tools/docker/docker-intro.html) ，从零到上手实战可以看[Docker 从入门到上手干事](https://javaguide.cn/tools/docker/docker-in-action.html)这篇文章，内容非常详细！

另外，再给大家推荐一本质量非常高的开源书籍[《Docker 从入门到实践》](https://yeasy.gitbook.io/docker_practice/introduction/why)，这本书的内容非常新，毕竟书籍的内容是开源的，可以随时改进。

![《Docker 从入门到实践》网站首页](https://oss.javaguide.cn/github/javaguide/tools/docker/docker-getting-started-practice-website-homepage.png)

如果想看视频的话，推荐这个：[Docker 1 小时快速上手教程](https://www.bilibili.com/video/BV11L411g7U1/)，没啥废话，干货挺多。而且，课件也是直接免费分享出来的：[Docker 1 小时教程课件](https://docker.easydoc.net/doc/81170005/cCewZWoN/lTKfePfP)。

![Docker 1小时快速上手教程](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/docker-1-hour-quick-start-guide.png)

最后，在学习完 Docker 的常见操作之后，建议大家以一个前后端分离的项目为例，去实践部署一下。比如，你可以选择部署自己的简历项目，这样的话，项目经历部分贴上在线体验地址，也算是一个加分项了！

## 设计模式

什么时候学设计模式比较合适？我建议等自己写过一些业务代码，动手改过几次需求之后再看。

刚开始可以先了解单例、工厂、代理、策略这几种常用的设计模式。学到代理模式时，回头看看 Spring AOP 是怎么实现的，比单独背一遍定义更容易理解。

看书的话，我推荐《重学 Java 设计模式》。选一个跟自己手头需求相近的案例，读完再回来改自己的代码，看看下次增加新规则时，要改的地方有没有变少。

![](https://p1-juejin.byteimg.com/tos-cn-i-k3u1fbpfcp/b4da6f8cc0cf4a8e8238d3d8671e0462~tplv-k3u1fbpfcp-watermark.image)

想要看视频学习的话，首推 [《尚硅谷 Java 设计模式（图解+框架源码剖析）》](https://www.bilibili.com/video/BV1G4411c7N4) 这个视频。

![](https://p1-juejin.byteimg.com/tos-cn-i-k3u1fbpfcp/029687d24c7b4882ba81b5b629c323a1~tplv-k3u1fbpfcp-watermark.image)

这个视频通过图解+框架源码分析的方式全面地讲解了设计模式相关的内容，包括设计模式七大原则、UML 类图-类的六大关系、23 种设计模式及其分类等知识点。

## Linux

刚接触 Linux，先学会切换目录、查看文件、管理进程、检查端口和查日志。比如启动 Spring Boot 服务时发现 8080 端口被占用了，怎么查出是哪个进程在监听？项目启动了却连不上数据库，从哪儿看完整的异常信息？

对于想要快速入门 Linux 的同学来说，建议阅读我写的 [Linux 基础知识总结](https://javaguide.cn/cs-basics/operating-system/linux-intro.html)这篇文章，里面介绍了 Java 程序员必知的 Linux 的一些概念以及常见命令。

视频的话，我推荐 GeekHour 的 [30 分钟 Linux 入门教程](https://www.bilibili.com/video/BV1cq421w72c)，通俗易懂，实战讲解！不过，相对偏基础一些，适合想要快速入门的同学。

对于想要系统学习的同学来说，还是建议看书籍，像《鸟哥的 Linux 私房菜》系列就挺不错的。不过，内容有点太多了，个人还是更建议作为工具书参考或者选择自己感兴趣的内容章节进行学习。

![](https://oss.javaguide.cn/github/javaguide/books/linux-private-kitchen-basic-learning.png)

如果每次部署都要重复敲好几条命令，可以试着写成 Shell 脚本。变量、条件判断、循环和函数的用法，可以看我写的 [Shell 编程基础知识总结](../cs-basics/operating-system/shell-intro.md)。

## 前端基础

准备 Java 后端面试，我建议先学会跟前端联调。用户点了查询按钮，在浏览器的 Network 面板里能看到什么？请求发往哪个地址、用什么方法、传了哪些参数，服务端返回的 [HTTP 状态码](../cs-basics/network/http-status-codes.md)和响应体分别是什么？

如果你还想自己写页面，可以按[后端开发者全栈学习路线](./full-stack-roadmap.md)补 HTML、CSS、JavaScript，再根据项目选 Vue 或 React。打算借助 AI 写页面的朋友，可以先看[后端开发者需要掌握哪些 JavaScript 和 TypeScript 知识？](../full-stack/javascript-typescript-for-backend.md)，再挑几道[前后端交互常见面试题](../full-stack/frontend-backend-interaction-interview-questions.md)练练手。

查 JavaScript 语法和 API，我推荐用 [MDN](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript)。想系统学一遍的话，可以看开源教程[《The Modern JavaScript Tutorial》](https://javascript.info/)。

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210409151045407.png)

先看教程里的语言基础，再看浏览器相关的章节，练习读取表单内容、处理点击事件和更新页面。

再试着用浏览器的 `fetch` 调用一个自己写的接口，把返回的数据显示在页面上。需要实时更新数据时，再了解轮询、SSE 和 WebSocket 各自适合什么场景。

<span id="j2ee-基础"></span>

## Java Web 基础

### Servlet

学 Spring MVC 时，可以顺着一次请求看看 [`DispatcherServlet`](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html) 的作用。它是 Spring MVC 处理请求的统一入口。Spring MVC 怎么根据请求路径和 HTTP 方法找到你写的 Controller 方法？返回的 Java 对象又是怎么变成 JSON 的？

《Head First Servlets & JSP（中文版）》和《Servlet 和 JSP 学习指南》里的 Servlet 部分可以用来了解基本概念。书里用到的 API 和你手头项目不一定一样，动手时以项目版本为准。

### Web 服务器

使用 Spring Boot 开发 Spring MVC 项目时，可以直接用[内嵌的 Tomcat](https://docs.spring.io/spring-boot/how-to/webserver.html)，不用单独安装。Tomcat 负责处理网络连接，解析 HTTP 请求，把请求交给对应的 Servlet 处理，再把响应发回客户端。

如果你要深入研究 Tomcat 的话，首选极客时间的 [《深入拆解 Tomcat & Jetty》](http://gk.link/a/10r1C) 这个专栏。这是我看过讲解 Tomcat 底层原理最好的资料，强烈推荐！

这个专栏不光可以加深自己对于 Tomcat 的理解，还能提高自己对于系统架构、性能优化等领域的思考。

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/20210512202540785.png)

部署项目时，还可以用 Nginx 做反向代理和负载均衡。比如把网页请求交给 Nginx 直接处理，把 `/api/` 开头的请求转发到后端服务。

如果你要学习 Nginx 的话，可以看看[《Nginx 核心知识 150 讲》](http://gk.link/a/10r1D) 。内容很全面，从概念、代码再到实战，从 HTTP 到 OpenResty 。

## 常用框架

<span id="spring-springboot"></span>

### Spring 和 Spring Boot

**没系统学过 Spring，能不能直接学 Spring Boot？** 可以。我建议先跟着[官方入门示例](https://spring.io/guides/gs/rest-service/)写一个返回 JSON 的接口。用 [Spring Initializr](https://start.spring.io/) 创建项目时，选 Java、Maven，添加 Spring Web 依赖。注意核对[所选 Spring Boot 版本对 JDK 和构建工具的要求](https://docs.spring.io/spring-boot/system-requirements.html)。

跑通示例之后，建议先掌握 Spring MVC 的请求映射、参数绑定、参数校验和统一异常处理，再接上数据库，写几个完整的增删改查接口。

写接口时，顺便把 [Spring IoC 和 AOP](../system-design/framework/spring/ioc-and-aop.md) 学了。比如，Controller 里用到的 Service 对象是谁创建和注入的？给 Service 的方法加上 `@Transactional`，谁来开启和提交事务？带着这些问题去看 [Spring 常见面试题总结](../system-design/framework/spring/spring-knowledge-and-questions-summary.md)，再补 Bean 的作用域、生命周期和 Spring MVC 的工作原理。

喜欢跟着视频做项目的同学，可以看看我整理的[尚硅谷 Java 后端全套教程和实战项目](https://mp.weixin.qq.com/s/jkZthmOSDgTF1PrCeNus_A)。

![](https://oss.javaguide.cn/github/javaguide/books/88714e9becd0485aae247772b6ed9949.png)

想深入学习 Spring Boot 底层原理的同学，可以看看 **[《Spring Boot 编程思想（核心篇）》](https://book.douban.com/subject/33390560/)**。

![《Spring Boot 编程思想（核心篇）》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424113546513.png)

这本书稍微有点啰嗦，不过，原理介绍的比较清楚（不适合初学者）。

视频可以看尚硅谷雷神的[《2023 版 Spring Boot 3 零基础入门》](https://www.bilibili.com/video/BV1Es4y1q7Bf/)。跟着旧版课程练习，遇到依赖或配置不一致，记得查对应版本的 [Spring Boot 官方文档](https://spring.io/projects/spring-boot#learn)。

我还整理了几个 [Spring 官方代码示例](../open-source-project/tutorial.md#spring-代码示例)，遇到问题可以拿来跟自己的项目对照。

![](https://oss.javaguide.cn/github/javaguide/open-source-project/open-source-project-springboot-technical-course.png)

### MyBatis

如果你之前用 JDBC 写过查询，可以挑一条 SQL，试试用 [MyBatis](../system-design/framework/mybatis/mybatis-interview.md) 的 Mapper 接口实现。对照两版代码，看看参数绑定、结果映射和资源释放这些工作分别由谁负责。引入依赖前，先查 [MyBatis 官方兼容性表](https://mybatis.org/spring-boot-starter/mybatis-spring-boot-autoconfigure/zh_CN/index.html)，选和 Spring Boot 匹配的 Starter 版本。

除了会写 SQL，还要知道怎么处理 Mapper 方法的返回值。比如，**活动只剩一个名额，两个人同时报名，怎么保证只有一个人成功？**

假设活动表 `activity` 的主键是 `id`，剩余名额用 `remaining` 表示。可以把名额判断和扣减放在同一条 SQL 里。

```sql
UPDATE activity
SET remaining = remaining - 1
WHERE id = #{activityId} AND remaining > 0
```

让 Mapper 方法返回更新行数。更新了 1 行，才继续插入报名记录。更新了 0 行，说明活动不存在或名额已满。

如果还要求每人每场只能报一次，可以给报名表的活动 ID 和用户 ID 加联合唯一约束。扣减名额和插入记录要放在同一个事务里，插入失败时让整个事务[回滚](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html)，避免多扣名额。

常用的增删改查写熟了，再根据项目需要选用 [MyBatis-Plus](https://baomidou.com/) 或 [MyBatis-Flex](https://mybatis-flex.com/) 简化开发。

### 单元测试

初学可以先用 JUnit，掌握常用断言、参数化测试和异常测试。需要模拟外部依赖时再用 Mockito。项目用的是 Spock，就跟着项目学。

比如，判断当前时间是否在报名时间范围内，写单元测试就能验证。要验证重复报名时事务有没有回滚，就得连上测试数据库做集成测试，同时检查报名记录和剩余名额。

这里顺带推荐一些测试相关的学习资料：

1. [阿里内部单元测试培训教程](https://mp.weixin.qq.com/s/wzGxqNv58Zig9_Izi3VhDg)
2. [单元测试到底是什么？应该怎么做？](https://javaguide.cn/system-design/basis/unit-test.html)
3. [Integration Testing in Spring](https://www.baeldung.com/integration-testing-in-spring)
4. [Testing the Web Layer](https://spring.io/guides/gs/testing-web/)
5. [Spock 单测入门](https://mp.weixin.qq.com/s/axNE8OjFh9V9SGgaCZVgOw)
6. [单元测试框架 Mockito 落地实践分享](https://mp.weixin.qq.com/s/6s_5XSzKp8fckKuojSvXUw)
7. [如何写出有效的单元测试](https://mp.weixin.qq.com/s/Y75fSX92kysSmYrhEH6QFQ)

### Netty（可选）

如果你只想写普通的 HTTP 接口，可以先跳过 Netty。等你要实现即时聊天、自己设计通信协议，或者想读懂 Dubbo、RocketMQ 这类项目的网络通信代码时，再从 Java NIO 学起，试着用 Netty 写一个能收发消息的客户端和服务端。

下面是一些比较推荐的书籍/专栏。

[《Netty 实战》](https://book.douban.com/subject/27038538/)

![《Netty 实战》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424113715369.png)

这本书可以用来入门 Netty ，内容从 BIO 聊到了 NIO、之后才详细介绍为什么有 Netty 、Netty 为什么好用以及 Netty 重要的知识点讲解。

这本书基本把 Netty 一些重要的知识点都介绍到了，而且基本都是通过实战的形式讲解。

[《Netty 进阶之路：跟着案例学 Netty》](https://book.douban.com/subject/30381214/)

![《Netty 进阶之路：跟着案例学 Netty》-豆瓣](https://oss.javaguide.cn/github/javaguide/books/image-20220424113747345.png)

内容都是关于使用 Netty 的实践案例比如内存泄露这些东西。如果你觉得你的 Netty 已经完全入门了，并且你想要对 Netty 掌握的更深的话，推荐你看一下这本书。

**[《跟闪电侠学 Netty：Netty 即时聊天实战与底层原理》](https://book.douban.com/subject/35752082/)**

![](https://oss.javaguide.cn/github/javaguide/open-source-project/image-20220503085034268.png)

这本书分为上下两篇，上篇通过一个即时聊天系统的实战案例带你入门 Netty，下篇通过 Netty 源码分析带你搞清 Netty 比较重要的底层原理。

视频的话，黑马的 [黑马程序员 Netty 全套教程](https://www.bilibili.com/video/BV1py4y1E7oA) 就挺不错的，从 Netty 的基础知识 NIO 讲起，比较容易接受。

![](https://oss.javaguide.cn/github/javaguide/open-source-project/image-20220503115418795.png)

### 工作流（可选）

如果项目涉及多级审批、任务转交、驳回和重新提交，可以了解 Flowable、Activiti、Camunda 这类工作流引擎。选型时先看自己要处理哪些任务，再对照[开源流程引擎选型参考](https://zhuanlan.zhihu.com/p/369761832)了解几种方案。

如果只是想把资格校验、价格计算等业务逻辑拆成能组合复用的步骤，可以了解 [LiteFlow](https://liteflow.cc/)。简单的业务流程，直接写 Java 方法就够了。

## 搜索引擎

按 ID 查详情、按时间筛选数据，直接用数据库就够了。等你需要对大量文档做全文检索、按相关性排序时，再考虑 Elasticsearch 或 Solr。

如果你要学习 Elasticsearch 的话，[Elastic 中文社区](http://www.elasticsearch.cn/)以及 [Elastic 官方博客](https://www.elastic.co/cn/blog/)都是非常不错的资源，上面会分享很多具体的实践案例。

视频教程可以看看尚硅谷的[《Elasticsearch 入门到精通》](https://www.bilibili.com/video/BV1hh411D7sb/)，前面基于 Elasticsearch 7.x 讲解，后面补充了 8.x 的新特性。

书籍可以看看《一本书讲透 Elasticsearch：原理、进阶与工程实践》。这本书基于 8.x 版本编写。内容覆盖 Elastic 官方认证的核心知识点，源自真实项目案例和企业级问题解答。

![](https://oss.javaguide.cn/github/javaguide/books/one-book-guide-to-elasticsearch.png)

学习 Elasticsearch 时还可以看看下面几篇文章和专辑。

- [Elasticsearch 常见面试题总结 - JavaGuide](https://javaguide.cn/database/elasticsearch/elasticsearch-questions-01.html)
- [Elasticsearch 基础入门详文 - 腾讯技术工程](https://mp.weixin.qq.com/s/GG_zrQlaiP2nfPOxzx_j9w)
- [在工作中 ElasticSearch 的一些使用规范](https://juejin.cn/post/7244819106343518268)
- [《滴滴技术的 ES 系列》](https://mp.weixin.qq.com/mp/appmsgalbum?__biz=MzU1ODEzNjI2NA==&action=getalbum&album_id=3044498415449210882&scene=173&from_msgid=2247560768&from_itemidx=1&count=3&nolastread=1#wechat_redirect)
- [《死磕 Elasticsearch 系列》](https://mp.weixin.qq.com/mp/appmsgalbum?__biz=MzI2NDY1MTA3OQ==&action=getalbum&album_id=1340073242396114944&scene=173&from_msgid=2247487667&from_itemidx=1&count=3&nolastread=1#wechat_redirect)（上百篇 ES 的理论+实战文章，全网最全面的 ES 教程。部分内容对应的视频教程：<https://space.bilibili.com/471049389> ）

## 分布式&微服务（进阶）

做第一个项目时，用一个 Spring Boot 应用就够了。想学微服务，可以先把发送通知的功能拆成一个独立的服务。

原来调用一个 Java 方法就能完成的事，现在得先找到通知服务，再通过网络调用它。通知服务迟迟不响应，调用方要跟着等多久？如果其实已经发出了通知，只是响应丢了，再调用一次会不会发两条？带着这两个问题，先看[远程调用](#远程调用)、[服务注册与发现](#服务注册与发现)和[超时重试](#超时和重试机制)，再按需看后面的资料。

**书籍推荐（理论向）**：

《深入理解分布式系统》这本书非常不错。这本书的作者用了大量篇幅来介绍分布式领域中非常重要的共识算法，并且还会基于 Go 语言带着你从零实现了一个共识算法的鼻祖 Paxos 算法。

![](https://oss.javaguide.cn/github/javaguide/books/deep-understanding-of-distributed-system.png)

《从零开始学架构》这本书的内容比较全面，分布式、微服务、高并发、高可用这些都有涉及到。这本书对应的是极客时间的专栏：[《从零开始学架构》](http://gk.link/a/10pKZ)，里面的很多内容都是这个专栏里面的，两者选一个阅读就行了。

![](https://oss.javaguide.cn/github/javaguide/books/20210412224443177.png)

余老师的 [《软件架构设计：大型网站技术架构与业务架构融合之道》](https://book.douban.com/subject/30443578/)这本书类似于《从零开始学架构》，内容同样比较全面，也很不错。

![img](https://oss.javaguide.cn/github/javaguide/books/20210412232441459.png)

**公开课推荐（理论向）**：

MIT 的 [6.5840 Distributed Systems](https://pdos.csail.mit.edu/6.824/)（原 6.824）是门经典的分布式系统课程。想深入理解分布式系统的设计和实现，推荐配合课程读论文、做实验。

- [如何才能更好地学习 MIT6.824 分布式系统课程？](https://www.zhihu.com/question/29597104)
- [MIT6.824: Distributed System（中文翻译 wiki）](https://mit-public-courses-cn-translatio.gitbook.io/mit6-824/)
- [MIT6.824: Distributed System - CS 自学指南](https://csdiy.wiki/%E5%B9%B6%E8%A1%8C%E4%B8%8E%E5%88%86%E5%B8%83%E5%BC%8F%E7%B3%BB%E7%BB%9F/MIT6.824/)

**视频推荐（实战向）**：

视频可以看尚硅谷的 [2024 版 Spring Cloud 教程](https://www.bilibili.com/video/BV1gW421P7RD/)，这门课程介绍了 Spring Cloud 和 Spring Cloud Alibaba 的常用组件。

![](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-learning-route/shangguigu-springcloud.png)

### 理论&算法&协议

比较重要的分布式理论&算法&协议有：CAP 理论、BASE 理论、Paxos 算法、Gossip 协议、Raft 算法等等。

**文章推荐**：

- [CAP & BASE 理论详解](https://javaguide.cn/distributed-system/protocol/cap-and-base-theorem.html)
- [Paxos 算法详解](https://javaguide.cn/distributed-system/protocol/paxos-algorithm.html)
- [Raft 算法详解](https://javaguide.cn/distributed-system/protocol/raft-algorithm.html)
- [Gossip 协议详解](https://javaguide.cn/distributed-system/protocol/gossip-protocol.html)

### 远程调用

给通知服务提供一个 HTTP 接口，其他服务就能通过 HTTP 客户端调用它。也可以用 Dubbo 把发送通知定义成一个远程方法。这里很容易搞混，HTTP 是通信协议，RPC 是远程调用方式，RPC 也可以基于 HTTP 实现。具体可以看看[有了 HTTP 协议，为什么还要 RPC？](../cs-basics/network/http-vs-rpc.md)

用 Spring 写新项目，想通过声明 Java 接口来调用 HTTP 服务，可以先看 [Spring HTTP Service Clients](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html)。如果你维护的项目在用 [Spring Cloud OpenFeign](https://docs.spring.io/spring-cloud-openfeign/reference/)，继续学它就行。Spring 团队已将其定位为功能完备，后续主要修复问题，并建议迁移到 Spring HTTP Service Clients。

如果工作中要用到 Dubbo，可以先看看这两篇文章。

- [RPC 基础知识总结](https://javaguide.cn/distributed-system/rpc/rpc-intro.html)
- [Dubbo 常见问题总结](https://javaguide.cn/distributed-system/rpc/dubbo.html)

另外，Dubbo 官方文档是一定要看的，地址：<https://cn.dubbo.apache.org/zh-cn/overview/home/>。

### 服务注册与发现

Eureka、ZooKeeper、Consul、Nacos 都能提供服务注册与发现功能。我个人建议先学 [Nacos](https://nacos.io/docs/latest/quickstart/quick-start/)，还可以顺便练习配置管理。比如，启动两个通知服务实例，看看注册中心里多了哪些信息。停掉一个实例，再观察调用方什么时候不再把请求发给它。

另外，再推荐一些我觉得还不错的学习资料：

- [Nacos 架构&原理 - 阿里藏经阁](https://developer.aliyun.com/ebook/36)（推荐，像 Nacos 内核设计、底层原理、最佳实践）

- [55 张图吃透 Nacos - 不才陈某](https://www.cnblogs.com/cbvlog/p/15636683.html)

- [图文解析 Nacos 配置中心的实现 - 掘金](https://juejin.cn/post/6844904050840993805)（没有过多代码粘贴，原理讲的很清楚）

- [Nacos 帮我们解决什么问题？—— 配置管理篇 - 阿里巴巴中间件](https://nacos.io/zh-cn/blog/5w1h-what.html)

### API 网关

网关可以为我们提供请求转发、安全认证（身份/权限认证）、流量控制、负载均衡、降级熔断、日志、监控、参数校验、协议转换等功能。

关于 API 网关的基础知识和技术选型推荐阅读我写的 [API 网关基础知识总结](https://javaguide.cn/distributed-system/api-gateway.html)这篇文章。

使用 Spring Cloud 的项目，可以选 [Spring Cloud Gateway](https://docs.spring.io/spring-cloud-gateway/reference/)。它支持 WebFlux 和 Web MVC 两种技术栈，跟着教程操作时要注意区分。刚开始先配一条路由，按路径把请求转发给后端服务，再试试用过滤器添加请求头。

下面这些是我觉得还不错的学习资料：

- [Spring Cloud Gateway 常见问题总结 - JavaGuide](https://javaguide.cn/distributed-system/spring-cloud-gateway-questions.html)
- [6000 字 | 16 图 | 深入理解 Spring Cloud Gateway 的原理 - 悟空聊架构](https://mp.weixin.qq.com/s/XjFYsP1IUqNzWqXZdJn-Aw)
- [Spring Cloud Gateway 夺命连环 10 问？ - 不才陈某](https://www.cnblogs.com/cbvlog/p/15493160.html)
- [Spring Cloud Gateway 整合阿里 Sentinel 网关限流实战！ - 不才陈某](https://www.cnblogs.com/cbvlog/p/15512189.html)
- [实战 Spring Cloud Gateway 之限流篇 - aneasystone](https://www.aneasystone.com/archives/2020/08/spring-cloud-gateway-current-limiting.html)（对于常见的限流算法和组件都有介绍到）

### 配置中心

一个服务只有一份配置文件时，改个参数很简单。如果同一个服务部署了十几个实例，怎么知道哪几个实例已经用上新配置了？配置填错了又怎么回退？

可以接着用前面学过的 Nacos，把通知服务的超时时间放进配置中心。修改后，实际发个请求看看新值什么时候生效。重点是搞清楚应用什么时候读取配置、如何刷新，以及配置中心暂时不可用时会怎样。项目里也可能用到 Spring Cloud Config、Apollo 或 Kubernetes ConfigMap。

### 分布式 ID

ID 是数据的唯一标识，分布式 ID 是分布式系统下的 ID。

分布式 ID 的解决方案有很多，比如 ：

- 算法 ：UUID、Snowflake(雪花算法)
- 开源框架 ： UidGenerator(百度)、Leaf(美团)、Tinyid(滴滴)、IdGenerator(个人)

这块内容比较简单，推荐阅读下面这两篇文章进行学习：

- [分布式 ID 介绍&实现方案总结](https://javaguide.cn/distributed-system/distributed-id.html)
- [分布式 ID 设计指南](https://javaguide.cn/distributed-system/distributed-id-design.html)

### 分布式事务

微服务架构下，一个系统被拆分为多个小的微服务。

每个微服务都可能部署在不同的机器上，并且每个微服务可能都有一个单独的数据库供自己使用。这种情况下，一组操作可能会涉及到多个微服务以及多个数据库。

举个例子：电商系统中，你创建一个订单往往会涉及到订单服务（订单数加一）、库存服务（库存减一）等等服务，这些服务会有供自己单独使用的数据库。

![分布式事务示意图](https://cdn.jsdelivr.net/gh/javaguide-tech/blog-images-6@main/12-04-1/%E5%88%86%E5%B8%83%E5%BC%8F%E4%BA%8B%E5%8A%A1%E7%A4%BA%E6%84%8F%E5%9B%BE.png)

**那么如何保证这一组操作要么都执行成功，要么都执行失败呢？**

这个时候单单依靠数据库事务就不行了！我们就需要引入 **分布式事务** 这个概念了！

常用分布式事务解决方案有 Seata 和 Hmily。

1. [Apache Seata](https://seata.apache.org/zh-cn/)：Seata 是一款开源的分布式事务解决方案，致力于在微服务架构下提供高性能和简单易用的分布式事务服务。
2. [Hmily](https://gitee.com/shuaiqiyu/hmily "Hmily")：金融级分布式事务解决方案。

目前国内用的比较多的是 Seata，建议学习这个。

### 分布式链路追踪

接口响应慢，到底是查数据库慢，还是在等通知服务？可以按 [Spring Boot 的链路追踪示例](https://docs.spring.io/spring-boot/reference/actuator/tracing.html)接入 Micrometer Tracing，在 Zipkin 里找到同一次请求经过的服务，看看时间都花在了哪一步。

这类工具选一种动手就好。比如，你所在的团队用的是 [Apache SkyWalking](https://skywalking.apache.org/)，就先学会用它根据 Trace ID 查找一次请求，再对照日志定位异常。

## 高性能（进阶）

### CDN（掌握概念和原理即可）

CDN 就是将静态资源分发到多个不同的地方以实现就近访问，进而加快静态资源的访问速度，减轻服务器以及带宽的负担。

我们只需要掌握 CDN 的基本概念和原理以及会用云厂商提供的现成 CDN 服务即可，花费不了太多时间。推荐阅读我写的[CDN 常见问题总结](https://javaguide.cn/high-performance/cdn.html)这篇文章。

### 消息队列

通知晚到几秒钟可以接受的话，可以考虑把发送通知改成异步处理。接入消息队列之后，还有两个问题值得动手验证。数据库事务提交了，消息却没发出去，怎么补发？同一条消息被重复消费，怎么避免发两次通知？

常见的消息队列有 [RocketMQ](https://github.com/apache/rocketmq)、[Kafka](https://github.com/apache/kafka)、[RabbitMQ](https://github.com/rabbitmq/rabbitmq-server) 和 [Pulsar](https://github.com/apache/pulsar)。

建议选择 RocketMQ 和 Kafka 其中的一个进行深入学习，其他消息队列了解即可。

关于消息队列基础概念、技术选型方面的介绍，建议阅读我写的[消息队列基础知识总结](https://javaguide.cn/high-performance/message-queue/message-queue.html)这篇文章。

Kafka、RocketMQ、RabbitMQ 学习资源推荐请看[知识星球](https://javaguide.cn/about-the-author/zhishixingqiu-two-years.html)的这篇帖子：<https://t.zsxq.com/0bEDFwgon> 。

### 读写分离&分库分表（掌握概念和原理即可）

读写分离可以把一部分查询分给只读副本，减轻主库的读压力。要特别留意[主从复制](https://dev.mysql.com/doc/refman/8.4/en/replication.html)的延迟。比如，用户刚改完昵称，刷新页面时请求发到了还没同步的从库，就可能又看到旧昵称。需要立即读到最新结果的查询，可以考虑走主库。

![读写分离示意图](https://oss.javaguide.cn/github/javaguide/high-performance/read-and-write-separation-and-library-subtable/read-and-write-separation.png)

如果单表数据量或单库压力越来越大，先检查慢查询和索引，确认瓶颈在哪，再评估分库分表。比如订单表按用户 ID 拆分后，查询某个用户的订单很方便，但按商家查询订单就可能要访问多张表。可以结合 [Apache ShardingSphere](https://shardingsphere.apache.org/document/current/cn/overview/) 了解分片和路由。

![分库分表](https://oss.javaguide.cn/java-guide-blog/662ea3bda90061d0b40177e3a46fefc3.jpg)

入门阶段先把这些取舍搞清楚，具体可以看看[读写分离和分库分表常见问题总结](../high-performance/read-and-write-separation-and-library-subtable.md)。

### 负载均衡

启动同一个服务的两个实例，给每个实例的日志打上不同的标记。通过 Nginx 多次请求同一个接口，观察请求落到了哪个实例上。这是服务端负载均衡。如果由调用方拿到实例列表，自己选择一个实例发请求，就是客户端负载均衡，可以用 [Spring Cloud LoadBalancer](https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html) 练习。

负载均衡的常见概念、算法和技术方案可以看看这篇文章：[负载均衡常见问题总结](https://javaguide.cn/high-performance/load-balancing.html)。

## 高可用（进阶）

比如，电商大促期间访问量突然上涨，商品推荐服务也频繁超时，怎么尽量保证用户还能正常下单？

### 限流&降级&熔断

- **限流**可以控制单位时间内放行的请求量。比如，超过下单接口处理能力的请求直接拒绝，提醒用户稍后再试。
- **降级**可以暂时关闭次要功能。比如，商品详情页先不展示推荐商品，保留下单入口。
- **熔断**可以在推荐服务持续超时、失败率过高时，暂时停止调用它，过一段时间再尝试恢复。熔断后，页面就可以采用上面的降级方案。

关于服务限流的介绍推荐阅读我写的[服务限流详解](https://javaguide.cn/high-availability/limit-request.html)这篇文章，里面有介绍常见的限流算法以及单机限流和分布式限流的技术方案。

想动手试试，可以看 [Sentinel 官方文档](https://sentinelguard.io/zh-cn/docs/introduction.html)里的流量控制和[熔断降级](https://sentinelguard.io/zh-cn/docs/circuit-breaking.html)。老项目里如果用到 [Hystrix](https://github.com/Netflix/Hystrix)，可以对照 [Sentinel 与 Hystrix 的区别](https://github.com/alibaba/Sentinel/wiki/Sentinel-与-Hystrix-的对比)和[常用限流降级组件对比](https://github.com/alibaba/Sentinel/wiki/常用限流降级组件对比)来看。

另外，再推荐一些我觉得还不错的学习资料：

- [阿里限流神器 Sentinel 夺命连环 17 问？ - 不才陈某](https://mp.weixin.qq.com/s/w8lhJfhLdh7POpPw2MyPwA)
- [Sentinel 为什么这么强，我扒了扒背后的实现原理 - 三友的 java 日志](https://mp.weixin.qq.com/s/FewOTrevjiCfooVIVwo4Xg)
- [Sentinel 流控滑动窗口算法设计 - 老周聊架构](https://mp.weixin.qq.com/s/Q3C3DxtCJvTE5CCl3EWF9w)

### 排队

如果请求可以稍后处理，就可以用阻塞队列或消息队列暂存一部分请求。试着限制队列长度，观察队列排满后，新请求要等多久，什么时候应该拒绝。

### 集群

把相同的服务部署到不同机器上。试着停掉一个实例，观察负载均衡器多久能发现故障，其他实例能不能接住请求。

### 超时和重试机制

**调用超时，只能说明调用方没能按时收到结果。** 比如，订单已经创建成功，响应却在网络中丢了。用户再次提交同一笔请求时，服务端要能识别出重复请求，避免多创建一笔订单。

先想清楚调用能否安全重试。参数错误，原样再发一次也没用。遇到短暂的网络故障，确认操作具备[幂等性](../high-availability/idempotency.md)后，再根据整次请求还剩多少时间，决定[重试次数和间隔](../high-availability/timeout-and-retry.md)。网关、调用方和客户端库各自重试，很容易让下游在最忙的时候收到更多请求。

## 云原生（可选）

如果你还没独立部署过 Java 服务，先回到 [Docker](#docker) 这一节。想进一步学习云原生，可以用自己熟悉的服务练习部署、更新和回滚。

1. 把应用打成镜像，用 [Kubernetes Deployment](https://kubernetes.io/zh-cn/docs/concepts/workloads/controllers/deployment/) 部署两个副本，停掉一个 Pod，看它怎么补齐副本。
2. 更新镜像，观察滚动更新期间接口是否可用。试着发布一个有问题的版本，用事件和日志定位问题，再回滚到上个可用版本。
3. 把跑测试、构建镜像和部署测试环境的步骤放入 CI/CD 流水线，验证测试失败时会不会继续部署。

已经在做微服务的朋友，还可以关注网关、监控告警和 Service Mesh。具体学哪些，结合项目怎么部署、怎么排查线上问题来定。

我之前写过一篇文章来介绍云原生，可以看看： [云原生时代，程序员应该掌握哪些能力？](https://mp.weixin.qq.com/s/ZVbwNnvRwXxQqk7A-OA27g) 。

另外，还推荐看看这篇：[2024年的云原生架构需要哪些技术栈](https://crossoverjie.top/2024/04/11/ob/2024-cloud-native/)。

## AI 应用开发（拓展路线）

如果你能独立开发和测试后端接口，想做 AI 应用，就可以试着接入大模型 API。下面几篇文章可以按需阅读。

- [Java/Go 开发者 AI 应用开发与 Agent 学习路线（2026 最新版）](./java-to-ai-roadmap.md)：面向后端开发者，按大模型基础、LLM API、Prompt、RAG、Agent、工程化和项目实战拆解学习路径。
- [后端开发者转型 AI Agent 学习建议（2026 最新版）](./backend-to-ai-agent-roadmap.md)：如果你不确定要不要转 AI、Java AI 和 Python AI 怎么选、能投什么岗位，可以先看这篇。
- [AI 应用开发知识体系](../ai/)：学习路线之外的系统文章入口，覆盖大模型基础、Agent、RAG、MCP、Prompt 工程、评测和 AI 系统设计。
- [AI 编程实践指南](../ai-coding/)：日常编码提效路线，重点看 Claude Code、Codex、AI IDE、CLI Agent、上下文管理和 AI 辅助开发工作流。

## 总结

这篇文章列了不少书籍、视频和面试题。同一个知识点，选一份适合自己的资料先学起来就行。比如，跟着视频学了 Spring Boot，就没必要再找一套入门视频从头看一遍了。

有了基础之后，建议大家多花点时间写代码。可以从[开源实战项目](../open-source-project/practical-project.md)里挑一个自己感兴趣的项目，先把它跑起来，再试着独立改一个功能。改的过程中遇到问题，回头查对应的文档和源码，印象会深得多。

## 公众号(推荐)

学习路线的最新更新会第一时间同步在公众号，推荐大家关注一波！

![JavaGuide 官方公众号](https://oss.javaguide.cn/github/javaguide/gongzhonghaoxuanchuan.png)

## 知识星球

为了帮助更多同学准备 Java 面试以及学习 Java ，我创建了一个纯粹的[Java 面试知识星球](https://javaguide.cn/about-the-author/zhishixingqiu-two-years.html)。虽然收费只有培训班/训练营的百分之一，但是知识星球里的内容质量更高，提供的服务也更全面，非常适合准备 Java 面试和学习 Java 的同学。

**欢迎准备 Java 面试以及学习 Java 的同学加入我的 [知识星球](https://javaguide.cn/about-the-author/zhishixingqiu-two-years.html)，干货非常多，学习氛围也很不错！收费虽然是白菜价，但星球里的内容或许比你参加上万的培训班质量还要高。**

[![星球服务](https://oss.javaguide.cn/xingqiu/xingqiufuwu.png)](https://javaguide.cn/about-the-author/zhishixingqiu-two-years.html)
