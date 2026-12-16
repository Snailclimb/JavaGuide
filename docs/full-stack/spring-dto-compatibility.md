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

给一个查询接口增加一个非必填参数，会影响原来调用这个接口的代码吗？

假如这个接口原来一次返回全部数据，现在增加了一个 `pageSize` 参数，不传的话默认返回前 10 条。原来的调用方能正常发请求，接口也返回了 200。不过，原来能查到的 100 条数据，现在只能查到 10 条了，剩下的 90 条数据去哪儿了？

**接口的向后兼容（Backward Compatibility）** 指的是接口升级之后，原来的调用方不用修改代码，依然可以按照原来的约定使用这个接口。

咱们平时修改接口的时候，既要看原来的请求能不能正常处理，也要看返回的数据能不能被原来的调用方正确使用。

## 请求参数和响应字段

### 如何给接口增加一个请求参数？

假设列表接口原来每页固定返回 10 条数据，现在想让前端自己指定每页返回多少条。用 Spring MVC 的 [`@RequestParam`](https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/web/bind/annotation/RequestParam.html) 接收这个参数，下面两种写法有什么区别？

```java
// 写法一
@RequestParam("pageSize") int pageSize

// 写法二
@RequestParam(name = "pageSize", defaultValue = "10") int pageSize
```

第一种写法中，`pageSize` 默认必传。原来的请求没带这个参数，按照 Spring MVC 默认的异常处理方式，会返回 400。

第二种写法指定了默认值 10，原来的调用方不传这个参数，还是每页 10 条。新调用方传入 `pageSize=20`，就可以每页查 20 条。

**同样是给 `pageSize` 设置默认值 10，为什么这里可以，文章开头的例子就不行呢？**

假设两个接口都能查到 100 条数据。咱们拿原来的请求，不传 `pageSize`，看看改动前后分别能拿到多少条数据。

