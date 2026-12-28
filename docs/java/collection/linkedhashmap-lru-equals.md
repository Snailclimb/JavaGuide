---
title: 为什么一次 equals 比较会改变 LinkedHashMap 的淘汰顺序？
description: 用一个容量为 3 的 LRU 缓存，复现 Map 比较如何改变访问顺序，并分别验证键值内容和下一次淘汰的键。
category: Java
tag:
  - Java集合
  - LinkedHashMap
  - LRU
---

一个容量为 3 的 LRU 缓存依次放入 A、B、C，随后读了一次 A。现在插入 D，应该淘汰谁？

按最近最少使用的规则，答案是 B。可如果在插入 D 之前加一行 `expected.equals(cache)`，比较结果是 `true`，被淘汰的却可能变成刚读过的 A。

这个例子只用一个线程。我们可以顺着比较过程，看看程序查了哪张表，以及查找会不会改变顺序。

## 比较通过后，淘汰了哪个键？

把下面的代码保存为 `LruCheck.java`，用 `javac LruCheck.java` 编译，再运行 `java LruCheck`。两次调用都创建全新的缓存，唯一区别是拿原缓存还是拿它的副本做比较。

```java
import java.util.LinkedHashMap;
import java.util.Map;

public class LruCheck {
    static class Cache extends LinkedHashMap<String, Integer> {
        Cache() {
            super(4, 0.75f, true);
        }

        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
            return size() > 3;
        }
    }

    static void run(boolean snapshot) {
        Map<String, Integer> expected = new LinkedHashMap<>();
        expected.put("A", 1);
        expected.put("B", 2);
        expected.put("C", 3);

        Cache cache = new Cache();
        cache.putAll(expected);
        cache.get("A");
        System.out.println("before = " + cache.keySet());

        Map<String, Integer> actual = snapshot ? new LinkedHashMap<>(cache) : cache;
        System.out.println("equal  = " + expected.equals(actual));
        System.out.println("after  = " + cache.keySet());

        cache.put("D", 4);
        System.out.println("with D = " + cache.keySet());
    }

    public static void main(String[] args) {
        run(false);
        run(true);
    }
}
```

在 OpenJDK 21 上，输出如下。

```text
before = [B, C, A]
equal  = true
after  = [A, B, C]
with D = [B, C, D]
before = [B, C, A]
equal  = true
after  = [B, C, A]
with D = [C, A, D]
```

打印的键列表都从最久未访问的键排到最近访问的键。先看两行 `before`，都是 B、C、A。再看两行 `after`，只有第一组变了。插入 D 时，`removeEldestEntry` 仍然按规则移除链表头，差别在比较结束时就已经出现了。

## 为什么比较会触发 get？

`Map.equals` 判断的是键值映射是否相同。A、B、C 和 B、C、A 只要每个键对应的值都相同，就能比较相等。

本例的 `expected` 是按插入顺序排列的 `LinkedHashMap`。它沿用 [OpenJDK 21 的 AbstractMap.equals 实现](https://github.com/openjdk/jdk21u/blob/master/src/java.base/share/classes/java/util/AbstractMap.java#L456-L480)。对于这里三个值都非空且全部匹配的条目，比较会先遍历左侧的 `expected.entrySet()`，再按每个键调用右侧的 `get` 来核对值。

缓存构造器里的第三个参数为 `true`，表示按访问顺序排列。结合 [LinkedHashMap 源码分析](./linkedhashmap-source-code.md)，可以把第一组比较还原成三次访问。

| 操作 | 缓存的键顺序（最旧 → 最新） | 此时插入 D 会淘汰谁 |
| --- | --- | --- |
| 比较前 | B、C、A | B |
| 查 A | B、C、A | B |
| 查 B | C、A、B | C |
| 查 C | A、B、C | A |

第一次查 A 时，它已经在队尾，因此看不出变化。接下来的两次查找把 B、C 依次移到队尾，A 就成了最久未访问的键。即使最后发现某个值不相等，前面已经发生的访问也不会自动撤销。这个查找顺序取决于具体实现，不能从 `Map` 接口推断所有实现都会这样比较。

## 怎样检查缓存才不会干扰下一次淘汰？

**只核对内容**，可以像第二组那样，先用 `new LinkedHashMap<>(cache)` 复制当前映射，再对副本做比较。[LinkedHashMap 的 API 文档](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/LinkedHashMap.html)说明，遍历集合视图不会刷新条目的访问顺序。复制时从原缓存遍历条目，比较时查副本，原缓存的顺序就保留了下来。

**还要核对顺序**，可以在插入 D 之前加上下面的检查。把它放在上面示例的 `run` 方法里，第一组会在这里失败。只保留 `run(true)` 再试，检查就会通过。

```java
java.util.List<String> order = new java.util.ArrayList<>(cache.keySet());
if (!order.equals(java.util.Arrays.asList("B", "C", "A"))) {
    throw new AssertionError("Unexpected LRU order " + order);
}
```

比较两份 `keySet()` 是否相等也检查不出顺序变化，因为集合相等只要求元素相同。这里转成 `List`，才能让位置参与比较。

有人会想到把调用换成 `cache.equals(expected)`。在本例中确实有效，因为被逐个查询的是按插入顺序排列的 `expected`。但如果两边都是按访问顺序排列的缓存，调换方向就可能改动另一边。要让两边都保持原样，可以各取一份快照再比较。

快照需要额外的 O(n) 时间和空间，而且只做浅拷贝。上面的键和值都不可变，适合用来写回归测试。若有多个线程访问缓存，复制过程也要遵循缓存本身的同步规则。排查淘汰异常时，记得检查测试断言和诊断代码里有没有对原缓存调用 `get`，包括藏在集合比较里面的调用。
