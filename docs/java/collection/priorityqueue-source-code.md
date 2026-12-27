---
title: PriorityQueue 源码分析
cguideBanner: false
description: PriorityQueue 里第二个元素是 7，为什么取走 2 后队头变成了 4？结合 OpenJDK 21 的 offer 和 poll 源码，跟着一个例子看懂小顶堆的上浮和下沉。
category: Java
tag:
  - Java集合
head:
  - - meta
    - name: keywords
      content: PriorityQueue源码,优先队列,Java集合,小顶堆,offer,poll,siftUp,siftDown,Java必读源码系列
---

往 `PriorityQueue` 里依次放入 4、7、5、9、8、6、2，最小的数 2 会排到队头。接着调用一次 `poll()` 取走 2，谁会排到队头？

这道题你大概率能答对，4 嘛。可要是把队列打印出来看一眼，问题就来了。**4 前面明明还有个 7，它是怎么越过 7 跑到队头的？**

```java
PriorityQueue<Integer> queue = new PriorityQueue<>();
for (int n : new int[]{4, 7, 5, 9, 8, 6, 2}) {
    queue.offer(n);
}
System.out.println(queue);        // [2, 7, 4, 9, 8, 6, 5]
System.out.println(queue.poll()); // 2
System.out.println(queue);        // [4, 7, 5, 9, 8, 6]
```

第一次读 [OpenJDK 21 的 PriorityQueue 源码](https://github.com/openjdk/jdk21u/blob/jdk-21.0.4+7/src/java.base/share/classes/java/util/PriorityQueue.java)，我建议大家就从这个例子开始。前 6 次入队可以先跳过，重点看最后一次 `offer(2)` 和紧接着的 `poll()`。

## 为什么 7 会排在 4 前面？

打开源码，找到成员变量 `Object[] queue`。把数组里的元素从上往下、从左往右一层层排开，就能看出它和普通队列的区别了。

![数组下标 1 和 2 上的 7 和 4，分别是小顶堆根节点 2 的左右孩子](./images/priorityqueue-source-code/priorityqueue-array-heap.svg)

这里用的是整数的自然顺序，底层维护了一个**小顶堆**。每个父节点都小于或等于自己的孩子。沿着任意一个节点往上走，遇到的数只会更小或相等，所以根节点一定最小。

7 和 4 都是 2 的孩子，谁在左边都行。这个版本的 JDK 打印队列时按数组顺序遍历，先遇到的恰好是 7。[PriorityQueue 的 API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/PriorityQueue.html) 并没有保证迭代顺序。

## 最后放进去的 2，怎么到了数组开头？

在 `offer()` 里给 `siftUp` 那行打个断点，等到 `size == 6` 时再停下来。这时候数组里有 6 个数，2 准备从下标 6 开始往上找位置。

没传比较器，接下来会走到 `siftUpComparable()`。里面有一行计算父节点下标的代码。

```java
int parent = (k - 1) >>> 1;
```

把 6 代进去，算出来是 2。下标 2 上放着 5，比要插入的 2 大，先把 5 搬到末尾。接着从下标 2 往上找，父节点是下标 0 上的 4，也比 2 大，再把 4 搬下来。

```text
开始找位置     [4, 7, 5, 9, 8, 6, _]
把 5 搬下来    [4, 7, _, 9, 8, 6, 5]
把 4 搬下来    [_, 7, 4, 9, 8, 6, 5]
填入 2         [2, 7, 4, 9, 8, 6, 5]
```

这就是**上浮**。图里的 `_` 表示下一步要填的位置。你在调试器里可能会同时看到两个 5，原因也在这儿。源码只是把 5 复制到了末尾，原来那个位置要等下一步才会被覆盖。

## 取走 2 之后，为什么要选较小的孩子？

`poll()` 先把队头的 2 保存起来，拿出末尾的 5，准备给它找个新位置。这次从根节点开始，跟进 `siftDownComparable()` 看看。

根节点的两个孩子分别是 7 和 4。假如只拿 5 和左孩子 7 比，5 更小，似乎可以直接填到根节点。可右边还有个 4，这棵树就不满足小顶堆的要求了。

所以，**先从两个孩子里挑出较小的那个，再跟 5 比**。4 比 5 小，先把 4 提到根节点。接下来只剩一个孩子 6，5 比 6 小，可以填进去了。这就是**下沉**。

![插入和取走 2 时，4 和 5 沿着堆的右支移动，7 一直留在下标 1](./images/priorityqueue-source-code/priorityqueue-sift-paths.svg)

对照这三行数组，从上到下看一遍。两次调整都经过了下标 0、2、6，排在下标 1 的 7 连位置都没挪过。

那想按从小到大的顺序遍历，又不想把原来的队列清空怎么办？可以先复制一份，再把副本里的元素一个个取出来。

```java
PriorityQueue<Integer> copy = new PriorityQueue<>(queue);
while (!copy.isEmpty()) {
    System.out.println(copy.poll());
}
```

把它接在开头那段代码后面，依次打印的是 4、5、6、7、8、9。每取走一个元素，剩下的元素都要重新选出一个最小值放到队头。

## 接下来还可以跟着源码看什么？

把开头的 `poll()` 换成 `peek()` 试试。两者都返回 2，后者只读了一次数组首元素。

再把开头那 7 个数按原来的顺序放进 `ArrayList`，然后用它构造优先队列。你可能以为会走 7 次 `offer()`，可刚才打在上浮方法里的断点一次也没停。

这次可以在 `heapify()` 里打个断点。数组后面的 9、8、6、2 都是叶子节点，本身就满足堆的要求。从最后一个非叶子节点 5 开始，依次对下标 2、1、0 的节点做下沉，就能建好整个堆。越靠近底层，节点越多，每个节点能下沉的层数却越少。算下来，批量建堆只需 O(n) 时间。

如果想看优先队列在 JDK 里的实际用途，推荐接着读 [DelayQueue 源码分析](./delayqueue-source-code.md)。排在队头的任务明明还在，为什么调用 `poll()` 却可能拿到 `null`？

我在[《Java 必读源码系列》](../../zhuanlan/source-code-reading.md)的优先队列专题里，还从数组开始手写了一个优先队列。读完上面的代码，可以先自己实现入队和出队，用开头这组数字跑一遍，再对照专栏里的实现，看看只有一个孩子时的边界条件有没有处理好。

![PriorityQueue 源码分析](https://oss.javaguide.cn/xingqiu/image-20230727084055593.png)

<!-- @include: @original-column.snippet.md -->

<!-- @include: @article-footer.snippet.md#support -->
