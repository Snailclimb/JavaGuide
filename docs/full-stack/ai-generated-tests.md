---
title: 如何判断 AI 生成的测试是否有效？
description: AI 写的测试都通过了，怎么确认原来的 Bug 确实修好了？结合订单导出、JUnit 参数化测试、JaCoCo 分支覆盖率和浏览器请求记录，介绍如何检查测试数据、断言、Mock 和异步测试。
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

**让 AI 修复一个 Bug，怎么判断它写的回归测试有没有用？**

我个人比较喜欢把复现问题和修复问题分开。先让 AI 补一条测试，在修复前的代码上跑一遍，看看它能不能把这个 Bug 测出来。再让 AI 修改实现，用同一条测试验证修复结果。

这里还得看一下**测试为什么失败**。订单列表筛选出了 23 条订单，点“导出全部”，文件里却只有第 2 页的 10 条。看到 `expected: <23> but was: <10>`，说明测试复现了少导订单的问题。要是报错说测试数据库连不上，导出的代码可能压根就没执行。

还有一点很容易忽略，**看一下 AI 在修复 Bug 的时候，有没有顺手把测试也改了。**

```diff
- assertEquals(23, ids.size());
+ assertFalse(ids.isEmpty());
```

这里的 `ids` 是从导出文件里读出来的订单号。改完之后，哪怕只导出了 1 条订单，测试也能通过。

## 如何检查 AI 生成的断言？

我一般先看两点，预期结果是怎么得出来的，实际结果又是从哪里拿到的。

### 下载了文件，怎么判断文件里的数据是对的？

把开头的 `assertEquals(23, ids.size())` 改回来，能发现少导了 13 条。要是少了一条，又重复导出了一条，总数还是 23 条。

**导出哪些订单，得根据筛选条件、用户的数据权限和事先准备好的测试数据来确定。** 如果从第 2 页的表格里读取预期的订单号，拿到的也只有 10 条，原来的代码照样能通过测试。

如果每笔订单只应该出现一次，对导出顺序没有要求，可以把预期和实际的订单号分别排序后逐一比较，也可以用一个 `Set` 记录还有哪些订单没核对。

```js
function check(ids, expected) {
  const missing = new Set(expected);

  for (const id of ids) {
    if (!missing.delete(id)) return "多出或重复的订单号 " + id;
  }
  return missing.size ? "缺少订单号 " + [...missing].join(",") : "通过";
}
```

每读到一个订单号，就从集合中删除一次。订单号原本就不在集合里，或者之前已经删过了，`delete()` 都会返回 `false`。

![读到第二个 2 号订单时，3 号订单还没核对](./images/ai-generated-tests/export-order-ids.svg)

回到开头的订单列表。测试账号只能查看本部门的订单，筛选条件是 `keyword=Java` 和 `status=paid`。符合条件的是 1～23 号订单，按订单号从小到大分页，每页 10 条。

我建议大家再准备 3 条**不应该导出来**的订单，每条只改一个条件。

- 24 号订单还没支付。
- 25 号订单不包含关键词 `Java`。
- 26 号订单属于其他部门。

把上面的函数和下面这段代码放到浏览器控制台里跑一下。

```js
const expected = Array.from({ length: 23 }, (_, i) => String(i + 1));

console.log(check(expected.slice(10, 20), expected)); // 缺少 1～10 号和 21～23 号
console.log(check([...expected].reverse(), expected)); // 通过
console.log(check([...expected.slice(0, 22), "22"], expected)); // 多出或重复的订单号 22
console.log(check([...expected.slice(0, 22), "26"], expected)); // 多出或重复的订单号 26
```

最后两组都是 23 条，核对订单号才能发现，一组重复导出了 22 号，另一组混进了其他部门的 26 号。

用 Playwright 测试时，在第 2 页点“导出全部”，从实际下载的文件里读出订单号，统一按字符串处理，再断言 `expect(check(ids, expected)).toBe("通过")`。只在控制台打印结果，测试框架可不知道这条测试应该失败。

