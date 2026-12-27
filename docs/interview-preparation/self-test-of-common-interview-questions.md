---
title: 常见面试题自测
cguideBanner: false
description: 7 道 Java 后端面试自测题，附可展开的参考回答和复习资料。先用线程池、HashMap 练习追问，再自测 MySQL、Redis、Spring 事务和消息重复消费。
category: 面试准备
icon: "mdi:shield-lock-outline"
head:
  - - meta
    - name: keywords
      content: Java面试题自测,Java后端面试,HashMap,线程池,MySQL,Redis,Spring事务,消息队列,Java面试指北
---

线程池的工作队列是先进先出的。那我连续提交 6 个任务，第 5 个有没有可能比第 3 个先开始执行？

背过线程池的 7 个参数，遇到这道题还是拿不准，很正常。平时复习的时候，看到“队列满了就创建新线程”这句话就翻过去了，很少会停下来想一想，**新线程先执行的是队头那个任务，还是刚提交的那个任务？**

下面挑了 7 道 Java 后端面试题。前两道会详细讲解执行过程，后面 5 道留给大家练习。每道题先花一分钟说出自己的判断和理由，再展开答案对照。

## 第 5 个任务能比第 3 个先执行吗？

新建一个 `ThreadPoolExecutor`，核心线程数是 2，最大线程数是 4，工作队列是容量为 2 的 `ArrayBlockingQueue`，拒绝策略用默认的 `AbortPolicy`。

依次提交 6 个任务，每个任务启动后都要等同一个信号才能结束。现在还没发信号。第 3 个和第 5 个任务，哪个还在排队？再提交第 7 个任务会怎么样？

::: details 看看每个任务交给了谁

| 任务       | 提交时发生了什么                                    |
| ---------- | --------------------------------------------------- |
| 第 1、2 个 | 各创建一个核心线程来执行                            |
| 第 3、4 个 | 已经有两个工作线程，任务进入队列                    |
| 第 5、6 个 | 队列已满，线程数还没到上限，分别交给新建的线程执行  |
| 第 7 个    | 队列和线程都满了，抛出 `RejectedExecutionException` |

这里最容易答错的是第 5 个任务。新线程创建时就领到了第 5 个任务，执行完才会去队列取下一个。只要还没人发信号，第 3 个任务就只能在队列里等着。

**先进先出约束的是进了队列的任务。** 第 5 个任务压根儿没进过队列。

再把队列容量从 2 改成 4。第 5、6 个任务还会交给新线程吗？

