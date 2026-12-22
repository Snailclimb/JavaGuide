---
title: 接口如何保证向后兼容？
description: 介绍接口向后兼容的常见问题，包括请求参数和响应字段的增删、字段类型和枚举值的变化、Jackson 的 @JsonProperty 和 @JsonAlias、灰度发布和回滚，以及如何验证新旧版本能否配合使用。
category: 全栈开发实战
tag:
  - 接口设计
  - Spring Boot
  - Jackson
  - AI 编程
head:
  - - meta
    - name: keywords
      content: 接口向后兼容,接口兼容性,API版本管理,Spring Boot,Jackson,JsonProperty,JsonAlias,MockMvc,灰度发布,接口测试
---

**接口向后兼容（Backward Compatibility）**，简单来说，就是接口升级了，原来的调用方不改代码，依然能按原来的约定使用它。

比如，前后端约好同时发版，把昵称字段从 `name` 改成 `displayName`。**用户在发版前打开的页面怎么办？** 它再次查询用户信息时，读的还是 `user.name`，新接口却只返回了 `displayName`。

这篇文章就和大家聊聊，给接口加参数、改字段名时怎么兼容旧版本，前后端按什么顺序发布，回滚时又有哪些地方容易出问题。

## 请求参数和响应字段

### 如何给接口增加一个请求参数？

给接口加参数，我建议大家先想一下，**老版本的页面不传这个参数，接口还能不能按原来的约定返回数据？**

原来列表接口每页固定返回 10 条数据，现在想让前端通过 `pageSize` 指定每页返回多少条。为了兼容旧页面，可以把 `pageSize` 设为非必填，默认值沿用原来的 10。

用 Spring MVC 的 `@RequestParam` 接收参数时，下面两种写法只有第二种符合要求。

```java
// 写法一
@RequestParam("pageSize") int pageSize

// 写法二
@RequestParam(name = "pageSize", defaultValue = "10") int pageSize
```

第一种写法中，`pageSize` 默认必传。原来的请求没带这个参数，按照 Spring MVC 默认的异常处理方式，会返回 400。

第二种写法指定了默认值 10，旧页面可以继续用原来的请求，新页面传入 `pageSize=20` 就能每页查 20 条。

**如果接口原来一次返回全部数据呢？**

