---
title: Java 后端学习路线（2026 版，附 PDF）
cguideBanner: false
description: Java 基础学到什么程度可以做项目？用一个图书借阅功能串起集合、MySQL 和 Spring Boot，给出不同阶段的动手练习、面试复习建议和 Java 学习路线 PDF。
category: 面试准备
icon: mdi:map-marker-path
head:
  - - meta
    - name: keywords
      content: Java学习路线,Java后端学习路线图,Java学习路线PDF,Java基础,MySQL,Spring Boot,Java项目,校招准备
---

学完 Java 基础和集合，接下来是学并发、JVM，还是直接做项目？

你可以先试着写个小程序。学校图书馆有两本《深入理解 Java 虚拟机》，小王借走一本，小李还能借另一本。过了几天，小王把书还了。现在馆里还剩几本？借出去的那本在谁手里？

如果你能独立写出借书、还书和查询这几个功能，我建议你往下学 MySQL，先做一个能保存借阅记录的小项目。并发和 JVM 可以穿插着学。

## Java 后端的知识点，按什么顺序学？

如果你还没做过项目，我比较推荐下面这个顺序。

- **Java 基础和集合**。学完类和对象、[常用集合](../java/collection/java-collection-questions-01.md)、异常处理，就可以动手写上面的程序了。IDEA、Git 和 Maven 边用边学。
- **MySQL 和 JDBC**。先学会自己写 SQL，再用 Java 把数据存进去、查出来。试着让一次写入失败，看看事务能帮你解决什么问题。
- **Spring Boot 和 MyBatis**。把借书、还书做成 HTTP 接口。收到请求后，哪段代码检查这本书能不能借？哪段代码把结果写进数据库？
- **准备面试**。结合项目补 Java 并发、JVM、计算机网络、数据库索引和事务。Redis、消息队列这些中间件，可以从项目里实际用到的功能开始学。

每个阶段选哪本书、看哪套视频，可以直接查[Java 后端学习路线完整版](../roadmap/java-roadmap.md)。下面主要聊聊大家经常纠结的两个问题。

## 集合学到什么程度，可以往下学数据库？

回到开头的图书馆。你可能会想到，用一个 `Map<String, String>`，key 是书名，value 是借阅人。小王借书时放进去，还书时删掉。

**那小李也借了一本《深入理解 Java 虚拟机》，第二次 put 会发生什么？**

书名相同，小李会把小王覆盖掉。要是借书前先判断书名在不在 Map 里，小李又借不到架子上剩下的那一本了。

去图书馆借过书的同学应该有印象，管理员会扫一下书上的条码。给这两本书分别编个号，叫 `B001` 和 `B002`，用编号做 key，问题就好办了。

先假设只有一个管理员操作，把下面几步写成测试。

| 操作        | 期望结果                         |
| ----------- | -------------------------------- |
| 小王借 B001 | 成功，B001 的借阅人是小王        |
| 小李借 B001 | 失败，B001 的借阅人仍然是小王    |
| 小李借 B002 | 成功，两本书都借出去了           |
| 小王还 B001 | B001 可以再借，B002 仍在小李手里 |

要是你能选对集合、写出这几个操作，再解释清楚为什么书名不能做 key，就可以往下走了。[HashMap 的扩容和红黑树](../java/collection/hashmap-source-code.md)可以回过头来再看。

现在关掉程序重新打开。借阅记录全没了。就算程序一直开着，小王来问上个月借过哪些书，已经从 Map 里删掉的记录也查不到了。这时候再学 [SQL](../database/sql/sql-syntax-summary.md)，你就知道自己要存哪些数据了。还书时记下归还时间，以后还能查借阅历史。

## 跟着视频做完一个项目，怎么知道自己学会了？

把视频关掉，给借书功能加个要求。以前只有管理员能借书，现在读者也可以在手机上操作。**两个人同时点了借阅 B001，能不能都收到成功提示？**

找出项目里的借书代码。如果先查状态，发现可借，再按编号改状态，两个请求就可能都查到“可借”。试着把这个条件写进更新语句。

```sql
UPDATE book_copy
SET status = 'BORROWED'
WHERE copy_id = 'B001' AND status = 'AVAILABLE';
```

假设用的是 MySQL 的 InnoDB 引擎，`copy_id` 是主键。只有更新了 1 行的请求才能继续插入借阅记录。把这两步放进[同一个事务](../system-design/framework/spring/spring-transaction.md)，提交后才返回借书成功。

怎么验证两个人同时借书，只有一个能成功？写单元测试时，可以模拟数据库返回“更新了 0 行”，看看程序会不会提示“这本书已被借走”。

![模拟数据库返回值可以检查代码分支，两个请求能否同时借到同一本书要连上真实数据库验证](https://oss.javaguide.cn/projects/shared/mock-vs-concurrent-db-test.webp)

再连上测试用的 MySQL，让两个请求同时借 B001。除了看谁收到了成功提示，还要查一下数据库，确认只新增了一条借阅记录。

把 B001 还回去，再借一次。这次故意让插入借阅记录这一步失败。重新查一下，B001 还是“可借”吗？如果状态没恢复，顺着代码查一查，事务在哪儿开启，异常又是在哪儿被处理的。

哪怕只改这一个小功能，面试时你就有东西可讲了。想再往下练，可以试着按读者编号查最近 10 条借阅记录，用 [EXPLAIN](../database/mysql/mysql-query-execution-plan.md) 看看建索引前后有什么区别。已经有自己项目的同学，可以对照[Java 后端面试重点总结](./key-points-of-interview.md)查漏补缺。

## Java 学习路线图和 PDF

下面这张图可以留着安排学习计划。比如你刚做到保存借阅记录，就先看数据库和 JDBC 这部分。等借书接口跑通了，再回到图上找事务、索引和并发相关的内容。

![Java 学习路线图](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-road-map.png)

我把每个阶段的学习建议、推荐书籍和教程整理成了一份 **4 万多字、共 55 页的 Java 学习路线 PDF**，有亮色和暗色两个版本。在公众号「JavaGuide」后台回复 **学习路线**，即可获取路线原图和 PDF。

::: details 查看 PDF 亮色版和暗色版示例（以下为往期截图）

![Java 学习路线 PDF 概览 - 亮色版](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-road-map-pdf.png)

![Java 学习路线 PDF 概览 - 暗色版](https://oss.javaguide.cn/github/javaguide/interview-preparation/java-road-map-pdf-dark.png)

:::

![JavaGuide 官方公众号](https://oss.javaguide.cn/github/javaguide/gongzhonghaoxuanchuan.png)
