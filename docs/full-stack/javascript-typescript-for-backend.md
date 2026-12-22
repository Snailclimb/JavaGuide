---
title: 后端开发者需要掌握哪些 JavaScript 和 TypeScript 知识？
description: 从异步回调、批量请求、浅拷贝和闭包，讲到 TypeScript 类型断言、接口数据校验，以及为什么用了 Omit 导出请求里还有分页参数。
category: 全栈开发实战
tag:
  - JavaScript
  - TypeScript
  - AI 编程
  - 前后端交互
head:
  - - meta
    - name: keywords
      content: 后端学前端,JavaScript,TypeScript,异步请求,闭包,浅拷贝,Promise,async await,forEach异步,类型断言,Omit,AI编程
---

我把后端开发者读前端代码时经常碰到的 **14 个 JavaScript 和 TypeScript 问题**整理到了一起。咱们结合批量请求、表单编辑和订单导出这几个例子，看看异步调用、对象拷贝和类型检查有哪些容易出错的地方。

用过 Java Stream 的朋友对 `filter` 应该很熟悉。换成 JavaScript，下面两行代码只差一个 `async`，结果一样吗？

```js
console.log([1, 2, 3].filter((n) => n > 1));
console.log([1, 2, 3].filter(async (n) => n > 1));
```

在浏览器的 Console（控制台）里跑一下，第一行输出 `[2, 3]`，第二行却把 1 也留下来了。