![不传 pageSize 时，原来分页和不分页的两个接口改动前后的返回条数](https://oss.javaguide.cn/github/javaguide/full-stack/page-size-default.webp)

同样是设置默认值 10，原来能查到的 100 条数据，现在只能查到 10 条了。接口照样返回 200，可原来的调用方压根就不知道还有第 2 页。

这种情况下，我更建议单独提供一个分页接口，逐步把原来的调用方迁移过去。

### 响应中增加一个字段，一定能向后兼容吗？

得看调用方怎么处理不认识的字段。

原来接口只返回 `{"name":"Guide"}`，现在多返回了一个 `age`。前端用 `user.name` 取昵称，不受影响。如果调用方用 JSON Schema 校验响应，只声明了 `name`，还设置了 `additionalProperties: false`，校验就会失败。

Java 项目也得看实际的反序列化配置。我用 `new ObjectMapper()` 把 `{"name":"Guide","age":18}` 转成 `record User(String name) {}`，Jackson 2.17.0 抛出了 `UnrecognizedPropertyException`，Jackson 3.1.8 则正常拿到了 `User[name=Guide]`。

排查时，建议大家直接看调用方用的 `ObjectMapper` 有没有开启 `FAIL_ON_UNKNOWN_PROPERTIES`。Spring Boot 3.5 自动配置的 `ObjectMapper` 默认就关闭了这个选项，即使用的是 Jackson 2，也会忽略多出来的 `age`。

### 字段可以为 null 和字段可以不返回有什么区别？

**字段是否必须出现，和字段的值能不能为 `null`，是两回事。**

用 OpenAPI 3.1 描述一个必须返回但允许为 `null` 的备注字段，可以这么写。

```yaml
type: object
required: [remark]
properties:
  remark:
    type: [string, "null"]
```

`required` 要求响应中必须有 `remark`，`type` 允许它的值是字符串或者 `null`。因此，`{"remark":null}` 和 `{"remark":""}` 都符合要求，`{}` 就不符合了。

前端可以用 `Object.hasOwn()` 判断对象自身有没有这个属性。

```js
const a = { remark: null };
const b = {};

console.log(a.remark); // null
console.log(b.remark); // undefined
console.log(Object.hasOwn(a, "remark")); // true
console.log(Object.hasOwn(b, "remark")); // false
```

修改个人资料时，这个区别也很重要。接口约定不传 `remark` 表示保留原来的备注，传 `"remark": null` 表示清空备注。公共请求方法要是把所有值为 `null` 的字段都过滤掉了，备注就只能修改，没法清空。

![过滤掉值为 null 的 remark 后，清空备注变成了保留原备注](./images/spring-dto-compatibility/remark-update.svg)

遇到这种问题，先打开浏览器开发者工具的 Network 面板，看看实际发出去的请求体。要是传给请求方法的值是 `{ remark: undefined }`，即使没做任何过滤，[用 `JSON.stringify()` 转成 JSON](./javascript-typescript-for-backend.md#null-和-undefined-有什么区别) 后也只剩下 `{}`。

## 字段类型、枚举值和业务含义

### 把数字类型的 ID 改成字符串有什么影响？

为了避免 Java 的 `Long` 传给前端时出现[精度丢失](./frontend-backend-interaction-interview-questions.md#java-的-long-传给前端为什么可能丢失精度)，新接口可以约定用字符串返回 ID。已有接口直接改类型，即使 ID 只有一位数，也可能影响原来的代码。

```js
const selectedIds = [1, 2, 3];

console.log(selectedIds.includes(1)); // true
console.log(selectedIds.includes("1")); // false
```

表格用 `selectedIds.includes(user.id)` 判断一行有没有被选中。原来选中的 ID 是数字 `1`，接口现在返回字符串 `"1"`，这一行就不打勾了。

列表、详情等多个接口都返回同一个 ID 的话，建议统一字段类型。改动之前，别忘了检查前端保存和比较 ID 的地方。

### 给枚举增加一个值有什么影响？

- 给**请求参数**增加可选值，只要原来的取值和默认行为不变，旧调用方一般不受影响。
- 给**响应字段**增加枚举值，旧调用方可能无法反序列化，也可能把新值当成了原来的某个值。

下面这张图中，接口返回的用户状态是 `LOCKED`（已锁定），页面上显示的却是“已启用”。

![接口返回 LOCKED，旧页面显示已启用](https://oss.javaguide.cn/github/javaguide/full-stack/network-locked-response.webp)

原来只有启用和禁用两种状态，页面是这么写的。

```js
function getStatusText(status) {
  return status === "DISABLED" ? "已禁用" : "已启用";
}
```

只要传进来的值和 `DISABLED` 不相等，返回的都是“已启用”。

我建议把每种已知状态对应的文案列出来，碰到不认识的值就显示“未知状态”。如果客户端遇到未知枚举值会直接报错，还得先让它能正常解析响应。

### 字段名和类型都没变，接口就一定兼容吗？

不一定。金额和时间尤其容易出问题。

- `amount` 一直是整数，单位从分改成了元。旧页面还在除以 100，100 元就显示成了 1 元。
- `expireTime` 一直是时间戳，单位从毫秒改成了秒。前端调用 `new Date(expireTime)` 时，传进去的数字依然会被当成毫秒。

新设计的接口，我更建议直接在字段名中体现单位，比如 `amountInCents`、`expireTimeMillis`。已经对外提供的字段，别在原来的名字下面悄悄换个单位。

## 接口字段改名，如何兼容新旧页面？

改字段名之前，先分清楚改的是请求还是响应。请求里，旧页面还在传 `name`，后端得能读到它。响应里，旧页面还在读 `user.name`，后端就得继续返回 `name`。下面用 Jackson 演示这两种情况。

### 加了 @JsonAlias，为什么旧页面还是读不到昵称？

**`@JsonAlias` 只在反序列化时起作用。** 它能让后端读懂旧页面提交的 JSON，没法让响应里多出一个旧字段。

假设昵称在 Java 中的属性名从 `name` 改成了 `displayName`。如果只想改 Java 代码，对外依然返回 `{"name":"Guide"}`，用 `@JsonProperty` 指定 JSON 字段名即可。

```java
public record UserVO(@JsonProperty("name") String displayName) {}
```

如果新旧页面分别提交 `{"displayName":"Guide"}` 和 `{"name":"Guide"}`，可以给接收请求的对象加上 `@JsonAlias`。

```java
public record UpdateUserRequest(@JsonAlias("name") String displayName) {}
```

两种请求都能让 `request.displayName()` 拿到 `"Guide"`。把这个对象再转成 JSON，输出的就只有 `displayName` 了。

![JsonAlias 允许读入两个字段名，输出时只有 displayName](./images/spring-dto-compatibility/json-alias.svg)

这里说的是 Jackson 处理的 JSON 请求体。要兼容 URL 上的 `?name=Guide` 和 `?displayName=Guide`，还得看 Controller 是怎么接收请求参数的。

### 如何让接口同时返回新旧两个字段？

可以给返回对象增加一个 `name()` 方法，直接返回 `displayName` 的值。两个字段共用一份数据，修改昵称时也就不用担心只改了其中一个。

```java
public record UserVO(String displayName) {
    @JsonProperty("name")
    public String name() {
        return displayName;
    }
}
```

下面是我用 MockMvc 测出来的结果。测试环境是 JDK 21、Spring Boot 4.1.3 和 Jackson Databind 3.1.8。两个注解都指定了旧字段名 `name`，没有额外配置字段命名和空值过滤规则。

| Java 中的写法              | 返回 `name` | 返回 `displayName` |
| -------------------------- | ----------- | ------------------ |
| 属性直接改名               | 否          | 是                 |
| 加 `@JsonAlias`            | 否          | 是                 |
| 加 `@JsonProperty`         | 是          | 否                 |
| 增加带注解的 `name()` 方法 | 是          | 是                 |

上面的代码用 `record` 定义请求和响应对象。项目还在用 JDK 8 或者 11 的朋友，可以在普通 Java 类上使用这两个注解。

## 灰度发布和回滚

### 前后端一起发版，为什么还会有兼容性问题？

**发版之后，用户已经打开的页面可能还在执行旧的 JavaScript 代码。** 反过来，后端有多个实例时，灰度发布期间新页面的请求也可能分配给还没升级的实例。

![发版前打开的页面仍然读取 name，新接口只返回 displayName](https://oss.javaguide.cn/github/javaguide/full-stack/old-tab-new-api.webp)

这里约定页面读不到昵称时显示“暂无昵称”。前后端都直接把 `name` 换成 `displayName`，用昵称为 `Guide` 的用户测试，会得到下面的结果。

| 页面 | 旧接口   | 新接口   |
| ---- | -------- | -------- |
| 旧版 | Guide    | 暂无昵称 |
| 新版 | 暂无昵称 | Guide    |

平时联调容易漏掉的恰好是**旧页面调用新接口、新页面调用旧接口**这两种情况。测试时记得选一个填了昵称的用户。昵称本来就为空的话，四种组合都显示“暂无昵称”，光看页面还真发现不了问题。

### 接口字段改名，先发前端还是先发后端？

**改请求字段名，先发后端。** 先让后端同时支持 `name` 和 `displayName`，等所有实例都升级了，再让前端改用 `displayName`。

![新旧页面并存时，回滚后的后端仍需支持两个请求字段名](./images/spring-dto-compatibility/request-field-rollback.svg)

只要还有新页面在用，后端就不能单独回滚到只认识 `name` 的版本。建议保留一个能同时接收新旧字段的版本，方便回滚。

**改响应字段名，先看旧客户端能不能忽略多余的字段。** 可以忽略的话，后端先同时返回新旧字段，再逐步升级客户端。

前端也可以先发一个兼容两种响应的版本。假设接口约定一定会返回昵称，允许昵称为 `null`，可以在读取响应的地方统一处理。

```js
function getDisplayName(user) {
  if (Object.hasOwn(user, "displayName")) return user.displayName;
  if (Object.hasOwn(user, "name")) return user.name;
  throw new Error("接口没有返回昵称字段");
}

console.log(getDisplayName({ name: "Guide" })); // Guide
console.log(getDisplayName({ displayName: null })); // null
```

这里为什么不用 `user.displayName ?? user.name`？对于 `{"displayName":null}`，这段表达式会去读不存在的 `name`，得到 `undefined`。要保留接口返回的 `null`，就得先判断属性在不在。

### 怎么判断旧字段可以删除了？

请求参数比较好判断，可以统计还有哪些调用方在传 `name`。响应字段就麻烦一些，单看 `GET /api/users/1` 的访问日志，咱们没法知道页面读的是 `name` 还是 `displayName`。

除了确认旧页面、App 和其他系统的升级情况，还要考虑约定的兼容期限，以及**前端可能回滚到哪个版本**。

![后端只返回 displayName 时，前端可以回滚到 v2，不能单独回滚到 v1](./images/spring-dto-compatibility/response-rollback.svg)

线上用的是只读 `displayName` 的 v3。按项目的[前端回滚步骤](./frontend-backend-deployment.md#前端项目怎么回滚)退到兼容两个字段的 v2，昵称还能正常显示。如果还得支持退回只读 `name` 的 v1，后端就得继续返回 `name`。

确实没法兼容的改动，可以考虑单独提供一个新版本的接口，原来的版本继续维护一段时间。

## 如何验证接口是否向后兼容？

我建议大家直接拿上一个发布版本的页面调用改完的接口。如果后端可以单独回滚，再拿新页面调用一下准备回滚到的接口版本。

让 AI 帮忙改字段名时，尤其要留意它对测试用例的修改。过渡期间接口需要同时返回两个字段，**原来校验 `name` 的断言得留着**，再加一条检查 `displayName` 的断言。

假设 1 号用户的昵称为 `Guide`，用 Spring MVC 的 MockMvc 可以这样测。

```java
mvc.perform(get("/api/users/1"))
    .andExpect(status().isOk())
    .andExpect(jsonPath("$.name").value("Guide"))
    .andExpect(jsonPath("$.displayName").value("Guide"));
```

直接改名和只加 `@JsonAlias` 的版本，状态码断言都通过了，到了旧字段这里，报的都是 `No value at JSON path "$.name"`。

还有一点很容易忽略。对于 `$.name` 这样的路径，`exists()` 还要求值非 `null`。昵称允许为空时，可以用 `hasJsonPath()` 判断属性是否存在，再单独断言它的值。下面的 `nullValue()` 来自 Hamcrest 的 `Matchers`。

```java
mvc.perform(get("/api/users/1"))
    .andExpect(jsonPath("$.name").hasJsonPath())
    .andExpect(jsonPath("$.name").value(nullValue()));
```

想知道这条测试能不能发现兼容性问题，可以把返回对象中的 `name()` 方法删掉再跑一次。只检查 Java 对象的 `displayName()` 依然能通过，检查实际返回的 JSON 才能发现旧字段没了。

<!-- @include: @article-footer.snippet.md -->
