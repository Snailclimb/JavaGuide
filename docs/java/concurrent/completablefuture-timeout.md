---
title: CompletableFuture 超时后，为什么另一个请求也拿到了默认值？
description: 用一个可运行的库存查询例子，比较 CompletableFuture 的 get(timeout)、orTimeout 和 completeOnTimeout，演示如何用 copy 或 thenApply 隔离不同调用方的超时处理。
category: Java
tag:
  - Java并发
head:
  - - meta
    - name: keywords
      content: CompletableFuture,超时处理,completeOnTimeout,orTimeout,copy,thenApply,TimeoutException
---

假设某款商品刚补货，库存接口返回了 8。商品页只等 50 毫秒，超时后按库存为 0 显示「暂时缺货」。奇怪的是，愿意多等一会儿的到货提醒服务也读到了 0，没发消息，日志里还找不到任何异常。

为了少查一次库存，两个调用方共用了同一个 `CompletableFuture<Integer>`。商品页直接在它上面调用了 `completeOnTimeout(0, 50, MILLISECONDS)`。**一旦超时处理抢先完成了这个 Future，所有等它返回的调用方都会拿到 0。**

## 库存明明是 8，提醒服务怎么读到了 0？

下面用 `stock.complete(8)` 模拟库存接口返回。先等页面拿到兜底值，再让库存结果回来。这样可以固定两件事的先后顺序，不用猜 `Thread.sleep()` 该写多少毫秒。

把代码保存为 `StockTimeout.java`，用 JDK 9 或更高版本编译运行。

```java
import java.util.concurrent.CompletableFuture;

import static java.util.concurrent.TimeUnit.MILLISECONDS;
import static java.util.concurrent.TimeUnit.SECONDS;

public class StockTimeout {
    public static void main(String[] args) throws Exception {
        run(false);
        run(true);
    }

    static void run(boolean isolate) throws Exception {
        CompletableFuture<Integer> stock = new CompletableFuture<>();
        CompletableFuture<Boolean> sendAlert = stock.thenApply(n -> n > 0);

        CompletableFuture<Integer> page = (isolate ? stock.copy() : stock)
                .completeOnTimeout(0, 50, MILLISECONDS);

        int shown = page.get(5, SECONDS);
        boolean accepted = stock.complete(8);
        System.out.printf("same=%b, page=%d, accepted=%b, alert=%b%n",
                page == stock, shown, accepted, sendAlert.get(5, SECONDS));
    }
}
```

```bash
javac StockTimeout.java
java StockTimeout
```

两次运行只有一处区别，第二次先对 `stock` 调用了 `copy()`。

```text
same=true, page=0, accepted=false, alert=false
same=false, page=0, accepted=true, alert=true
```

第一次的 `accepted=false` 解释了为什么会漏发提醒。即使提醒服务在商品页设置超时**之前**就注册了回调，回调也只能拿到 `stock` 的完成值。页面的定时任务先用 0 完成了 `stock`，`n > 0` 算出 `false`。随后 `stock.complete(8)` 返回 `false`，8 没能写进去。

第二次，定时任务完成的是页面自己的副本。原来的 `stock` 仍在等待，能接收 8，提醒服务也就能看到这次补货。

这里的 50 毫秒是页面愿意等待的时间。两处 `get(5, SECONDS)` 只是给演示程序设个等待上限，免得改错代码后一直阻塞。

## 三种超时写法分别影响谁？

可以把上面的例子再简化一点。先让超时发生，然后调用一次 `stock.complete(8)`，看它能不能成功。

| 在 `stock` 上调用                        | 如果一直没等到库存                     | 之后 `stock.complete(8)` 还能成功吗？ |
| ---------------------------------------- | -------------------------------------- | ------------------------------------- |
| `get(50, MILLISECONDS)`                  | 等待的线程抛出 `TimeoutException`      | 能，这一次等待结束了                  |
| `orTimeout(50, MILLISECONDS)`            | `stock` 以 `TimeoutException` 异常完成 | 不能                                  |
| `completeOnTimeout(0, 50, MILLISECONDS)` | `stock` 以 0 正常完成                  | 不能                                  |

在 OpenJDK 21 的[实现](https://github.com/openjdk/jdk/blob/jdk-21%2B35/src/java.base/share/classes/java/util/concurrent/CompletableFuture.java#L2749-L2779)里，`orTimeout` 和 `completeOnTimeout` 都把当前对象交给定时任务，最后都返回 `this`。所以即使给两个调用方分别设了 50 毫秒和 1 秒的超时，只要操作的是同一个对象，先完成的结果就对双方生效。

排查时还可以看异常出在哪一层。`get(50, MILLISECONDS)` 等超时，直接抛 `TimeoutException`。如果 `orTimeout` 已经让 `stock` 异常完成，再调用 `stock.get()`，抛出的是 `ExecutionException`，它的 `getCause()` 才是 `TimeoutException`。用 `completeOnTimeout` 成功写入默认值后，`get()` 会正常返回，单看异常计数就漏掉了这次超时。

## 超时应该加在哪一步？

如果页面需要原始库存数，可以像实验中那样先 `copy()`，再设置自己的超时。下面换用 `orTimeout`，对两次独立查询试试不同的调用顺序。

```java
// 先给共享对象设置超时，随后复制也来不及了
CompletableFuture<Integer> a = stock.orTimeout(50, MILLISECONDS).copy();

// 在另一次独立查询中，先复制，超时只影响当前调用方
CompletableFuture<Integer> b = otherStock.copy().orTimeout(50, MILLISECONDS);
```

在两次查询都超过 50 毫秒、定时任务都已生效的情况下，`a` 和 `b` 都会超时。区别要看原对象。此时 `stock.complete(8)` 会返回 `false`，而 `otherStock.complete(8)` 还能返回 `true`。

[`copy()`](<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CompletableFuture.html#copy()>) 会创建一个依赖原结果的新 Future。原查询先成功，副本也能拿到同一个值。副本先超时，原查询仍可正常完成。这个方法不会再发一次库存请求，也不会深拷贝结果对象。

页面其实只需要一段展示文案。可以直接利用 `thenApply` 返回的新阶段，把「暂时查不到」和「确认没货」区分开。

```java
CompletableFuture<String> badge = stock
        .thenApply(n -> n > 0 ? "有货" : "暂时缺货")
        .completeOnTimeout("库存待查", 50, MILLISECONDS);
```

定时任务从调用 `completeOnTimeout` 时开始计时。即使库存已经返回，只要文案转换还没完成，页面也可能拿到「库存待查」。如果文案阶段先因查询失败而异常完成，`completeOnTimeout` 也不会把失败改成正常结果。

最后还要给底层库存请求设置合理的超时。页面有了兜底文案，正在进行的网络调用仍可能占着连接，详见 [Java 线程池最佳实践](./java-thread-pool-best-practices.md)。

回到开头的例子。把超时处理移到文案阶段后，页面先显示「库存待查」，8 件库存稍后返回，提醒服务照常发消息。只有查到了真实的 0，页面才显示「暂时缺货」。

<!-- @include: @article-footer.snippet.md#support -->