![filter 的回调加上 async 后，1 也保留了下来](https://oss.javaguide.cn/github/javaguide/full-stack/console-async-filter.webp)

把这两行代码放到 [TypeScript Playground](https://www.typescriptlang.org/play) 里，开启严格模式，照样能通过类型检查。

## 异步回调和批量请求

### 为什么 filter 的回调加了 async，一个元素都没过滤掉？

先看第一个元素。普通的箭头函数 `(n) => n > 1` 接收 1，返回 `false`。给它加上 `async`，再看一下返回值。

```js
const check = async (n) => n > 1;
const result = check(1);

console.log(result instanceof Promise); // true
console.log(Boolean(result)); // true
result.then((value) => console.log(value)); // false
```

**调用 `async` 函数，拿到的是一个 Promise。** 和 Java 中的 `CompletableFuture` 类似，拿到这个对象的时候，异步操作可能还没执行完。

`filter` 根据回调的返回值决定是否保留当前元素。它不会等 Promise 兑现。哪怕最终的结果是 `false`，Promise 对象本身转成布尔值也是 `true`，所以 3 个元素全都保留了下来。

至于 TypeScript 为什么没报错，点进 `filter` 的类型定义就知道了。以 TypeScript 6.0.3 中普通数组的 `filter` 为例，常用的这个重载允许回调返回 `unknown`，并没有要求一定返回 `boolean`。

开头这段代码，去掉 `async` 就行了。确实需要异步判断时，可以先用 `map` 调用异步函数，等 `Promise.all` 拿到所有结果，再用 `filter` 筛选。

```js
async function test() {
  const nums = [1, 2, 3];
  const check = async (n) => n > 1; // 模拟异步判断
  const flags = await Promise.all(nums.map(check));

  console.log(flags); // [false, true, true]
  console.log(nums.filter((n, i) => flags[i])); // [2, 3]
}

test();
```

![先用 Promise.all 拿到布尔值，再用 filter 筛选](./images/javascript-typescript-for-backend/async-filter.svg)

`Promise.all` 返回的结果按传入的顺序排列，和各个异步操作完成的先后顺序无关。`flags[i]` 正好对应 `nums[i]`。

还有个容易忽略的区别。Java Stream 的 `filter` 和 `map` 是惰性的中间操作。JavaScript 数组的 `filter` 和 `map` 调用时就会执行，上面这段代码执行完 `nums.map(check)`，`check` 就已经调用了 3 次。

### forEach 中使用了 await，为什么没等异步操作执行完？

**`await` 只会暂停当前异步函数的执行。** 写在 `forEach` 的回调里，等的是这一次回调里的异步操作。

下面让两个回调都等同一个 Promise，直到调用 `resolve()` 才能继续执行。大家可以在支持 `Promise.withResolvers()` 的浏览器控制台试一下。

```js
async function test() {
  const { promise, resolve } = Promise.withResolvers();

  const result = [1, 2].forEach(async (n) => {
    await promise;
    console.log(n);
  });

  console.log(result);
  await result;
  console.log("执行完毕");
  resolve();
}

test();
```

输出结果如下。

```text
undefined
执行完毕
1
2
```

`forEach` 调用了两次回调，忽略了它们各自返回的 Promise，自己返回的是 `undefined`。所以 `await result` 相当于 `await undefined`，两个回调还在等待，外面就打印了“执行完毕”。

![forEach 返回时，两个回调都还在等待](./images/javascript-typescript-for-backend/foreach-await.svg)

把 `resolve()` 注释掉，“执行完毕”照样能打印出来。还有一点要注意，在 `forEach` 外面包一层 `try...catch`，也捕获不到 `async` 回调返回的 Promise 被拒绝时的异常。

### for...of、Promise.all 和 Promise.allSettled 如何选择？

批量调用接口时，先看这几次操作有没有先后顺序，再看其中一次失败了该怎么处理。

下面的 `disableUser(id)` 返回一个 Promise，停用成功时兑现，失败时拒绝。

| 需求                                   | 写法                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| 按顺序执行，有一次失败就停止后续调用   | `for (const id of ids) { await disableUser(id); }`                           |
| 并发执行，全部成功后再提示操作成功     | `await Promise.all(ids.map((id) => disableUser(id)))`                        |
| 并发执行，等所有操作结束后分别处理结果 | `const results = await Promise.allSettled(ids.map((id) => disableUser(id)))` |

`Promise.all` 中有一个 Promise 被拒绝，`await` 就会抛出异常，调用方可以用 `try...catch` 捕获。**已经发出去的其他请求不会因此取消。** 有些操作可能已经成功了，重试时要考虑这一点。

`Promise.allSettled` 会把每次调用的结果都返回给你。`results[i]` 对应 `ids[i]`，状态为 `fulfilled` 时通过 `value` 获取结果，为 `rejected` 时通过 `reason` 获取失败原因。

**统计成功次数时，能直接数有几个 `fulfilled` 吗？**

得看请求方法是怎么封装的。直接用 `fetch`，收到 HTTP 403 响应，对应的 Promise 依然可以是 `fulfilled`。换成[遇到 403 就抛出异常的 `requestJSON`](./frontend-backend-interaction-interview-questions.md#fetch-请求返回-404、500-会进入-catch-吗)，这一次的结果就是 `rejected` 了。

![fetch 收到 200 和 403 时都可以是 fulfilled，只有 200 的 ok 为 true](./images/javascript-typescript-for-backend/settled-http-status.svg)

图中有两个 `status`。`results[i].status` 是 Promise 的状态，拿到响应后，`results[i].value.status` 才是 HTTP 状态码。两次请求收到了响应，只有一次的 `response.ok` 为 `true`。接口还定义了业务状态码的话，记得再判断业务是否执行成功。

另外，`Promise.all` 和 `Promise.allSettled` 都不会帮你限制请求的并发数。要一次停用几千个用户，我更建议先看看后端能不能提供批量操作接口。

## 用户列表和编辑表单

### 同一个用户，为什么用 ID 找不到他？

接口返回的 `id` 是数字 `1`，从 URL 查询参数中拿到的却是字符串 `"1"`。用 `users.find((user) => user.id === id)` 就找不到这个用户，因为 `"1" === 1` 的结果是 `false`。

我建议前后端统一 ID 的类型。尤其是后端用 Java 的 `Long` 保存 ID 时，别随手把前端拿到的字符串转成数字。

```js
const ids = ["9007199254740992", "9007199254740993"];
console.log(Number(ids[0]) === Number(ids[1])); // true
```

两个不同的 ID 转换之后竟然相等了。对于这类可能[丢失精度的 Long 类型 ID](./frontend-backend-interaction-interview-questions.md#java-的-long-传给前端为什么可能丢失精度)，建议接口用字符串返回，前端也按字符串处理。等前端把 JSON 数字解析成 `Number` 再转回字符串，已经丢失的精度就找不回来了。

### 修改了表单还没点保存，列表里的数据怎么也跟着变了？

遇到这种问题，可以先看一下编辑表单是怎么复制列表数据的。下面的写法，修改姓名不会影响原对象，修改城市却会。

```js
const original = { name: "Guide", address: { city: "武汉" } };
const copy = { ...original };

copy.name = "JavaGuide";
copy.address.city = "长沙";

console.log(original.name); // Guide
console.log(original.address.city); // 长沙
console.log(copy === original); // false
console.log(copy.address === original.address); // true
```

用 `const` 声明 `copy`，和 Java 中用 `final` 修饰一个引用类似，依然可以修改对象的属性。再看最后两行，`===` 比较两个对象时，判断的是它们是不是同一个对象。

![浅拷贝后两个对象共用同一个 address](./images/javascript-typescript-for-backend/shallow-copy.svg)

`{ ...original }` 只做了一次**浅拷贝**。`copy` 和 `original` 各有一个 `name`，两个 `address` 指向的却是同一个对象。要单独修改城市，把 `address` 也复制一份就可以了。

```js
const original = { name: "Guide", address: { city: "武汉" } };
const copy = { ...original, address: { ...original.address } };

copy.address.city = "长沙";
console.log(original.address.city); // 武汉
```

数组也一样。`[...users]` 和 `users.map((user) => user)` 都会创建新数组，里面的用户对象仍然是原来的对象。

### 确认框里是 1 号和 2 号用户，怎么提交了 3 号？

批量提交时，打开确认框和点击“确定”是两次操作。下面两种写法，一种在提交时读取选中的 ID，另一种在打开确认框时就把 ID 复制了下来。

```js
let selected = ["1", "2"];

// 打开确认框
const getSelected = () => selected;
const ids = [...selected];

// 改选之后点击“确定”
selected = ["3"];
console.log(getSelected()); // ["3"]
console.log(ids); // ["1", "2"]
```

![闭包读取当前选项，复制的数组保留原来的选项](https://oss.javaguide.cn/github/javaguide/full-stack/closure-vs-snapshot.webp)

这里的 `getSelected` 用到了**闭包**。函数能访问外面的 `selected` 变量，创建函数时并没有把它的值复制一份。等到调用 `getSelected()`，这个变量已经指向了另一个数组。

要保证确认框展示的和提交的用户一致，两处都用打开确认框时复制的 `ids`。这里用 `[...selected]` 是因为直接写 `const ids = selected` 会让两个变量指向同一个数组，执行 `selected.push("3")`，`ids` 里也会多一个 3。

### null 和 undefined 有什么区别？

提交 JSON 数据时，大家要留意 `undefined` 和 `null` 序列化之后的区别。

```js
console.log(JSON.stringify({ nickname: undefined })); // '{}'
console.log(JSON.stringify({ nickname: null })); // '{"nickname":null}'
console.log(JSON.stringify([undefined, null])); // '[null,null]'
```

默认情况下，`JSON.stringify()` 会忽略对象中值为 `undefined` 的属性，值为 `null` 的属性则会保留。换成数组，值为 `undefined` 的元素会被转换成 `null`。

有些更新接口约定，不传 `nickname` 表示不修改昵称，传 `null` 表示清空昵称。这时候写成 `nickname: nickname ?? null`，没填的昵称也可能被清空。反过来，公共请求方法把 `null` 过滤掉了，又会导致[能修改却清空不了](./spring-dto-compatibility.md#字段可以为-null-和字段可以不返回有什么区别)。

## 查询条件和接口返回值

### 为什么 Boolean("false") 的结果是 true？

```js
const params = new URLSearchParams("enabled=false");
const enabled = params.get("enabled");

console.log(enabled); // "false"
console.log(Boolean(enabled)); // true
console.log(enabled === "true"); // false
```

`"false"` 和 `"0"` 都是非空字符串，转成布尔值都是 `true`。如果约定参数值只有 `"true"` 和 `"false"` 两种，直接和 `"true"` 比较即可。没传参数代表查询全部时，要单独处理 `params.get("enabled")` 返回 `null` 的情况。

### 明明写了 `page: 1`，怎么查的还是第 3 页？

```js
const query = { keyword: "Java", page: 3, pageSize: 10 };

console.log({ ...query, page: 1 }); // { keyword: "Java", page: 1, pageSize: 10 }
console.log({ page: 1, ...query }); // { page: 3, keyword: "Java", pageSize: 10 }
```

这两行都用到了 JavaScript 的**展开语法**。`...query` 把 `query` 自身可枚举的属性复制到了新对象中。**碰到同名属性，后面的值会覆盖前面的值。** 所以要把页码重置为 1，`page: 1` 就得放在 `...query` 后面。

### 接口返回的 total 是 0，页面怎么显示 10 条？

```js
const res = { data: { total: 0 } };

console.log(res.data?.total || 10); // 10
console.log(res.data?.total ?? 10); // 0
```

`?.` 是可选链。`res.data` 为 `null` 或 `undefined` 时，`res.data?.total` 返回 `undefined`，直接访问 `res.data.total` 则会报错。

这里 `total` 的值是 0。`||` 左边的值转成布尔值为 `false` 时，就会使用右边的默认值，`0`、`false` 和空字符串都满足这个条件。换成 `??`，只有左边的值为 `null` 或 `undefined` 时才会用默认值。

![逻辑或与空值合并对 0、false 和空字符串的处理](./images/javascript-typescript-for-backend/default-values.svg)

**给字段设置默认值之前，还得看它能不能缺。** 分页接口约定一定返回 `total`，前端却写了 `res.data?.total ?? 0`，即使后端漏掉了这个字段，页面也只会显示“共 0 条”。这种情况我宁愿让页面提示数据加载异常，联调时就能发现。

### 只改了一行 import，为什么列表就空了？

下面的 `listUsers` 用到了项目里封装好的请求方法。

```js
import http from "./http.js";

export function listUsers(params) {
  return http.get("/api/users", { params });
}
```

这里只把第一行换成 `import http from "axios"`，就可能改变调用方拿到的数据结构。

以接口返回 `{"code":200,"data":{"records":[{"id":"42"}],"total":1}}` 为例，执行 `const res = await listUsers(params)` 后，取用户列表的写法取决于导入的是哪个实例。

- `./http.js` 导出的 Axios 实例配置了响应拦截器，返回 `response.data.data`，通过 `res.records` 取列表。
- 直接导入 Axios 默认实例，原来的拦截器就用不上了。拿到的是整个响应对象，得通过 `res.data.data.records` 取列表。

页面上要是写了 `res.records ?? []`，连个报错都看不到。遇到这种问题，先检查 `import` 和拦截器。测试里[直接 Mock 掉 `listUsers`](./frontend-backend-interaction-interview-questions.md#前端页面和-mock-数据都是-ai-生成的-怎么判断和真实接口是否一致)，也发现不了这个问题。

## TypeScript 能检查出哪些问题？

### 如何看懂 `Promise<Page<User>>` 这种写法？

```ts
interface Page<T> {
  records: T[];
  total: number;
}

type User = { id: string; name: string; nickname?: string | null };

async function listUsers(): Promise<Page<User>> {
  return { records: [{ id: "1", name: "Guide" }], total: 1 };
}

async function test() {
  const page = await listUsers();
  console.log(page.total + 1); // 2
}

test();
```

![await listUsers() 得到分页对象](https://oss.javaguide.cn/github/javaguide/full-stack/promise-page-user.webp)

调用 `listUsers()` 拿到的是一个 Promise。等它成功之后，`await` 拿到的就是右边的分页对象，类型为 `Page<User>`。和 Java 的泛型类似，把 `Page<T>` 里的 `T` 换成 `User`，`records` 的类型就是 `User[]`。

`nickname?: string | null` 中的 `?` 表示可以省略这个属性，`string | null` 表示昵称可以是字符串，也可以是 `null`。上面这条记录没有 `nickname`，读出来的值是 `undefined`。

把上面代码中的 `total: 1` 改成 `total: "1"`，TypeScript 可以检查出类型错误。换成 `return JSON.parse('{"records":[],"total":"1"}')`，同样是字符串类型的 `total`，类型检查却能通过，打印的结果也从数字 2 变成了字符串 `"11"`。这又是为什么呢？

### any 和 unknown 有什么区别？

TypeScript 中 `JSON.parse` 的返回值类型是 `any`。即使给 `listUsers` 标注了返回值类型，TypeScript 也允许把 `any` 赋给 `Page<User>`。这时候调用 `page.total.toFixed(0)`，类型检查能通过，运行时却会报错，字符串没有 `toFixed` 这个方法。

用 `unknown` 接收解析后的数据，直接读取 `data.total` 就通不过类型检查了。看 AI 提交的代码时，我建议大家留意一下，它是怎么处理这类报错的。

```ts
const data: unknown = JSON.parse('{"total":"10"}');
const page = data as { total: number };

console.log(typeof page.total); // "string"
console.log(page.total + 1); // "101"
```

类型断言在编译成 JavaScript 的时候就被移除了。`as` 可以改变 TypeScript 对这段代码的类型判断，既不会校验接口返回的数据，也不会把字符串 `"10"` 转换成数字 10。

只需要用到总数时，可以先检查 `total` 的类型。

```ts
function getTotal(data: unknown): number {
  if (
    typeof data === "object" &&
    data !== null &&
    "total" in data &&
    typeof data.total === "number"
  ) {
    return data.total;
  }
  throw new Error("total 字段缺失或类型错误");
}

console.log(getTotal({ total: 10 }) + 1); // 11
// getTotal({ total: "10" }); // 抛出异常
```

这里要单独排除 `null`，因为 `typeof null` 的结果也是 `"object"`，直接执行 `"total" in null` 会报错。

经过这几个判断，TypeScript 就能确定 `return data.total` 这里的 `data.total` 是数字，这个过程叫做**类型收窄**。要用到用户列表，还得检查 `records` 是不是数组、里面的用户数据是否符合约定。项目里有现成的校验方法，直接复用就好。

### Pick 和 Omit 可以删除对象中的属性吗？

列表查询要传 `keyword`、`page` 和 `pageSize`，导出只需要传 `keyword`。下面这段代码用 `Omit` 去掉了类型定义里的两个分页字段。

```ts
type Query = {
  keyword: string;
  page: number;
  pageSize: number;
};

type ExportParams = Omit<Query, "page" | "pageSize">;

const query = { keyword: "Java", page: 3, pageSize: 10 };
const params: ExportParams = query;

console.log(JSON.stringify(params));
```

实际打印的结果如下。

```text
{"keyword":"Java","page":3,"pageSize":10}
```

**`Pick` 和 `Omit` 操作的都是类型，运行时并没有删除任何属性。** 换成 `Pick<Query, "keyword">`，得到的类型同样是 `{ keyword: string }`，两个分页参数也都还在。

`query` 具备 `ExportParams` 要求的 `keyword` 属性，类型也符合要求，所以可以赋值给 `params`。赋值之后，两个变量指向的还是同一个对象。要只传 `keyword`，可以新建一个对象，写成 `const params: ExportParams = { keyword: query.keyword }`。

![只改类型和新建对象的区别](https://oss.javaguide.cn/github/javaguide/full-stack/pick-vs-new-object.webp)

有兴趣的朋友可以把 `query` 右边的对象字面量直接赋给 `const params: ExportParams` 试试。这时 TypeScript 反倒会提示多了 `page` 属性，因为直接赋值一个对象字面量会触发额外属性检查。

如果导出接口需要保留上一次查询的所有筛选条件，只去掉分页参数，用对象解构更方便。

```js
const applied = { keyword: "Java", status: "paid", page: 2, pageSize: 10 };
const { page, pageSize, ...filters } = applied;

console.log(JSON.stringify(filters)); // {"keyword":"Java","status":"paid"}
```

`...filters` 写在等号左边，表示把取出 `page` 和 `pageSize` 之后剩下的属性收集到一个新对象里。

再到第 2 页点一次“导出全部”，对照 [Network 面板里的请求参数](./frontend-backend-interaction-interview-questions.md#点击导出全部-为什么只导出了第-2-页)，确认 `page` 和 `pageSize` 都去掉了，`keyword=Java` 和 `status=paid` 还在。

<!-- @include: @article-footer.snippet.md -->
