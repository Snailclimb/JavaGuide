---
title: 后端开发者需要掌握哪些 JavaScript 和 TypeScript 知识？
description: 结合批量请求、用户编辑、列表查询和订单导出，看看怎么检查 AI 写的 JavaScript 和 TypeScript 代码。为什么 filter 加了 async 就失效了？为什么用了 Omit，导出请求里还有分页参数？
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

先来看两行代码，大家觉得输出结果分别是什么？

```js
console.log([1, 2, 3].filter((n) => n > 1));
console.log([1, 2, 3].filter(async (n) => n > 1));
```

大家可以在浏览器的 Console（控制台）里试一下。为了方便对比，我把外面的 `console.log` 去掉了。

![Console 中普通回调只留下 2 和 3，给回调加上 async 之后，1 也留下来了](https://oss.javaguide.cn/github/javaguide/full-stack/console-async-filter.webp)

第一行的结果是 `[2, 3]`，这个应该没什么疑问。第二行就多了一个 `async`，竟然连 1 也留下来了。

假如这 3 个数是用户 ID，咱们要筛选出可以批量停用的用户。原来只需要看一下用户状态，现在得调接口判断。AI 把筛选条件换成了异步函数，假如测试时碰巧选的都是允许停用的账号，能发现问题吗？

**换成 TypeScript 呢？** 把开头这两行代码放到 [TypeScript Playground](https://www.typescriptlang.org/play) 里，开启严格模式，照样能通过类型检查。

## 异步回调和批量请求

### 为什么 filter 的回调加了 async，一个元素都没过滤掉？

咱们单独拿第一个元素试一下。`(n) => n > 1` 是一个箭头函数，传入 1，返回的就是 `false`。加上 `async` 之后呢？

```js
const check = async (n) => n > 1;
const result = check(1);

console.log(result instanceof Promise); // true
console.log(Boolean(result)); // true
result.then((value) => console.log(value)); // false
```

**调用 `async` 函数，拿到的是一个 Promise。** 和 Java 中的 `CompletableFuture` 类似，拿到这个对象的时候，异步操作可能还没执行完。

`filter` 根据回调函数返回值的真假决定是否保留当前元素。哪怕 Promise 兑现的值是 `false`，Promise 对象本身转成布尔值也是 `true`。所以，3 个用户一个都没被过滤掉。

那为什么 TypeScript 没报错？大家可以在编辑器里点进 `filter` 的类型定义看一下。以 TypeScript 6.0.3 中普通数组的 `filter` 为例，常用的这个重载允许回调返回 `unknown`，并没有要求一定返回 `boolean`。

开头的例子把 `async` 去掉就可以了。假如确实要调接口呢？可以先用 `map` 拿到每次调用返回的 Promise，再用 `await Promise.all(...)` 等到所有判断结果。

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

![直接把异步回调传给 filter 会留下全部元素，先用 Promise.all 拿到布尔值再筛选，才会排除 1](./images/javascript-typescript-for-backend/async-filter.svg)

`Promise.all` 得到的结果和传入的 Promise 顺序一致。即使 3 号用户的查询最先完成，`flags[0]` 依然对应 1 号用户。它的值是 `false`，这次 1 就被过滤掉了。测试的时候，记得像这样选一个不允许停用的账号，看看提交给后端的 ID 里还有没有它。

用过 Java Stream 的朋友注意一下，Stream 的 `filter` 和 `map` 是惰性的中间操作。JavaScript 数组的 `filter` 和 `map` 调用时就会执行，所以上面这段代码执行完 `nums.map(check)`，`check` 就已经调用了 3 次。

### forEach 中使用了 await，为什么没等异步操作执行完？

筛选完了，接下来要给勾选的用户逐个发送请求。假如你在 Network 面板中看到请求都还没结束，页面就提示“操作成功”，可以看看 AI 是怎么遍历用户 ID 的。

下面让两个回调都等待同一个 Promise，方便咱们控制它们什么时候继续执行。大家可以在支持 `Promise.withResolvers()` 的浏览器控制台试一下。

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

调用 `resolve()` 之后，两个回调才能继续往下执行。猜一下，哪一行最先打印出来？

```text
undefined
执行完毕
1
2
```

假如 `await result` 真的能等两个回调都执行完，最后一行 `resolve()` 还有机会执行吗？

`await promise` 暂停的是当前这个回调函数的执行。`forEach` 调用了两次回调函数，忽略了它们返回的两个 Promise。它自己返回的是 `undefined`，所以外面的 `await result` 相当于 `await undefined`。

![test 打印“执行完毕”时，forEach 的两个回调都还在等同一个 Promise。调用 resolve() 之后，两个回调才依次打印 1 和 2](./images/javascript-typescript-for-backend/foreach-await.svg)

大家可以把 `test` 里的 `resolve()` 注释掉再试试。“执行完毕”照样能打印出来，两个回调却都停在了 `await promise` 这一行，1 和 2 也就打印不出来了。

同样的道理，在 `forEach` 外面包一层 `try...catch`，也捕获不到 `async` 回调中抛出并导致 Promise 被拒绝的异常。

### for...of、Promise.all 和 Promise.allSettled 如何选择？

假设 `disableUser(id)` 返回一个 Promise，停用成功时兑现，失败时拒绝。要按顺序停用用户，遇到失败就停下来，可以用 `for...of` 配合 `await`。

```js
async function disableUsers(ids, disableUser) {
  for (const id of ids) {
    await disableUser(id);
  }
}
```

假如几次操作相互独立，想并发执行，等全部成功了再给用户提示，可以用 `Promise.all`。

```js
async function disableUsers(ids, disableUser) {
  const tasks = ids.map((id) => disableUser(id));
  await Promise.all(tasks);
}
```

调用方也得等 `await disableUsers(ids, disableUser)` 正常执行完才能提示成功。假如其中一次调用失败，`await Promise.all(tasks)` 就会抛出异常，调用方可以用 `try...catch` 捕获。**已经发出去的其他请求不会因此取消。**

这时候能让用户把刚才勾选的账号全部重试一遍吗？有些账号可能已经停用了。如果要拿到每一次调用的结果，可以用 `const results = await Promise.allSettled(tasks)`。`results[i]` 对应的就是 `ids[i]`，它的 `status` 为 `fulfilled` 时通过 `value` 获取结果，为 `rejected` 时通过 `reason` 获取失败原因。

**用 `Promise.allSettled` 统计请求成功的次数，直接数一下有几个 `fulfilled` 就可以了吗？**

先看看项目中是怎么封装请求方法的。假如直接返回 `fetch` 的结果，收到 HTTP 403 响应，对应的 Promise 依然可以是 `fulfilled`。换成[遇到 403 就抛出异常的 `requestJSON`](./frontend-backend-interaction-interview-questions.md#fetch-请求返回-404、500-会进入-catch-吗)，这一次的结果就是 `rejected` 了。

下面用 3 个 Promise 模拟两次拿到了 HTTP 响应、一次请求超时的情况，不会发送网络请求。

```js
async function test() {
  const results = await Promise.allSettled([
    Promise.resolve(new Response(null, { status: 200 })),
    Promise.resolve(new Response(null, { status: 403 })),
    Promise.reject(new Error("请求超时")),
  ]);

  const received = results.filter((r) => r.status === "fulfilled");
  console.log(received.length); // 2
  console.log(received.map((r) => r.value.status)); // [200, 403]
  console.log(received.filter((r) => r.value.ok).length); // 1
}

test();
```

![200 和 403 对应的 Promise 都是 fulfilled，只有 200 的 ok 为 true。超时的那一项是 rejected，没有 HTTP 响应](./images/javascript-typescript-for-backend/settled-http-status.svg)

这里有两个同名的 `status`。外面的 `r.status` 是 Promise 的状态，里面的 `r.value.status` 才是 HTTP 状态码。收到了两次响应，只有一次 HTTP 状态码在 200～299 之间。假如接口还定义了业务状态码，就得再判断一下业务是否执行成功。

另外，`Promise.all` 和 `Promise.allSettled` 都不会帮你限制请求的并发数。如果一次要停用几千个用户，我更建议先看看后端能不能提供一个批量操作的接口。

## 用户列表和编辑表单

### 同一个用户，为什么用 ID 找不到他？

假如用户列表接口返回的记录是 `{"id":1}`，从地址栏拿到的却是字符串 `"1"`。用 `users.find((user) => user.id === id)` 查找这个用户，能找到吗？

找不到。`===` 要求两边的类型相同，`"1" === 1` 的结果是 `false`。把 `===` 换成 `==`，比较时会进行类型转换，倒是能找到。假如 AI 建议统一把 ID 转成数字呢？

```js
const ids = ["9007199254740992", "9007199254740993"];
console.log(Number(ids[0]) === Number(ids[1])); // true
```

好好的两个用户，转换之后连 ID 都一样了。要是后端用 Java 的 `Long` 保存用户 ID，我建议接口用字符串返回，前端也按字符串处理。假如后端直接返回 JSON 数字，等前端解析完再转成字符串，[丢失的精度还能找回来吗](./frontend-backend-interaction-interview-questions.md#java-的-long-传给前端为什么可能丢失精度)？

### 修改了表单还没点保存，列表里的数据怎么也跟着变了？

点一下“编辑”，把列表中的这条用户信息复制一份给表单。改了姓名和城市之后又点了“取消”，回到列表，姓名没变，城市却变了。后端连修改请求都没收到，这是怎么回事？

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

![浅拷贝后 original 和 copy 各有自己的 name，两个 address 却指向同一对象，城市都从武汉变成长沙](./images/javascript-typescript-for-backend/shallow-copy.svg)

`{ ...original }` 只做了一次**浅拷贝**。顺着图中两条箭头看，`copy` 和 `original` 各有一个 `name`，两个 `address` 指向的却是同一个对象。要想单独修改 `copy` 里的城市，把 `address` 也复制一份就可以了。

```js
const original = { name: "Guide", address: { city: "武汉" } };
const copy = { ...original, address: { ...original.address } };

copy.address.city = "长沙";
console.log(original.address.city); // 武汉
```

数组也一样。换成 `const copy = [...users]` 或者 `const copy = users.map((user) => user)`，得到的都是新数组。试试 `copy[0] === users[0]`，两个数组中的第一个元素依然指向同一个用户对象。

### 确认框里是 1 号和 2 号用户，怎么提交了 3 号？

前面说批量停用用户，假如打开确认框时勾选了 1 号和 2 号，点“确定”之前又改选了 3 号。大家看看下面两种写法分别会提交谁的 ID。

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

![打开确认框时选中 1 和 2，后来改选 3。提交时读取 selected 得到 3，打开时复制的 ids 仍然是 1 和 2](https://oss.javaguide.cn/github/javaguide/full-stack/closure-vs-snapshot.webp)

这里的 `getSelected` 用到了**闭包**。函数创建时并没有把 `selected` 的值复制一份。它可以访问外面的 `selected` 变量，等到调用的时候，这个变量已经指向了另一个数组。

要想提交的用户和确认框里展示的一致，展示和提交都用打开确认框时复制的那份 `ids` 就可以了。

**直接写成 `const ids = selected` 行不行？** 只看上面的输出好像没问题。再把 `selected = ["3"]` 换成 `selected.push("3")` 试试，这次 `ids` 里也多了个 3。两个变量指向同一个数组，往里面加个元素，当然都能看到了。

### null 和 undefined 有什么区别？

假如修改个人信息的接口约定，不传 `nickname` 表示不修改昵称，传 `null` 表示清空昵称。没填的字段，AI 帮你统一加了个默认值 `nickname: nickname ?? null`，这样改有没有问题？

```js
console.log(JSON.stringify({ nickname: undefined })); // '{}'
console.log(JSON.stringify({ nickname: null })); // '{"nickname":null}'
console.log(JSON.stringify([undefined, null])); // '[null,null]'
```

默认情况下，`JSON.stringify()` 会忽略对象中值为 `undefined` 的属性，值为 `null` 的属性则会保留。换成数组，值为 `undefined` 的元素会被转换成 `null`。

假如本来就没传昵称，读取这个不存在的属性得到的是 `undefined`。加上 `?? null` 之后，发给后端的就变成了 `{"nickname":null}`，原来不打算修改的昵称也被清空了。

反过来，假如公共的请求方法把值为 `null` 的字段都过滤掉了呢？可以看看[为什么备注能修改却清空不了](./spring-dto-compatibility.md#字段可以为-null-和字段可以不返回有什么区别)。

## 查询条件和接口返回值

### 为什么 Boolean("false") 的结果是 true？

假设当前页面的 URL 中有个查询参数 `enabled=false`，咱们想把它转换成布尔值。

```js
const params = new URLSearchParams("enabled=false");
const enabled = params.get("enabled");

console.log(enabled); // "false"
console.log(Boolean(enabled)); // true
console.log(enabled === "true"); // false
```

`"false"` 是一个非空字符串，转换成布尔值自然就是 `true`。同理，`Boolean("0")` 的结果也是 `true`。

如果约定参数值只有字符串 `"true"` 和 `"false"` 两种，直接和 `"true"` 比较即可。假如没传这个参数代表查询全部，别忘了单独处理 `params.get("enabled")` 返回 `null` 的情况。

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

假如 `res.data` 为 `null` 或者 `undefined`，通过可选链写成 `res.data?.total`，拿到的就是 `undefined`，直接访问 `res.data.total` 则会报错。

这里明明能拿到 `total`，为什么第一行还用了默认值？`||` 左边的值转换成布尔值为 `false` 时，就会返回右边的值。`0`、`false`、空字符串都满足这个条件。换成 `??`，只有左边的值为 `null` 或 `undefined` 时，才会返回右边的值。

![逻辑或会把 0、false 和空字符串替换为 10，空值合并会保留这三个值。遇到 null 或 undefined，两种写法都返回 10](./images/javascript-typescript-for-backend/default-values.svg)

**那我统一用 `??` 给字段设置一个默认值不就行了吗？**

还得看这个字段能不能缺。假如双方约定分页接口一定会返回 `total`，后端把它改名为 `count`，前端写了个 `res.data?.total ?? 0`，页面就会悄悄显示“共 0 条”。这种情况我宁愿让页面提示数据加载异常，联调的时候就能发现。

### 只改了一行 import，为什么列表就空了？

假设原来的 `api.js` 是这么写的。

```js
import http from "./http.js";

export function listUsers(params) {
  return http.get("/api/users", { params });
}
```

AI 把第一行改成了 `import http from "axios"`，其他代码一行没动。**两次请求的地址、参数和后端返回的 JSON 都一样，怎么改完之后列表就空了呢？**

点进 `./http.js` 一看，原来它默认导出的是项目自己创建的 Axios 实例，还给这个实例加了个响应拦截器，把 `response.data.data` 返回给调用方。现在导入的是 Axios 默认实例，原来那个实例上的拦截器还会执行吗？

比如，接口返回 `{"code":200,"data":{"records":[{"id":"42"}],"total":1}}`。同样执行 `const res = await listUsers(params)`，原来可以通过 `res.records` 取到这条记录，现在得用 `res.data.data.records`。页面上要是还写了 `res.records ?? []`，连个报错都看不到。

这种情况下，把第一行改回来就可以了。假如 AI 写的测试直接给 `listUsers` 指定了返回值，换错了 `import`，测试能发现吗？大家可以对照一下[在两个不同位置 Mock 数据的例子](./frontend-backend-interaction-interview-questions.md#前端页面和-mock-数据都是-ai-生成的-怎么判断和真实接口是否一致)。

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

先看 `await` 前后拿到的分别是什么。

![listUsers() 返回 Promise，成功后用 await 拿到分页对象，records 中有一个名为 Guide 的用户，total 为 1](https://oss.javaguide.cn/github/javaguide/full-stack/promise-page-user.webp)

调用 `listUsers()` 拿到的是一个 Promise。等它成功之后，`await` 拿到的就是右边的分页对象，类型为 `Page<User>`。和 Java 的泛型类似，把 `Page<T>` 里的 `T` 换成 `User`，`records` 的类型就是 `User[]`。

`nickname?: string | null` 是什么意思？`?` 表示接口可以不返回这个属性，`string | null` 表示昵称可以是字符串，也可以是 `null`。上面这条记录就没有 `nickname`，读出来的值是 `undefined`。

**有了返回值类型，TypeScript 会帮我们检查后端返回的 JSON 数据吗？**

把上面代码中的 `total: 1` 改成 `total: "1"`，TypeScript 可以检查出类型错误。换成 `return JSON.parse('{"records":[],"total":"1"}')`，同样是字符串类型的 `total`，类型检查却能通过，打印的结果也从数字 2 变成了字符串 `"11"`。这又是为什么呢？

### any 和 unknown 有什么区别？

TypeScript 中 `JSON.parse` 的返回值类型是 `any`。哪怕给 `listUsers` 标注了返回值类型，TypeScript 也允许把 `any` 赋给 `Page<User>`。要是把 `page.total + 1` 换成 `page.total.toFixed(0)` 呢？类型检查照样通过，运行时却会报错，字符串可没有 `toFixed` 这个方法。

换成 `unknown` 接收解析后的数据，直接读 `data.total`，类型检查就过不了了。**那让 AI 加个 `as` 类型断言不就行了吗？**

```ts
const data: unknown = JSON.parse('{"total":"10"}');
const page = data as { total: number };

console.log(typeof page.total); // "string"
console.log(page.total + 1); // "101"
```

类型断言在编译成 JavaScript 的时候就被移除了。`as` 可以改变 TypeScript 对这段代码的类型判断，既不会校验接口返回的数据，也不会把字符串 `"10"` 转换成数字 10。

假如只需要用到总数，咱们可以在读取的时候先检查一下。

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

为什么判断了 `typeof data === "object"`，后面还要加上 `data !== null` 呢？大家可以在控制台里试一下，`typeof null` 的结果也是 `"object"`。要是漏掉这个判断，传入 `null`，执行到 `"total" in data` 就报错了。

经过这几个判断，TypeScript 就能确定 `return data.total` 这里的 `data.total` 是数字了，这个过程叫做**类型收窄**。这里仅仅检查了 `total`，要是还用到了用户列表，就得再检查 `records` 是不是数组、里面的用户数据是否符合约定。如果项目已经在公共请求方法里做了这些校验，直接复用就可以了。

### Pick 和 Omit 可以删除对象中的属性吗？

假设列表查询需要传 `keyword`、`page` 和 `pageSize`，导出只需要传 `keyword`。你让 AI 去掉导出时的分页参数，它给出了下面这段代码。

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

**大家猜一下，最后一行打印的结果是什么？**

```text
{"keyword":"Java","page":3,"pageSize":10}
```

两个分页参数竟然都还在！换成 `type ExportParams = Pick<Query, "keyword">`，结果也一样。`Omit` 排除了两个分页字段，`Pick` 只选取了 `keyword`，对于上面的 `Query`，两种写法得到的类型都是 `{ keyword: string }`。

把赋值的那一行改成 `const params: ExportParams = { keyword: query.keyword };`，再执行一次 `JSON.stringify(params)`，这次得到的就只有 `{"keyword":"Java"}` 了。

两次给 `params` 标注的类型都是 `ExportParams`，大家留意一下图中 `params` 这个标签分别贴在哪个对象上。

![只改类型时，query 和 params 指向同一个对象，3 个属性都还在。新建的对象里只有 keyword](https://oss.javaguide.cn/github/javaguide/full-stack/pick-vs-new-object.webp)

看左边的两个标签。`query` 指向的对象包含 `ExportParams` 要求的 `keyword` 属性，类型也符合要求，所以可以赋值给 `params`。赋值之后，两个变量指向的还是同一个对象。右边的写法则创建了一个只包含 `keyword` 的新对象。

**`Pick` 和 `Omit` 操作的都是类型，运行时并没有删除任何属性。**

有兴趣的朋友可以把 `query` 右边的对象字面量直接赋给 `const params: ExportParams` 试试。这时 TypeScript 反倒会提示多了 `page` 属性。这是因为直接赋值一个对象字面量会触发额外属性检查。

**再加一个订单状态筛选条件，只传 `keyword` 还够吗？**

只传 `keyword` 就把订单状态漏掉了。假如导出接口需要的参数正好是查询参数去掉 `page` 和 `pageSize`，可以用对象解构。

```js
const applied = { keyword: "Java", status: "paid", page: 2, pageSize: 10 };
const { page, pageSize, ...filters } = applied;

console.log(JSON.stringify(filters)); // {"keyword":"Java","status":"paid"}
```

这里的 `applied` 保存的是上一次点击“查询”时提交的条件和当前页码。`...filters` 写在等号左边，意思是把取出 `page` 和 `pageSize` 之后剩下的属性收集到一个新对象里。

让 AI 改完之后，再到第 2 页点一次“导出全部”。对照一下 [Network 面板里的请求参数](./frontend-backend-interaction-interview-questions.md#点击导出全部-为什么只导出了第-2-页)，去掉分页参数之后，`keyword=Java` 和 `status=paid` 还在吗？

<!-- @include: @article-footer.snippet.md -->