![旧请求不传 pageSize，原来一次返回 100 条的接口现在只返回 10 条，少了 90 条。原来每页返回 10 条的接口行为没变](https://oss.javaguide.cn/github/javaguide/full-stack/page-size-default.webp)

原来就按页查的调用方，拿到第 1 页的 10 条数据，还知道接着查第 2 页。原来一次就能拿到全部数据的调用方，哪会想到还有第 2 页呢？假如数据量已经很大，必须改成分页查询，可以单独提供分页接口，逐步把原来的调用方迁移过去。

[Google 的 API 兼容性设计指南](https://google.aip.dev/180)中也专门提到了给已有接口增加分页功能的问题。给接口增加可选参数时，**不传这个参数的情况下，接口的行为应该和原来一致**。

### 响应中增加一个字段，一定能向后兼容吗？

一般情况下没什么问题。比如下面这段 JavaScript 代码，接口多返回了一个 `age`，不影响咱们获取用户的昵称。

```js
const user = { name: "Guide", age: 18 };
console.log(user.name); // Guide
```

不过，有些客户端会严格校验返回的 JSON。比如客户端使用 JSON Schema 校验响应，只声明了 `name` 属性，并且设置了 [`additionalProperties: false`](https://json-schema.org/understanding-json-schema/reference/object#additionalproperties)，多出来的 `age` 就会导致校验失败。

**假如调用方也是一个 Java 服务呢？** 用 Jackson 把 `{"name":"Guide","age":18}` 反序列化成 `record User(String name) {}`，多出来的 `age` 会被忽略吗？

我直接用 `new ObjectMapper()` 试了一下。Jackson 2.17.0 抛出了 `UnrecognizedPropertyException`，Jackson 3.1.8 则正常拿到了 `User[name=Guide]`。

这是因为 [Jackson 3.0](https://github.com/FasterXML/jackson/wiki/Jackson-Release-3.0) 把 `FAIL_ON_UNKNOWN_PROPERTIES` 的默认值从 `true` 改成了 `false`。如果项目中用的是 Spring Boot 自动配置的 `ObjectMapper`，记得看一下这个选项实际有没有开启。

**那删除一个响应字段呢？** 假如旧页面还在用这个字段，当然就有问题了。尤其是提供给其他系统调用的接口，你在自己项目里全局搜索一下，发现已经没地方用了，能说明其他系统也没用到吗？

### 字段可以为 null 和字段可以不返回有什么区别？

大家可以在浏览器控制台试一下。

```js
const a = { remark: null };
const b = {};

console.log(a.remark); // null
console.log(b.remark); // undefined
console.log(Object.hasOwn(a, "remark")); // true
console.log(Object.hasOwn(b, "remark")); // false
```

[`Object.hasOwn()`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Object/hasOwn) 可以判断对象自身有没有某个属性。`a` 有 `remark` 这个属性，只不过它的值是 `null`。`b` 压根就没有这个属性。

用 [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.1.html#schema-object) 描述一个必须返回但允许为 `null` 的备注字段，可以这么写。

```yaml
type: object
required: [remark]
properties:
  remark:
    type: [string, "null"]
```

`required` 约束的是这个属性必须出现，`type` 约束的是它可以取什么类型的值。因此，`{"remark":null}` 和 `{"remark":""}` 都符合上面的要求，`{}` 就不符合了。

再来看一下修改个人资料时发给后端的请求。假设咱们约定，不传 `remark` 表示保留原来的备注，传 `"remark": null` 表示清空备注。

假如 AI 帮你在公共请求方法里把所有值为 `null` 的字段都过滤掉了，会有什么问题呢？

![页面想清空备注，原样发送 remark 为 null 的请求就能清空。过滤掉 null 后发出去的是空对象，后端会保留原备注](./images/spring-dto-compatibility/remark-update.svg)

修改备注没问题，想清空备注却怎么都清不掉。打开浏览器开发者工具的 Network 面板看看，发给后端的请求体里压根就没有 `remark` 这个字段。

## 字段类型、枚举值和业务含义

### 把数字类型的 ID 改成字符串有什么影响？

为了避免 Java 的 `Long` 类型传给前端时出现[精度丢失](../interview-preparation/frontend-backend-interaction-interview-questions.md)，有些项目会把 ID 转成字符串返回。

新接口可以直接这么约定。已经被其他人使用的接口，就得看看原来的代码怎么写的了。

```js
const selectedIds = [1, 2, 3];

console.log(selectedIds.includes(1)); // true
console.log(selectedIds.includes("1")); // false
```

假如表格用 `selectedIds.includes(user.id)` 判断一行是否被选中，接口一改，原来选中的那一行就不打勾了。即使这个 ID 只有一位数，根本不存在精度丢失的问题，也会受到影响。

如果项目里有好几个接口都返回用户 ID，记得一起看看。列表返回字符串，详情返回数字，拿两边的 ID 做比较的时候也会遇到这个问题。

### 给枚举增加一个值有什么影响？

要看这个枚举用在请求参数里，还是用在响应里。

比如，接口原来只支持按创建时间和更新时间排序，现在又支持按阅读量排序。原来的调用方还是传原来的排序方式，服务端继续支持就可以了。

再看响应。用户状态原来只有 `ENABLED`（已启用）和 `DISABLED`（已禁用），现在后端新增了一个 `LOCKED`（已锁定）。

比如，Guide 的账号明明已经锁定了，页面上却显示“已启用”。咱们在 Network 面板里找到查询用户信息的请求，对照一下上半部分 Response 里的 `status` 和下面的页面显示结果。

![接口返回的 status 是 LOCKED，旧页面却把 Guide 的账号状态显示成了已启用](https://oss.javaguide.cn/github/javaguide/full-stack/network-locked-response.webp)

接口已经返回了 `LOCKED`，那“已启用”这几个字是哪儿来的呢？看看旧页面上这段代码就明白了。

```js
function getStatusText(status) {
  return status === "DISABLED" ? "已禁用" : "已启用";
}
```

只要传进来的值和 `DISABLED` 不相等，`getStatusText` 返回的都是“已启用”。

这种情况下，可以把每种已知状态对应的文案列出来，碰到不认识的状态就显示“未知状态”。如果客户端在反序列化时遇到未知枚举值就直接报错，还得先解决反序列化的问题，代码都执行不到显示文案这一步。

### 字段名和类型都没变，接口就一定兼容吗？

不一定。金额和时间这两类字段就很容易出问题。

- `amount` 一直是整数，原来的单位是分，现在改成了元。旧页面显示金额的时候还在除以 100，100 元就变成了 1 元。
- `expireTime` 一直是时间戳，原来的单位是毫秒，现在改成了秒。前端调用 `new Date(expireTime)` 时，传进去的数字依然会被当成毫秒。大家可以试一下，`new Date(1704067200000)` 和 `new Date(1704067200)` 得到的日期，一个在 2024 年，一个在 1970 年（按 UTC 时间计算）。

新设计的接口，我更建议直接在字段名中体现单位，比如 `amountInCents`、`expireTimeMillis`。已经对外提供的字段，别在原来的名字下面悄悄换个单位。

## Spring Boot 中如何兼容新旧字段名？

### @JsonProperty 和 @JsonAlias 有什么区别？

假设前后端约定用 `name` 表示用户的昵称。现在想把 Java 中的属性名改成 `displayName`，接口返回的 JSON 保持不变，应该用哪个注解？

用 [`@JsonProperty`](https://github.com/FasterXML/jackson-annotations/blob/2.x/src/main/java/com/fasterxml/jackson/annotation/JsonProperty.java) 就可以了。它可以指定 Java 属性对应的 JSON 属性名。

```java
public record UserVO(@JsonProperty("name") String displayName) {}
```

Java 中通过 `user.displayName()` 取值，Jackson 把 `new UserVO("Guide")` 序列化成 JSON，得到的还是 `{"name":"Guide"}`。

前端同学如果也想换个变量名，直接在解构的时候重命名就可以了。

```js
const user = { name: "Guide" };
const { name: displayName } = user;
console.log(displayName); // Guide
```

**那 [`@JsonAlias`](https://github.com/FasterXML/jackson-annotations/blob/2.x/src/main/java/com/fasterxml/jackson/annotation/JsonAlias.java) 有什么用呢？**

假如之前前端提交的是 `{"name":"Guide"}`，现在改成了 `{"displayName":"Guide"}`，希望后端两种格式都能接收，就可以用到这个注解。

```java
public record UpdateUserRequest(@JsonAlias("name") String displayName) {}
```

在 Controller 中用 `@RequestBody` 接收这个对象，上面两种 JSON 都能让 `request.displayName()` 拿到 `"Guide"`。那把这个对象再转成 JSON，会多出一个 `name` 字段吗？

![加上 JsonAlias 后，name 和 displayName 都能读入，序列化时仍只输出 displayName](./images/spring-dto-compatibility/json-alias.svg)

顺着下面那条箭头往左看，序列化的结果只有 `{"displayName":"Guide"}`。**`@JsonAlias` 只在反序列化时起作用。** 假如 AI 只给返回对象加了个 `@JsonAlias("name")`，旧页面依然读不到 `name`。

这里说的是 Jackson 处理的 JSON 请求体。要兼容 URL 上的 `?name=Guide` 和 `?displayName=Guide`，还得看 Controller 是怎么接收请求参数的。

### 如何让接口同时返回新旧两个字段？

可以在返回对象里增加一个方法，返回同一个属性的值。

```java
public record UserVO(String displayName) {
    @JsonProperty("name")
    public String name() {
        return displayName;
    }
}
```

这样一来，两个字段的值只需要维护一份，返回的 JSON 如下。

```json
{ "displayName": "Guide", "name": "Guide" }
```

大家可能会问，前面也用了 `@JsonProperty("name")`，怎么那次只有一个字段，这次有两个？

前面是给 `displayName` 指定了一个对外使用的名字 `name`。这里保留了原来的 `displayName`，又给 Jackson 提供了一个读取 `name` 的方法。

下面是用 JDK 21、Spring Boot 4.1.3、Jackson Databind 3.1.8 在本地通过 [MockMvc](https://docs.spring.io/spring-framework/reference/testing/mockmvc.html) 测试的结果，没有额外配置字段命名规则和空值过滤规则。

旧字段是 `name`，新字段是 `displayName`。两种注解都指定了旧字段名 `"name"`。

| Java 中的写法      | 返回旧字段 | 返回新字段 |
| ------------------ | ---------- | ---------- |
| 属性直接改名       | 否         | 是         |
| 加 `@JsonAlias`    | 否         | 是         |
| 加 `@JsonProperty` | 是         | 否         |
| 增加 `name()` 方法 | 是         | 是         |

## 灰度发布和回滚

### 前后端一起发版，为什么还会有兼容性问题？

你上午 9 点打开了一个页面，10 点前后端一起发版。过了一分钟，你在这个页面上点了一下查询按钮，执行的是哪一版 JavaScript 代码？

![上午 9 点打开的页面一直没刷新，10 点发版后仍然读取 name，新接口只返回 displayName，旧页面显示暂无昵称](https://oss.javaguide.cn/github/javaguide/full-stack/old-tab-new-api.webp)

假设查询用到的 JS 在 9 点就已经加载完了，页面一直没刷新，10 点 01 分执行的还是旧代码。新接口把 `"Guide"` 放在了 `displayName` 里，旧页面读的却是 `name`，结果就显示成了“暂无昵称”。

反过来，后端服务部署了多个实例，正在灰度发布，只有部分实例升级到了新版本。你打开的是新页面，请求却分配给了还没升级的实例。这时就是新页面调用旧接口。

大家可以把下面这段代码复制到浏览器控制台里，把新旧页面和新旧接口两两组合，看看哪两种情况会出问题。

```js
const oldApi = { name: "Guide" };
const newApi = { displayName: "Guide" };

const oldPage = (user) => user.name ?? "暂无昵称";
const newPage = (user) => user.displayName ?? "暂无昵称";

console.table([
  { 页面: "旧版", 旧接口: oldPage(oldApi), 新接口: oldPage(newApi) },
  { 页面: "新版", 旧接口: newPage(oldApi), 新接口: newPage(newApi) },
]);
```

| 页面 | 旧接口   | 新接口   |
| ---- | -------- | -------- |
| 旧版 | Guide    | 暂无昵称 |
| 新版 | 暂无昵称 | Guide    |

平时联调，改之前测的是旧页面调用旧接口，改完之后测的是新页面调用新接口。对照上面的表格看一下，**恰好把容易出问题的两种组合都跳过去了。**

再把两个 `"Guide"` 都改成 `null` 试试。四个格子全是“暂无昵称”。假如拿来测试的用户刚好没填昵称，光看页面，你还真发现不了问题。

### 接口字段改名，先发前端还是先发后端？

请求和响应可以分开考虑。

**修改请求字段名时**，先让后端同时支持 `name` 和 `displayName`。等所有实例都支持 `displayName` 了，再让前端改用这个名字。

假如这时候后端需要单独回滚，能回滚到哪一版呢？咱们分别用旧页面和新页面把昵称改成 `Guide`，看看后端能不能从请求里读到这个昵称。

![旧页面用 name 提交昵称，新页面用 displayName 提交昵称。后端只有同时支持这两个字段名，才能从两种请求里都读到 Guide](./images/spring-dto-compatibility/request-field-rollback.svg)

回滚到只认识 `name` 的版本，旧页面倒是没问题，新页面传过来的昵称却读不到了。所以，只要新旧页面都还在用，咱们就得留一个同时支持两个字段名的版本，方便回滚。

**修改响应字段名时**，假设旧客户端能忽略多余的字段，可以先让后端同时返回新旧两个名字，再逐步升级客户端。

有些同学可能会想到，前端能不能先改，让它同时兼容新旧两种响应？

当然可以。咱们约定接口一定会返回昵称，允许昵称为 `null`。过渡期间，可以在前端读取响应的地方统一处理一下。

```js
function getDisplayName(user) {
  if (Object.hasOwn(user, "displayName")) return user.displayName;
  if (Object.hasOwn(user, "name")) return user.name;
  throw new Error("接口没有返回昵称字段");
}

console.log(getDisplayName({ name: "Guide" })); // Guide
console.log(getDisplayName({ displayName: null })); // null
```

拿旧接口、同时返回两个字段的接口和只返回新字段的接口分别试一下，`getDisplayName` 都能取到昵称。

**直接写 `user.displayName ?? user.name` 可以吗？** 假如响应为 `{"displayName":null}`，你可以在控制台试一下，结果是 `undefined`。如果调用方需要区分字段缺失和昵称为空，就得先判断这个属性在不在。

**前端能读两种响应，后端就可以直接删掉旧字段了吗？** 还得看其他调用方。浏览器里已经打开的旧页面、没有升级的 App、其他系统，都可能还在用 `name`。

### 怎么判断旧字段可以删除了？

如果是请求参数，服务端可以统计还有哪些调用方在传 `name`。如果是响应字段，查了一周的访问日志，发现大家请求的都是 `GET /api/users/1`，你能知道哪些页面还在读 `name` 吗？

仅凭这个请求地址看不出来。可以结合客户端版本、各个调用方的升级情况、约定的兼容期限以及可能回滚到的版本来判断。只要还可能把前端单独回滚到只读 `name` 的版本，后端就得继续返回 `name`。

确实没法兼容的改动，比如返回的数据结构发生了很大的变化，可以考虑单独提供一个新版本的接口，原来的版本继续维护一段时间。

## 如何验证接口是否向后兼容？

假如你让 AI 把 `name` 全部替换成 `displayName`，它把前端代码、返回对象、Mock 数据和测试用例全改了。测试全部通过，能说明旧页面还能用吗？

我建议大家把**原来调用这个接口的代码和测试用例**也找出来。比如，直接拿上一个发布版本的页面调用改完的接口。如果后端可以单独回滚，再拿新页面调用一下老接口。

就拿 Spring MVC 来说，原来测试里面校验 `name` 的那一行得留着。假设 1 号用户的昵称为 `Guide`，过渡期间的接口需要同时返回两个字段，可以这样验证。

```java
mvc.perform(get("/api/users/1"))
    .andExpect(status().isOk())
    .andExpect(jsonPath("$.name").value("Guide"))
    .andExpect(jsonPath("$.displayName").value("Guide"));
```

直接改名和只加 `@JsonAlias` 的版本，状态码断言都通过了，到了旧字段这里，报的都是 `No value at JSON path "$.name"`。

**假如昵称允许为 `null`，用 `jsonPath("$.name").exists()` 判断字段是否存在可以吗？**

对于 `$.name` 这样的路径，Spring 的 [`exists()`](<https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/test/web/servlet/result/JsonPathResultMatchers.html#exists()>) 还要求值非 `null`。把测试数据中 1 号用户的昵称改为 `null`，可以用 `hasJsonPath()` 判断属性是否存在，再单独断言它的值。下面的 `nullValue()` 来自 Hamcrest 的 `Matchers`。

```java
mvc.perform(get("/api/users/1"))
    .andExpect(jsonPath("$.name").hasJsonPath())
    .andExpect(jsonPath("$.name").value(nullValue()));
```

大家还可以做一个小实验。把返回对象中的 `name()` 方法删掉，重新跑一下 AI 写的测试。浏览器里执行 `user.name` 已经拿不到原来的值了。如果测试依然全部通过，再看看它校验的是接口实际返回的 JSON，还是只判断了 `user.displayName()` 的返回值。

<!-- @include: @article-footer.snippet.md -->
