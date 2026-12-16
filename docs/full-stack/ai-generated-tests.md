---
title: 如何判断 AI 生成的测试是否有效？
description: 通过 JUnit 和 JaCoCo 实测说明分支覆盖率达到 100% 为什么仍会漏掉 Bug，结合断言、边界值、Mock、接口测试和浏览器测试，介绍如何检查 AI 生成的测试用例。
category: 全栈开发实战
tag:
  - AI 编程
  - 自动化测试
  - Spring Boot
  - 前后端交互
head:
  - - meta
    - name: keywords
      content: AI生成测试,单元测试,JUnit,JaCoCo,分支覆盖率,回归测试,变异测试,MockMvc,Playwright,端到端测试
---

假设有这么个需求，考试成绩大于等于 60 分就算及格。AI 生成的代码如下。

```java
class Score {
    static boolean passed(int score) {
        return score > 60;
    }
}
```

这个 Bug 大家一眼就能看出来，60 分竟然不及格！

再来看一下 AI 给这个方法写的单元测试。

```java
class ScoreTest {
    @ParameterizedTest
    @CsvSource({"59, false", "61, true"})
    void testPassed(int score, boolean expected) {
        assertEquals(expected, Score.passed(score));
    }
}
```

两条测试都能通过，这个应该没什么疑问。**那这个方法的分支覆盖率是多少呢？**

100%。

## 测试覆盖率越高，测试效果就越好吗？

### 为什么分支覆盖率达到了 100%，还有 Bug 没测出来？