![两个核心线程都在忙，短队列排满时有 2 个任务等待，长队列排满时有 4 个任务等待](https://oss.javaguide.cn/projects/shared/worker-count-vs-queue-length.webp)

对比一下两种队列**刚好排满**的时刻。提交完第 4 个任务，短队列就满了，长队列要等到提交完第 6 个任务才满。所以换成长队列后，第 5、6 个任务都进了队列。哪怕把最大线程数从 4 调到 40，这时也只有两个线程在干活。

[复习线程池的任务提交流程](../java/concurrent/java-thread-pool-summary.md)

:::

## 同一个对象放进 HashMap，为什么取不出来？

假设用的是 OpenJDK 21，下面两行分别会打印什么？把变量 `key` 声明成 `final`，结果会变吗？

```java
List<Integer> key = new ArrayList<>();
key.add(1);
Map<List<Integer>, String> map = new HashMap<>();
map.put(key, "JavaGuide");
key.add(2);
System.out.println(map.get(key));
System.out.println(map.size());
```

::: details 查看输出和查找过程

依次打印 `null` 和 `1`。插入时列表是 `[1]`，节点保存了根据当时的 `hashCode()` 算出的哈希值。加上 2 后，列表变成 `[1, 2]`，哈希值也变了。用新值定位桶、匹配节点，找不到原来那条记录，可它还在 Map 里。

`final` 只能限制变量重新赋值，照样可以调用 `key.add(2)`。这里可以在插入时用 `List.copyOf(key)` 保存当时的内容，以后用 `List.of(1)` 查询。

[复习 HashMap 的 put 和 get](../java/collection/hashmap-source-code.md)

:::

## 再试试这 5 道面试题

### 联合索引能省掉排序吗？

订单表有索引 `(user_id, status, created_at)`。查某个用户最近的 20 笔已支付订单，可以利用索引顺序吗？去掉状态条件呢？

::: details 查看索引里的排列顺序

前两列都固定时，MySQL 可以按时间反向扫描。去掉状态条件，同一个用户的订单先按状态分组，组内才按时间排序，直接扫这个索引得不到跨状态的时间顺序。

[复习 MySQL 联合索引](../database/mysql/mysql-index.md)

:::

### 同一个事务查两次余额，结果一样吗？

InnoDB 事务 A 普通查询读到 100 元，事务 B 把余额改成 80 元并提交。A 再查一次能读到多少？如果第二次用 `SELECT ... FOR UPDATE` 呢？

::: details 对比读已提交和可重复读

第二次普通查询，读已提交下能看到 80 元，可重复读下沿用第一次的读视图，仍是 100 元。换成加锁读，按题目给出的顺序，两种隔离级别下都读到 80 元。

[复习事务隔离级别](../database/mysql/transaction-isolation-level.md)

:::

### 热门商品缓存过期，加个随机时间管用吗？

几百个请求同时访问同一件商品。给缓存的过期时间加随机值能防止击穿吗？如果改成加锁查库，拿到锁后还要查缓存吗？

::: details 看看第二个拿到锁的请求会做什么

假设 A、B、C 三件商品的缓存原本都在第 10 秒过期。给过期时间加上随机值，三件商品的回源请求就有机会错开。

![三件商品的缓存原本都在第 10 秒过期，加入随机偏移后分别在第 10、11、12 秒过期](https://oss.javaguide.cn/projects/shared/cache-expiry-batch-jitter.webp)

可题目里几百个请求都在查商品 A。无论 A 在哪一秒过期，这些请求都可能同时去查数据库。

如果用锁来控制回源，第一个请求查完数据库、写回缓存、释放锁，第二个拿到锁的请求再查一次缓存，就不用重复查库了。

[复习缓存击穿和雪崩](../database/redis/redis-questions-02.md)

:::

### 方法加了 `@Transactional`，抛异常就会回滚吗？

没有外层事务，`submit()` 通过 `this.saveOrder()` 调用带事务注解的公开方法。写完订单抛出运行时异常，能回滚吗？换成调用另一个 Bean 呢？

::: details 看看调用有没有经过事务代理

Spring 默认的代理模式下，内部调用绕过了代理，注解没能开启事务。改成通过另一个 Bean 的事务代理调用，写入参与了该事务，运行时异常又抛出了方法，默认就会回滚。

[复习 Spring 事务管理](../system-design/framework/spring/spring-transaction.md)

:::

### 同一条支付消息收到两次，怎么避免重复加积分？

积分到账，消费者没来得及确认消息就宕机了。重投时先查流水再加分行不行？如果两个消费者同时查呢？

::: details 查看如何处理重复投递

两边可能都查不到。假设每笔订单只能发一次支付奖励，可以给流水加上 `(order_id, reward_type)` 唯一约束。先插流水再加积分，两步放进同一个数据库事务，提交后再确认消息。遇到唯一键冲突，核实这笔奖励已经发过就不再加分。

[复习消息可靠性与重复消费](../high-performance/message-queue/message-queue-interview-questions.md)

:::

## 答对了，换个条件还能答出来吗？

把第一道题的队列容量从 2 改成 1。现在第 4 个任务由新线程直接执行，第 6 个就会被拒绝。如果你刚才回答的是第 7 个，可以回去把那张表重新画一遍。

我在[《Java 面试指北》](../zhuanlan/java-mian-shi-zhi-bei.md)的「技术面试题自测篇」里，按 Java 基础、集合、并发、JVM、数据库等专题整理了更多自测题。每道题都用星号标出了复习优先级，附有提示和回答思路。卡住的时候可以先只看提示，给自己一次重新回答的机会。

![《Java 面试指北》技术面试题自测篇](https://oss.javaguide.cn/javamianshizhibei/self-test.png)

![自测题的提示和回答思路](https://oss.javaguide.cn/javamianshizhibei/self-test-key-points.png)

<!-- @include: @original-column.snippet.md -->