核对订单号还有个好处。少了第 1 页和第 3 页的订单，可以先查[导出请求有没有带上分页参数](./frontend-backend-interaction-interview-questions.md#点击导出全部-为什么只导出了第-2-页)。多出了 24 号订单，可以先查 `status=paid` 这个条件有没有生效。

### 预期结果是怎么得出来的？

把现有代码发给 AI，让它补单元测试，大家可以留意一下有没有这种写法。

```java
int expected = price * discount / 100;
assertEquals(expected, calculatePrice(price, discount));
```

如果 `calculatePrice` 里用的也是这个公式，哪怕取整方式写错了，预期和实际的结果还是一样。

这里的金额以分为单位，打八五折，按业务要求不足 1 分的部分向上取整。99 分打完折是 84.15 分，应该收 85 分。Java 里的整数除法 `99 * 85 / 100` 算出来却是 84。

![测试照抄整数除法，预期和实际都少算了 1 分](./images/ai-generated-tests/discount-assertion.svg)

我更建议直接把根据业务规则算好的结果写进断言里。

```java
assertEquals(85, calculatePrice(99, 85));
assertEquals(85, calculatePrice(100, 85));
```

为什么还要测一下 100 分？如果直接在整数除法的结果上加 1，第一条测试就通过了。100 分打完折刚好是 85 分，再加 1 就多收了 1 分。

## 测试覆盖率越高，测试效果就越好吗？

**覆盖率可以帮咱们找出哪些代码还没执行到。至于执行之后的结果对不对，就得看测试数据和断言了。**

规定 60 分及格，下面的代码把 `>=` 写成了 `>`。

```java
class Score {
    static boolean passed(int score) {
        return score > 60;
    }
}
```

用 JUnit 的参数化测试，分别拿 59 分和 61 分测一下。

```java
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ScoreTest {
    @ParameterizedTest
    @CsvSource({"59, false", "61, true"})
    void testPassed(int score, boolean expected) {
        assertEquals(expected, Score.passed(score));
    }
}
```

59 分返回 `false`，61 分返回 `true`，两个分支都执行到了。把 `>` 换成 `>=`，这两条测试的结果也不会变。

![59 分和 61 分的测试都通过了，只有 60 分能区分这两种写法](./images/ai-generated-tests/score-boundary.svg)

给 `@CsvSource` 加上刚好 60 分这组数据。

```java
@CsvSource({"59, false", "60, true", "61, true"})
```

我用 JDK 21、JUnit 6.0.3 和 JaCoCo 0.8.13 测了一下。

| 判断条件      | 测试数据   | 失败的测试 | `passed` 方法的分支覆盖率 |
| ------------- | ---------- | ---------- | ------------------------- |
| `score > 60`  | 59、61     | 无         | 100%                      |
| `score > 60`  | 59、60、61 | 60 分      | 100%                      |
| `score >= 60` | 59、60、61 | 无         | 100%                      |

没有现成的 Bug，也可以在本地故意把一行正确的代码改错，看看哪条测试会失败。像上面这样把 `>=` 改成 `>`，就能检查测试有没有漏掉这个边界值。

这种方法叫做**变异测试（Mutation Testing）**。Java 项目可以用 PIT 自动生成这类改动，再运行对应的测试。

## 哪些地方适合用 Mock？

我建议先想好这条测试要检查什么。以修改用户昵称为例，同样点一下“保存”，想验证的功能不同，写出来的测试也不一样。

| 想验证什么                   | 可以怎么测                                                           |
| ---------------------------- | -------------------------------------------------------------------- |
| 前端发送的请求是否正确       | 拦截浏览器发出的请求，检查方法、地址和请求体，再返回模拟响应         |
| 更新语句是否只修改了指定用户 | 执行实际的更新语句，再查测试库里相关用户的昵称                       |
| 刷新页面之后能否看到新昵称   | 浏览器连上测试环境，修改昵称，保存成功后刷新页面，再检查页面上的昵称 |

### 用 MockMvc 测试，后端的业务逻辑会执行吗？

MockMvc 可以在不启动 HTTP 服务器的情况下测试 Spring MVC 接口。至于业务逻辑有没有执行，得看给 Controller 注入的是什么。

注入真实的 Service，调用时就会执行业务代码。如果把 Service 也 Mock 掉，让它直接返回“修改成功”，这条测试就走不到更新数据库的代码了。

![Mock 掉 Service 后，测试无法发现更新语句漏写了 WHERE](https://oss.javaguide.cn/github/javaguide/full-stack/mock-service-boundary.webp)

### 接口返回 200，能说明修改成功了吗？

即使用了真实的 Service 和数据库，也得看看测试最后断言了什么。

```java
mockMvc.perform(patch("/users/1")
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"nickname\":\"JavaGuide\"}"))
    .andExpect(status().isOk());
```

在 H2 数据库里准备两个用户，1 号叫 Alice，2 号叫 Bob。每次从相同的初始数据开始，后端把请求中的昵称原样返回，分别用下面三种方式处理更新。

| 后端怎么处理                 | 1 号用户的昵称 | 2 号用户的昵称 |
| ---------------------------- | -------------- | -------------- |
| 按用户 ID 更新               | JavaGuide      | Bob            |
| 忘了执行 `UPDATE`            | Alice          | Bob            |
| `UPDATE` 漏了 `WHERE id = ?` | JavaGuide      | JavaGuide      |

三次请求都返回 200，响应体也都是 `{"nickname":"JavaGuide"}`。只查 1 号用户，能发现忘了更新。**再断言 2 号用户的昵称仍然是 Bob，才能发现误更新了其他用户。**

## 异步代码怎么测？多等几秒就可以了吗？

先后发出 A、B 两个查询请求，要求页面最终显示 B 的结果。测试里写了个 `sleep(1000)`，等 1 秒之后检查页面，显示的确实是 B。

大家看一下这时候的 Network 面板。

![检查页面时 B 已返回，先发出的 A 还处于 pending 状态](https://oss.javaguide.cn/github/javaguide/full-stack/network-async-pending.webp)

为了复现[旧请求覆盖新数据](./vue-react-for-backend.md#先发出去的请求后返回-如何避免旧数据覆盖新数据)的问题，我让接口收到 A 时等 2.4 秒再返回，收到 B 时只等 90 毫秒。页面上哪个请求返回了就显示哪个请求的结果。

测试通过的时候，A 还在等响应。等它把 B 的结果覆盖掉，测试早就结束了。

![测试在第 1 秒结束，A 在 2.4 秒后覆盖了 B 的结果](./images/ai-generated-tests/early-assertion.svg)

把等待时间改成 3 秒，这次能测出来。换个环境，请求慢一点，同样的问题还可能漏掉。

更稳妥的做法是让测试控制两个请求的返回顺序。先让 B 返回，等页面显示 B 的结果，再让 A 返回。**等页面处理完 A 的响应，再检查一次，显示的应该依然是 B。**

## 让 AI 修复 Bug 时，如何检查它对测试的修改？

修改断言不一定有问题。需求从“导出本页”改成“导出全部”，预期条数从 10 改成 23 就很合理。要是需求没变，原来要核对订单号，现在只要文件里有数据就算通过，就得问问为什么了。

让 AI 修复 Bug 时，可以先把要求说清楚。

> 先只补一条能复现问题的回归测试，把实际执行的测试命令、失败的断言、预期值和实际值发给我。测试里哪些地方用了 Mock，也一起说明一下。

AI 修复之后，记得在测试报告里找一下刚才那条回归测试。只看失败的测试有 0 条，很容易漏掉一种情况，**那条测试被跳过了。**

<!-- @include: @article-footer.snippet.md -->
