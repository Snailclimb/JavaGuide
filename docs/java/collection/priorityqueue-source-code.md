---
title: PriorityQueue 源码分析（专栏预览）
cguideBanner: false
description: PriorityQueue源码深度解析：详解基于二叉堆的优先队列实现、堆化siftUp/siftDown操作、Comparator自定义排序、动态扩容机制。
category: Java
tag:
  - Java集合
head:
  - - meta
    - name: keywords
      content: PriorityQueue源码,优先队列,二叉堆,小顶堆,堆排序,Comparator,优先级队列实现
---

向 `PriorityQueue` 放入一个元素，它怎么找到自己在堆中的位置？拿走堆顶元素后，剩下的元素又怎么调整？

这篇源码分析收录在[《Java 必读源码系列》](../../zhuanlan/source-code-reading.md)中。

![PriorityQueue 源码分析](https://oss.javaguide.cn/xingqiu/image-20230727084055593.png)

<!-- @include: @original-column.snippet.md -->

<!-- @include: @article-footer.snippet.md#support -->