上面的代码用到了 JUnit 的[参数化测试](https://docs.junit.org/current/writing-tests/parameterized-classes-and-tests.html)。`@CsvSource` 提供了两组参数，分别用 59 分和 61 分执行一次 `testPassed` 方法。

59 分返回 `false`，61 分返回 `true`，两个分支都执行到了。咱们把 `score > 60` 改成 `score >= 60`，这两条测试的结果会变吗？

![59 和 61 分时两种写法的结果相同，只有测到 60 分才能发现把大于等于写成了大于](./images/ai-generated-tests/score-boundary.svg)

看中间这一列，只有拿 60 分来测，才能区分这两种写法。咱们给 `@CsvSource` 加一组参数。

```java
@CsvSource({"59, false", "60, true", "61, true"})
```

我用 JDK 21、JUnit 6.0.3 和 [JaCoCo](https://www.jacoco.org/jacoco/trunk/doc/counters.html) 0.8.13 跑了一下。加上这组参数，`score > 60` 的写法没通过 60 分这条测试，换成 `score >= 60`，3 条测试全部通过。两种写法中，`passed` 方法的分支覆盖率一直都是 100%。

**测试覆盖率可以帮咱们找出哪些代码还没有执行到。至于执行之后的结果对不对，就得看测试数据和断言了。**

### 怎么知道一条测试有没有用？

有个比较简单的办法，故意把一行正确的代码改错，看看哪条测试会失败。

比如，金额大于等于 100 元免运费，把 `>=` 改成 `>`。查询时按创建时间倒序排列，把 `DESC` 改成 `ASC`。假如测试依然全部通过，先看看测试里有没有刚好 100 元的数据，返回的两条记录的创建时间是不是相同，断言里有没有检查返回顺序。

这种通过修改程序来检查测试能否发现错误的方法叫做**变异测试（Mutation Testing）**。Java 项目可以了解一下 [PIT](https://pitest.org/quickstart/mutators/)，把 `>=` 换成 `>` 就是它支持的一种变异操作。

实际开发中，假如已经有一个能稳定复现的 Bug，原来的错误代码就是现成的例子。让 AI 先补回归测试，拿**同一份测试**在修复前后各跑一次即可。

有一点需要注意，修复前的测试失败了，也得看一下为什么失败。预期拿到 23 条数据，实际只拿到了 10 条，和测试数据库连不上导致测试失败，完全是两回事。

## 如何检查 AI 生成的断言？

### 预期结果是怎么得出来的？

假设你让 AI 测试一个计算折扣的方法，它给出了类似下面这样的代码。

```java
int expected = price * discount / 100;
assertEquals(expected, calculatePrice(price, discount));
```

点进 `calculatePrice` 一看，里面的代码和计算 `expected` 的代码一模一样。

这里的金额以分为单位，`discount` 为 85 表示打八五折。假如商品价格为 99 分，打完折是 84.15 分，最后应该支付 84 分还是 85 分？

假如业务规定不足 1 分的部分要向上取整，咱们来看看，直接照着方法的实现计算 `expected`，会漏掉什么问题。

![99 分打八五折是 84.15 分。测试照抄方法里的整数除法，预期和实际都是 84 分。按需求向上取整，预期是 85 分，断言才会失败](./images/ai-generated-tests/discount-assertion.svg)

在 Java 里，`99 * 85 / 100` 的结果是 84。`calculatePrice` 和测试里的 `expected` 都是这么算的，断言当然能通过。咱们把按需求算出来的 85 分直接写进断言里试试。

```java
assertEquals(85, calculatePrice(99, 85));
```

有些朋友喜欢直接把方法的实现发给 AI，让它补单元测试。我建议把需求里规定的计算方式、取整规则、几个已经确认过的输入和输出也一并给它。只看现有实现，AI 怎么知道舍弃这 0.15 分到底是不是个 Bug 呢？

### 接口返回 200，能说明修改成功了吗？

拿修改用户昵称来说，下面这条 [MockMvc](https://docs.spring.io/spring-framework/reference/testing/mockmvc.html) 测试检查了什么？

```java
mockMvc.perform(patch("/users/1")
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"nickname\":\"JavaGuide\"}"))
    .andExpect(status().isOk());
```

它检查了 HTTP 状态码是不是 200。假如后端把请求中的昵称原样返回，却忘记执行更新语句，即使再加一条断言，判断响应中的昵称是不是 `JavaGuide`，测试也能通过。

咱们在 H2 数据库里准备两个用户，1 号用户叫 Alice，2 号用户叫 Bob。每次都从这两条数据开始，分别用下面三种写法处理同一个请求，执行完再查一次数据库。

| 后端怎么处理                 | 1 号用户的昵称 | 2 号用户的昵称 |
| ---------------------------- | -------------- | -------------- |
| 按用户 ID 更新               | JavaGuide      | Bob            |
| 忘了执行 `UPDATE`            | Alice          | Bob            |
| `UPDATE` 漏了 `WHERE id = ?` | JavaGuide      | JavaGuide      |

三次请求返回的状态码都是 200，响应体也都是 `{"nickname":"JavaGuide"}`。

**为什么还要查一下 2 号用户？** 只查 1 号用户，能发现忘了更新。至于有没有把其他用户的昵称也给改了，得看第 3 行。

### 下载了文件，怎么判断文件里的数据是对的？

之前在[前后端交互常见面试题](../interview-preparation/frontend-backend-interaction-interview-questions.md#如何判断-ai-生成的测试用例是否有效)中提到过，测试导出功能时，可以把文件中的订单号取出来，和预期的订单号分别排序后逐一比较。

**不排序可以吗？** 假设每个订单只应该出现一次，导出顺序没有要求。应该导出的是 1、2、3 号订单，实际拿到的却是 1、2、2。光看条数还真发现不了。

大家可以在浏览器控制台运行下面这段代码。

```js
function check(ids) {
  const expected = ["1", "2", "3"];
  const missing = new Set(expected);

  for (const id of ids) {
    if (!missing.delete(id)) return "多出或重复的订单号 " + id;
  }
  return missing.size ? "缺少订单号 " + [...missing].join(",") : "通过";
}

console.log(check(["3", "2", "1"])); // 通过
console.log(check(["1", "2"])); // 缺少订单号 3
console.log(check(["1", "2", "4"])); // 多出或重复的订单号 4
console.log(check(["1", "2", "3", "4"])); // 多出或重复的订单号 4
console.log(check(["1", "2", "2"])); // 多出或重复的订单号 2
```

这里利用了 [`Set.delete()`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Set/delete) 的返回值。每读一个订单号，就从待核对的集合中删除一次。订单号原本就不在集合里，或者已经删除过一次，再删除就会返回 `false`。

再看最后一组数据。每次执行 `missing.delete(id)` 之后，集合里还剩下哪些订单号？

![依次读到订单号 1、2、2，第三次删除返回 false。2 号订单重复了，3 号订单却没导出来](./images/ai-generated-tests/export-order-ids.svg)

第二次读到 2 号订单时，待核对的集合里只剩下 3 了。图中能看出 2 号重复了，3 号漏掉了。`check` 遇到重复的 2 就直接返回了，所以只会提示“多出或重复的订单号 2”。

假如 4 号订单属于其他部门，把部门限制去掉，导出的结果里多了 4 号，就能检查出来。反过来，如果测试库里只有本部门的订单，有没有部门限制，导出结果都一样。

用 [Playwright](https://playwright.dev/docs/downloads) 测试下载功能时，记得从实际下载的文件里读出订单号，再加上 `expect(check(ids)).toBe("通过")` 这样的断言。只在控制台打印一句“缺少订单号 3”，测试框架可不知道这条测试应该失败。

## 哪些地方适合用 Mock？

### Mock 掉了什么，测试还能检查什么？

写[单元测试](../system-design/basis/unit-test.md)的时候，为了隔离外部依赖，经常会用到 Mock。至于哪些地方适合用 Mock，得看你想验证的是什么。

就拿前面修改昵称的例子来说。同样点一下“保存”按钮，下面三条测试能发现的问题就不一样。

| 想验证什么                                            | 可以怎么测                                                             |
| ----------------------------------------------------- | ---------------------------------------------------------------------- |
| 页面发的是不是 `PATCH /users/1`，请求体中有没有新昵称 | 拦截浏览器发出的请求，检查请求方法、地址和请求体，再返回模拟响应       |
| 更新语句有没有误改其他用户的昵称                      | 让请求经过实际的业务逻辑，执行 SQL，再查测试库里两个用户的昵称         |
| 用户刷新页面之后看到的是不是新昵称                    | 浏览器连上测试环境，修改昵称，保存成功之后刷新页面，再检查页面上的昵称 |

比如第一条，即使后端代码一行都还没写，也能测出前端是不是把 `nickname` 错写成了 `name`。要想发现 `UPDATE` 漏写了 `WHERE`，那就得执行实际的更新语句了。

**用 MockMvc 测试，后端的业务逻辑会执行吗？**

MockMvc 可以在不启动 HTTP 服务器的情况下测试 Spring MVC 接口。假如注入 Controller 的是实际的 Service，调用时就会执行业务代码。假如 AI 把 Service 也 Mock 掉了，让它直接返回“修改成功”，那这条测试自然就走不到更新数据库的代码了。

再来看前面漏写了 `WHERE` 的那条 `UPDATE` 语句。把 Mock 的 Service 换成真实的 Service，测试就一定能发现问题吗？

![两次请求都返回 200，Mock 掉 Service 时没有执行 SQL，真实的 Service 执行更新时漏写了 WHERE，误改了 2 号用户的昵称](https://oss.javaguide.cn/github/javaguide/full-stack/mock-service-boundary.webp)

只检查状态码是不是 200，两条测试都能通过。要是再查一下数据库，断言 2 号用户的昵称仍然是 `Bob`，右边这条测试就通不过了。

### 异步代码怎么测？多等几秒就可以了吗？

先后发出 A、B 两个查询请求，要求页面最终显示 B 的结果。假如 AI 在测试中加了个 `sleep(1000)`，等一秒钟再检查页面内容，这条测试有什么问题？

为了方便大家观察，我让同一个查询接口在收到 A 时等 2.4 秒再返回，收到 B 时只等 90 毫秒。页面上故意留了个 Bug，哪个请求返回了就显示哪个请求的结果。下面是发出请求 1 秒左右的 Network 面板。

![检查页面时，查询 B 的请求已经返回 200，先发出去的查询 A 还处于 pending 状态](https://oss.javaguide.cn/github/javaguide/full-stack/network-async-pending.webp)

一秒钟过去了，页面上显示的确实是 B，测试通过了。大家看第一行，A 还是 `(pending)`。等 A 返回、把 B 的结果覆盖掉的时候，测试早就结束了。

可以让测试控制两个请求的返回顺序。先让 B 返回，等页面显示了 B 的结果，再让 A 返回，等 A 对应的处理逻辑执行完，再检查页面上显示的内容。有兴趣的朋友可以看看 [Vue 和 React 中如何处理请求乱序](./vue-react-for-backend.md#先发出去的请求后返回-如何避免旧数据覆盖新数据)。

顺便再测一种情况，B 成功了，A 最后报错。列表里的数据没变，页面上却弹出来一个错误提示，这种情况同样需要处理。

## 让 AI 修复 Bug 时，如何检查它对测试的修改？

看一下代码改动，有时候比看测试报告更容易发现问题。比如，修复导出数据不完整的问题时，AI 顺便把测试也改了。

```diff
- assertEquals(23, ids.size());
+ assertFalse(ids.isEmpty());
```

改完之后，哪怕只导出 1 条，这个测试也能通过。

当然，需求变了，测试的预期结果也应该跟着变。假如原来的需求是导出当前页，现在改成导出全部筛选结果，原来断言有 10 条，改成 23 条就很合理。关键是这个预期值能不能从需求和测试数据中独立得出来。

我个人比较喜欢把复现问题和修复问题分开。比如同一个 Bug，可以先让 AI 做这样一件事。

> 先只补一条能复现问题的回归测试。把实际执行的测试命令、失败的断言、预期值和实际值发给我。测试里哪些地方用了 Mock，也一起说明一下。

确认测试确实因为这个 Bug 失败了，再让它修改实现。最后自己留一组数据试试。比如 60 分及格，测试里已经有了 59、60、61 分。现在把及格线改成可以配置的，配置成 70 分，原来那几条测试还够用吗？

把及格线设为 70 分，拿 60 分再测一次就知道了。假如程序里还把及格线写死成了 60，这条测试就能把问题找出来。

<!-- @include: @article-footer.snippet.md -->
