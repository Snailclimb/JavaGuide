---
title: 后端开发者必知的 JavaScript 和 TypeScript 核心知识
description: 从 Java 开发者的角度介绍 JavaScript 和 TypeScript 核心知识，讲解对象解构和浅拷贝、箭头函数、闭包、数组常用方法、Promise、async/await、泛型和类型收窄，帮助大家读懂并检查 AI 生成的前端代码。
category: 全栈开发实战
tag:
  - JavaScript
  - TypeScript
  - AI 编程
  - 前后端交互
head:
  - - meta
    - name: keywords
      content: 后端学前端,JavaScript核心知识,TypeScript入门,箭头函数,闭包,Promise,async await,forEach异步,类型收窄,AI编程
---

先来看两行代码，大家觉得输出结果分别是什么？

```js
console.log([1, 2, 3].filter((n) => n > 1));
console.log([1, 2, 3].filter(async (n) => n > 1));
```

大家可以在浏览器的 Console（控制台）里试一下。为了方便对比，我把外面的 `console.log` 去掉了。

![Console 中普通回调只留下 2 和 3，给回调加上 async 之后，1 也留下来了](https://oss.javaguide.cn/github/javaguide/full-stack/console-async-filter.webp)

第一行的结果是 `[2, 3]`，这个应该没什么疑问。第二行就多了一个 `async`，竟然连 1 也留下来了。

**换成 TypeScript，能检查出这个问题吗？** 把这两行代码放到 `.ts` 文件中，开启严格模式，照样可以通过类型检查。至于为什么，后面介绍 Promise 的时候会讲到。

如果你平时主要写 Java，偶尔需要借助 AI 写个前端页面，我建议先花点时间了解一下 JavaScript 和 TypeScript 的基础知识。很多代码咱们看着挺眼熟，实际执行起来和想象中的还真不太一样。

建议大家边看边动手试一下。后面的 JavaScript 代码也可以在控制台分段运行，TypeScript 代码可以放到 [TypeScript Playground](https://www.typescriptlang.org/play) 中运行。

## JavaScript 变量和数据类型

### var、let 和 const 有什么区别？

JavaScript 中可以通过 `var`、`let` 和 `const` 声明变量。现在写 JavaScript 代码，用得比较多的是 ES6 引入的 `let` 和 `const`。

- `var` 声明的变量没有块级作用域。比如在函数内部的 `if` 代码块中用 `var` 声明一个变量，在这个函数中出了 `if` 代码块依然可以访问。
- `let` 和 `const` 声明的变量都有块级作用域。两者的区别在于，`let` 声明的变量可以重新赋值，`const` 声明的变量初始化之后就不能再重新赋值了。

**用 `const` 声明了一个对象，还能修改这个对象的属性吗？**

```js
const user = { name: "Guide" };
user.name = "JavaGuide";
console.log(user.name); // JavaGuide

// user = { name: "Java" }; // TypeError
```

可以。这个和 Java 中用 [`final` 修饰引用类型的变量](../java/basis/java-keyword-summary.md)类似。`user` 不能再指向另外一个对象，但它所指向的对象的属性依然可以修改。

我一般建议优先使用 `const`，需要重新赋值的时候再用 `let`。

### JavaScript 有哪些数据类型？

JavaScript 中有 7 种基本数据类型，分别是 `string`、`number`、`bigint`、`boolean`、`undefined`、`symbol` 和 `null`。除此之外就是对象（Object）了，数组和函数也属于对象。

和 Java 不同，JavaScript 是一门动态类型语言。同一个变量，前面可以赋值为字符串，后面又可以赋值为数字。

```js
let value = "123";
console.log(typeof value); // "string"
value = 123;
console.log(typeof value); // "number"
```

平时咱们用到的整数和小数，比如 `10` 和 `3.14`，在 JavaScript 中都是 `number` 类型。关于 Java 的 `Long` 传到前端可能丢失精度的问题，之前在[前后端交互常见面试题](../interview-preparation/frontend-backend-interaction-interview-questions.md)中介绍过，这里就不重复了。

通过 `typeof` 可以判断一个值的类型，不过有几个结果需要注意。

```js
console.log(typeof null); // "object"
console.log(typeof []); // "object"
console.log(typeof (() => {})); // "function"
console.log(Array.isArray([])); // true
```

`typeof null` 返回 `"object"` 是 JavaScript 的一个历史遗留问题。判断一个值是否为 `null`，直接用 `value === null` 即可。判断一个值是否为数组，推荐使用 `Array.isArray()`。

### `==` 和 `===` 有什么区别？

`==` 在比较两个不同类型的值时，可能会进行类型转换。`===` 称为严格相等运算符，类型不同直接返回 `false`。

```js
console.log("1" == 1); // true
console.log("1" === 1); // false
console.log(null == undefined); // true
console.log(null === undefined); // false
```

实际开发中，建议优先使用 `===` 和 `!==`。明明是同一个 ID，一个接口返回数字，另一个接口返回字符串，最好先把类型统一一下。

**两个对象的属性和值都相同，使用 `===` 比较的结果是什么呢？**

```js
const a = { id: 1 };
const b = { id: 1 };
const c = a;

console.log(a === b); // false
console.log(a === c); // true
```

和 Java 中用 `==` 比较两个对象的引用一样，这里比较的是两个变量是否指向同一个对象。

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

### null 和 undefined 有什么区别？

一个变量声明了还没有赋值，或者访问对象上不存在的属性，得到的都是 `undefined`。`null` 一般用来显式表示一个值为空。

对于后端开发者来说，还有一个区别值得关注。**把这两个值放到对象中，转换成 JSON 字符串，结果一样吗？**

```js
console.log(JSON.stringify({ nickname: undefined })); // '{}'
console.log(JSON.stringify({ nickname: null })); // '{"nickname":null}'
console.log(JSON.stringify([undefined, null])); // '[null,null]'
```

默认情况下，[`JSON.stringify()`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) 会忽略对象中值为 `undefined` 的属性，值为 `null` 的属性则会保留。换成数组，值为 `undefined` 的元素会被转换成 `null`。

假如修改个人信息的接口约定，不传 `nickname` 表示不修改昵称，传 `null` 表示清空昵称。AI 顺手帮你给这个字段加了个默认值 `nickname: nickname ?? null`，原本不打算修改的昵称就有可能被清空了。

### 可选链（`?.`）、`??` 和 `||` 有什么用？

大家在看前端代码的时候，应该经常会碰到类似 `res.data?.total ?? 0` 这样的写法。

```js
const res = { data: { total: 0 } };

console.log(res.data?.total || 10); // 10
console.log(res.data?.total ?? 10); // 0
```

- `?.` 是**可选链运算符**。假如 `res.data` 为 `null` 或 `undefined`，`res.data?.total` 的结果就是 `undefined`，直接访问 `res.data.total` 则会报错。
- `||` 是**逻辑或运算符**。左边的值转换成布尔值为 `false` 时，返回右边的值，否则返回左边的值。
- [`??`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing) 是**空值合并运算符**。只有左边的值为 `null` 或 `undefined` 时，才会返回右边的值。

`0`、`false`、空字符串都有可能是有效值。把这几个值分别代入下面的 `x`，看看两种写法的结果有什么区别。

![逻辑或会把 0、false 和空字符串替换为 10，空值合并会保留这三个值。遇到 null 或 undefined，两种写法都返回 10](./images/javascript-typescript-for-backend/default-values.svg)

**那我统一用 `??` 给字段设置一个默认值不就行了吗？**

还得看这个字段能不能缺。假如双方约定分页接口一定会返回 `total`，后端把它改名为 `count`，前端写了个 `res.data?.total ?? 0`，页面就会悄悄显示“共 0 条”。这种情况我宁愿让页面提示数据加载异常，联调的时候就能发现。

## 解构赋值和对象拷贝

### 什么是解构赋值？

假如要取出对象中的两个属性，比较常规的写法如下。

```js
const user = { id: "1", name: "Guide" };
const id = user.id;
const name = user.name;
```

利用 ES6 引入的**解构赋值（Destructuring Assignment）**，后面两行代码就可以简化为 `const { id, name } = user;`。

对象解构按照属性名取值，数组解构按照位置取值。

```js
const { name: username, age = 18 } = { name: "Guide" };
console.log(username, age); // Guide 18

const [first, second] = ["Java", "Go", "Python"];
console.log(first, second); // Java Go
```

这里的 `name: username` 表示取出 `name` 属性的值，赋给变量 `username`。`age = 18` 表示给 `age` 设置默认值。

有一点要注意，[解构赋值中的默认值](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/Destructuring)只有在取到的值为 `undefined` 时才会生效。假如后端返回了 `{"age":null}`，解构得到的 `age` 依然是 `null`。

### 展开语法中的三个点（`...`）有什么用？

```js
const query = { keyword: "Java", page: 3, pageSize: 10 };

console.log({ ...query, page: 1 }); // { keyword: "Java", page: 1, pageSize: 10 }
console.log({ page: 1, ...query }); // { page: 3, keyword: "Java", pageSize: 10 }
```

`...query` 用到的是 JavaScript 的[展开语法（Spread Syntax）](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/Spread_syntax)。这里把 `query` 自身可枚举的属性复制到了新对象中。**碰到同名属性，后面的值会覆盖前面的值。**

切换筛选条件时，明明写了 `page: 1`，传给后端的页码却还是 3，就可以看看 `...query` 放在了哪里。

同样是三个点，放到解构赋值的左边，含义就变了。

```js
const { page, pageSize, ...filters } = {
  keyword: "Java",
  page: 3,
  pageSize: 10,
};

console.log(page, pageSize); // 3 10
console.log(filters); // { keyword: "Java" }
```

这里的 `...filters` 叫做**剩余属性**，会把剩下的属性收集到一个新对象中。假如一个查询接口需要分页，导出接口只需要筛选条件，就可以这样把分页参数去掉。

### 使用展开语法进行的是深拷贝还是浅拷贝？

浅拷贝。大家看下面这个例子。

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

同样是修改 `copy`，为什么 `original.name` 没变，`original.address.city` 却跟着变了呢？

![浅拷贝后 original 和 copy 各有自己的 name，两个 address 却指向同一对象，城市都从武汉变成长沙](./images/javascript-typescript-for-backend/shallow-copy.svg)

顺着图中两条箭头看，`copy` 和 `original` 各有一个 `name`，两个 `address` 指向的却是同一个对象。要想单独修改 `copy` 里的城市，把 `address` 也复制一份就可以了。

```js
const original = { name: "Guide", address: { city: "武汉" } };
const copy = { ...original, address: { ...original.address } };

copy.address.city = "长沙";
console.log(original.address.city); // 武汉
```

数组也一样。`const copy = [...users]` 得到的是一个新数组，如果数组中存放的是对象，两个数组中对应的元素依然指向同一个对象。

## 函数和数组常用方法

### 什么是箭头函数？

写过 Java 8 [Lambda 表达式](../java/new-features/java8-common-new-features.md)的朋友，对箭头函数的写法应该不会陌生。Java 中使用的是 `->`，JavaScript 中使用的是 `=>`。

```js
function add(a, b) {
  return a + b;
}

const sum = (a, b) => a + b;

console.log(add(1, 2)); // 3
console.log(sum(1, 2)); // 3
```

箭头后面直接跟一个表达式，表达式的值就是函数的返回值。如果用大括号把函数体包起来，就需要通过 `return` 显式返回结果。

**假如我想直接返回一个对象呢？**

```js
const getUser = (id) => ({ id: id });
console.log(getUser("1")); // { id: "1" }
```

如果直接返回这个对象，外面这对小括号可以省略吗？不可以。写成 `(id) => { id: id }`，大括号会被当成函数体，`id:` 会被当成语句标签，函数最终返回的是 `undefined`。当属性名和变量名相同时，`({ id: id })` 还可以简写为 `({ id })`。

另外，[箭头函数](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Functions/Arrow_functions)没有自己的 `this`，用到的 `this` 来自外层作用域。普通函数的 `this` 则和调用方式有关。

### map、filter 和 forEach 有什么区别？

JavaScript 中的函数可以作为参数传递给另外一个函数。咱们经常说的**回调函数（Callback）**就是这样传进去，供对方调用的函数。

比如，想获取所有已启用用户的 ID，可以这样写。

```js
const users = [
  { id: "1", enabled: true },
  { id: "2", enabled: false },
  { id: "3", enabled: true },
];

const ids = users.filter((user) => user.enabled).map((user) => user.id);
console.log(ids); // ["1", "3"]
```

`(user) => user.enabled` 和 `(user) => user.id` 就是两个回调函数。前者告诉 `filter` 哪些元素需要保留，后者告诉 `map` 如何转换每一个元素。

JavaScript 数组中有不少类似的方法，这里简单总结一下。

| 方法      | 作用                       | 返回值                         |
| --------- | -------------------------- | ------------------------------ |
| `filter`  | 筛选满足条件的元素         | 新数组                         |
| `map`     | 对元素进行转换             | 新数组                         |
| `forEach` | 遍历元素并执行回调         | `undefined`                    |
| `find`    | 查找第一个满足条件的元素   | 该元素，找不到返回 `undefined` |
| `some`    | 是否至少有一个元素满足条件 | 布尔值                         |
| `every`   | 是否所有元素都满足条件     | 布尔值                         |

用过 Java Stream 的朋友注意一下，Java Stream 的 `filter` 和 `map` 属于中间操作，具有惰性。JavaScript 数组上的这两个方法调用时就会执行，各自返回一个新数组。

**`map` 返回了一个新数组，原数组中的对象就一定没变吗？**

```js
const users = [{ name: "Guide" }];
const result = users.map((user) => {
  user.name = "JavaGuide";
  return user;
});

console.log(result === users); // false
console.log(users[0].name); // JavaGuide
```

`map` 的回调函数里直接修改了原来的对象。如果想保留原来的数据，可以写成 `users.map((user) => ({ ...user, name: "JavaGuide" }))`。

### 什么是闭包？

一个函数和它所能访问的外部词法环境组合在一起，就形成了[闭包（Closure）](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Guide/Closures)。

光看定义不太好理解，举个简单的例子。

```js
function createCounter() {
  let count = 0;
  return () => ++count;
}

const counter1 = createCounter();
const counter2 = createCounter();

console.log(counter1()); // 1
console.log(counter1()); // 2
console.log(counter2()); // 1
```

`createCounter()` 执行完之后，返回的箭头函数依然可以访问并修改 `count`。每次调用 `createCounter()` 都会创建一个新的局部变量 `count`，所以两个计数器互不影响。

**函数创建的时候，会把用到的外部变量的值复制一份吗？**

```js
let selected = ["1", "2"];
const getSelected = () => selected;

selected = ["3"];
console.log(getSelected()); // ["3"]
```

举个例子，打开确认框时勾选的是 1 号和 2 号用户，点“确定”之前又改选了 3 号。咱们在打开确认框时执行一下 `const ids = [...selected]`，再对比提交时 `getSelected()` 和 `ids` 的值。

![打开确认框时选中 1 和 2，后来改选 3。提交时读取 selected 得到 3，打开时复制的 ids 仍然是 1 和 2](https://oss.javaguide.cn/github/javaguide/full-stack/closure-vs-snapshot.webp)

调用 `getSelected()` 时，读到的是 `selected` 当时的值，所以只会提交 3 号用户的 ID。如果要求提交的 ID 和确认框里展示的一致，展示和提交都用打开确认框时复制的那份 `ids` 就可以了。

## JavaScript 异步编程

### 什么是 Promise？

如果接触过 Java 中的 [`CompletableFuture`](../java/concurrent/completablefuture-intro.md)，理解 Promise 就容易多了。两者都可以用来表示一个异步操作的结果。拿到这个对象的时候，异步操作可能还没有执行完。

JavaScript 中的 [Promise](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise) 有 3 种状态。

- `pending`（待定）表示正在等待结果。
- `fulfilled`（已兑现）表示已经有了结果，可以拿到对应的值。
- `rejected`（已拒绝）表示可以拿到拒绝的原因，比如抛出的异常。

Promise 从 `pending` 变成 `fulfilled` 或者 `rejected` 之后，状态就不会再发生变化了。

```js
const p = Promise.resolve(1);

p.then((n) => n + 1)
  .then((n) => console.log(n))
  .catch((error) => console.error(error));

console.log("JavaGuide");
```

输出结果如下。

```text
JavaGuide
2
```

`Promise.resolve(1)` 返回一个已经处于 `fulfilled` 状态的 Promise。调用 `then` 方法可以指定拿到结果之后要做的事情，`catch` 方法可以用来处理异常。

**为什么可以连续调用两次 `then` 方法？** 因为 `then` 方法也会返回一个新的 Promise。第一个回调返回了 `n + 1`，第二个回调拿到的值就是 2。假如第一个回调中抛出了异常，第二个 `then` 中打印结果的回调就不会执行，异常会传递给后面的 `catch`。

那为什么先打印了 `JavaGuide` 呢？即使 Promise 已经有了结果，`then` 的回调也会作为微任务（Microtask），等当前的同步代码执行完之后再执行。

### async 和 await 有什么用？

利用 `async` 和 `await`，咱们可以用类似写同步代码的方式来写异步代码。

```js
async function getValue() {
  return 1;
}

const result = getValue();
console.log(result instanceof Promise); // true
result.then((value) => console.log(value)); // 1
```

明明返回的是 1，怎么调用 `getValue()` 拿到的却是一个 Promise？

**调用 `async` 函数，返回的一定是一个 Promise。** 函数正常返回一个普通值，这个值就会成为 Promise 兑现的结果。函数内部抛出了异常且没有捕获，返回的 Promise 就会被拒绝。

如果想拿到 Promise 兑现的结果，还可以使用 `await`。大家看看下面这段代码的输出顺序。

```js
async function test() {
  console.log(1);
  const value = await Promise.resolve(2);
  console.log(value);
}

test();
console.log(3);
```

结果是 `1、3、2`。

调用 `test()` 之后，先执行 `console.log(1)`。执行到 [`await`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/await) 时，`test` 函数会暂停执行，外面的 `console.log(3)` 照常执行。等轮到 `test` 继续执行时，再打印 2。

**`await` 暂停的是当前异步函数的执行**，浏览器主线程还可以继续做其他事情。假如等待的 Promise 被拒绝了，`await` 会抛出异常，咱们可以通过 `try...catch` 捕获。

### 为什么 filter 的回调加了 async，一个元素都没过滤掉？

```js
const nums = [1, 2, 3];
console.log(nums.filter(async (n) => n > 1)); // [1, 2, 3]
```

拿第一个元素 1 来说，`1 > 1` 的结果为 `false`。不过，加上 `async` 之后，回调函数返回给 [`filter`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/filter) 的是一个 Promise 对象。

```js
console.log(Boolean(false)); // false
console.log(Boolean(Promise.resolve(false))); // true
```

`filter` 根据回调函数返回值的真假决定是否保留当前元素。**Promise 对象转换成布尔值的结果为 `true`**，所以这 3 个元素都被保留了。

上面这个例子把 `async` 去掉即可。假如判断条件确实需要异步获取呢？可以先拿到每个元素对应的判断结果，再进行筛选。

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

两种写法放到一起看，区别就在 `filter` 的回调函数返回了什么。

![直接把异步回调传给 filter 会留下全部元素，先用 Promise.all 拿到布尔值再筛选，才会排除 1](./images/javascript-typescript-for-backend/async-filter.svg)

拿第一个元素 1 来说，上面的回调返回了一个 Promise 对象，下面的回调返回的则是 `flags[0]`，也就是 `false`。这里 `Promise.all` 得到的结果和传入的 Promise 顺序一致，即使最后一个最先执行完，`flags[0]` 依然对应 `nums[0]`。

至于 TypeScript 为什么没报错，大家可以在编辑器里点进 `filter` 的类型定义看一下。以 TypeScript 6.0.3 中普通数组的 `filter` 为例，常用的这个重载允许回调返回 `unknown`，并没有要求一定返回 `boolean`。

### forEach 中使用了 await，为什么没等异步操作执行完？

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

这里用 [`Promise.withResolvers()`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise/withResolvers) 创建了一个 Promise。调用 `resolve()` 之后，两个回调才能继续往下执行。

在支持这个方法的浏览器控制台运行上面的代码，结果如下。

```text
undefined
执行完毕
1
2
```

假如 `await result` 真的能等两个回调都执行完，最后一行 `resolve()` 还有机会执行吗？

[`forEach`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/forEach) 调用了两次回调函数，每次调用都会返回一个 Promise。不过，`forEach` 会忽略回调函数的返回值，它自己返回的是 `undefined`。也就是说，外面的 `await result` 相当于 `await undefined`。

![test 打印“执行完毕”时，forEach 的两个回调都还在等同一个 Promise。调用 resolve() 之后，两个回调才依次打印 1 和 2](./images/javascript-typescript-for-backend/foreach-await.svg)

大家可以把 `test` 里的 `resolve()` 注释掉再试试。“执行完毕”照样能打印出来，两个回调却都停在了 `await promise` 这一行，1 和 2 也就打印不出来了。

同样的道理，在 `forEach` 外面包一层 `try...catch`，也捕获不到 `async` 回调中抛出并导致 Promise 被拒绝的异常。

### for...of、Promise.all 和 Promise.allSettled 如何选择？

假设 `getUser(id)` 是一个异步函数，通过用户 ID 获取用户信息。

如果需要等上一次查询结束之后再进行下一次查询，可以使用 `for...of` 配合 `await`。

```js
async function getUsers(ids, getUser) {
  const users = [];
  for (const id of ids) {
    users.push(await getUser(id));
  }
  return users;
}
```

如果几个查询之间没有依赖关系，想并发执行，就可以用 `Promise.all`。

```js
async function getUsers(ids, getUser) {
  const tasks = ids.map((id) => getUser(id));
  return Promise.all(tasks);
}
```

注意，执行 `map` 的时候就已经调用了 `getUser`。把 `Promise.all(tasks)` 改成 `await tasks` 可不行，`tasks` 是个普通数组，`await` 不会帮你逐个等待里面的 Promise。

**其中一次查询失败了，其他查询会被取消吗？**

不会。只要其中一个 Promise 被拒绝，[`Promise.all`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise/all) 返回的 Promise 就会被拒绝。其他已经发出去的请求依然可能继续执行。

假如咱们想知道每一次调用的结果，可以使用 [`Promise.allSettled`](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)。等所有 Promise 都有了结果，再统一处理。每一项都有一个 `status` 属性，状态为 `fulfilled` 时通过 `value` 获取结果，为 `rejected` 时通过 `reason` 获取失败原因。

**用 `Promise.allSettled` 统计请求成功的次数，直接数一下有几个 `fulfilled` 就可以了吗？**

先看看项目中是怎么封装请求方法的。假如直接返回 `fetch` 的结果，收到 HTTP 403 响应，对应的 Promise 依然可以是 `fulfilled`。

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

这里有两个同名的 `status`。外面的 `r.status` 是 Promise 的状态，里面的 `r.value.status` 才是 HTTP 状态码。收到了两次响应，只有一次 HTTP 状态码在 200～299 之间。假如接口还定义了业务状态码，就得再判断一下业务是否执行成功。

另外，`Promise.all` 和 `Promise.allSettled` 都不会帮你限制请求的并发数。如果一次要查询几千个用户，我更建议先看看后端能不能提供一个批量查询接口。

## TypeScript 核心知识

### TypeScript 和 JavaScript 有什么关系？

TypeScript（简称 TS）在 JavaScript 的基础上增加了静态类型检查。举个例子，下面这个函数用来计算两个数的和。

```ts
function add(a: number, b: number): number {
  return a + b;
}

console.log(add(1, 2)); // 3
// console.log(add(1, "2")); // 类型检查不通过
```

参数后面的 `: number` 指定了参数的类型，右括号后面的 `: number` 指定了返回值的类型。如果去掉这几个类型注解，换成 JavaScript，调用 `add(1, "2")` 会得到字符串 `"12"`。

**TypeScript 中的变量都需要显式指定类型吗？** 不需要，很多情况下 TypeScript 可以根据上下文推断出类型。比如 `let count = 0`，TypeScript 会推断出 `count` 是 `number` 类型。接下来写 `count = "1"`，类型检查就会报错。

### interface 和 type 有什么区别？

Java 中的接口用 `interface` 定义，TypeScript 中也有 `interface` 这个关键字。前端项目里经常用它来描述一个对象有哪些属性、每个属性是什么类型。

```ts
interface User {
  id: string;
  name: string;
  nickname?: string | null;
}

const user: User = { id: "1", name: "Guide" };
console.log(user.nickname); // undefined
```

这里有两个符号需要解释一下。

- `?` 表示这个属性是可选的，创建 `User` 对象时可以不提供 `nickname`。
- `|` 表示联合类型（Union Type），`string | null` 表示值可以是字符串，也可以是 `null`。

开启 `strictNullChecks`（严格空值检查）之后，TypeScript 推断出 `user.nickname` 的类型为 `string | null | undefined`。上面的例子没有传昵称，实际读到的是 `undefined`。

上面的 `User` 也可以用 `type` 来定义。

```ts
type User = {
  id: string;
  name: string;
  nickname?: string | null;
};
```

`type` 用来定义类型别名，除了对象类型，还可以给联合类型等起别名，例如 `type Status = "pending" | "success" | "error"`。`interface` 支持同名接口的声明合并，`type` 定义的类型别名不能重复声明。

单纯描述一个接口返回的对象，两种写法都可以，和项目里已有的写法保持一致就好。

### 如何看懂 `Promise<Page<User>>` 这种写法？

写过 Java [泛型](../java/basis/generics-and-wildcards.md)的朋友，应该很容易理解下面这段代码。

```ts
interface Page<T> {
  records: T[];
  total: number;
}

type User = { id: string; name: string };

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

调用 `listUsers()` 拿到的是一个 Promise，等它成功之后，`await` 拿到的才是右边的分页对象，类型为 `Page<User>`。

把 `Page<T>` 里的 `T` 换成 `User`，`records` 的类型就是 `User[]`，也可以写成 `Array<User>`。所以上面这个例子中，`page.records[0].name` 取到的就是 `"Guide"`。

**有了返回值类型，TypeScript 会帮我们检查后端返回的 JSON 数据吗？**

把上面代码中的 `total: 1` 改成 `total: "1"`，TypeScript 可以检查出类型错误。换成 `return JSON.parse('{"records":[],"total":"1"}')`，同样是字符串类型的 `total`，类型检查却能通过，打印的结果也从数字 2 变成了字符串 `"11"`。这又是为什么呢？

### any 和 unknown 有什么区别？

TypeScript 中 `JSON.parse` 的返回值类型是 `any`。一个变量的类型为 `any` 时，访问一个根本不存在的属性，甚至调用一个不存在的方法，类型检查都可以通过。

```ts
const data: any = JSON.parse('{"total":"10"}');
console.log(data.total + 1); // "101"
```

`unknown` 和 `any` 一样，可以接收任意类型的值。不过，直接访问 `unknown` 类型变量的属性，TypeScript 会报错。需要先判断一下它的类型。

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

为什么判断了 `typeof data === "object"`，后面还要加上 `data !== null` 呢？前面提到过，`typeof null` 的结果也是 `"object"`。

**直接让 AI 加个 `as` 类型断言不就行了吗？**

```ts
const data: unknown = JSON.parse('{"total":"10"}');
const page = data as { total: number };

console.log(typeof page.total); // "string"
console.log(page.total + 1); // "101"
```

[类型断言](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#type-assertions)在编译成 JavaScript 的时候就被移除了。`as` 可以改变 TypeScript 对这段代码的类型判断，既不会校验接口返回的数据，也不会把字符串 `"10"` 转换成数字 10。

实际开发中，如果项目已经在公共请求方法里统一做了响应数据校验，直接复用就可以了。

### 什么是类型收窄？

通过 `typeof`、`in` 等判断，TypeScript 可以把一个变量的类型范围缩小，这个过程就叫做[类型收窄（Narrowing）](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)。

除了上面介绍的 `unknown`，咱们再看一个联合类型的例子。

```ts
type Result =
  | { success: true; data: string }
  | { success: false; message: string };

function printResult(result: Result) {
  if (result.success) {
    console.log(result.data);
  } else {
    console.log(result.message);
  }
}

printResult({ success: true, data: "JavaGuide" }); // JavaGuide
printResult({ success: false, message: "查询失败" }); // 查询失败
```

注意这里的 `true` 和 `false`，它们本身就可以作为类型。`success: true` 表示这个属性的值只能是 `true`。

假如把 `console.log(result.data)` 放到 `if` 前面，TypeScript 会报错。因为查询失败的情况下，`result` 中压根就没有 `data` 属性。进入 `if` 分支之后，TypeScript 根据 `success` 的值就可以确定 `result` 一定有 `data` 属性了。

### Pick 和 Omit 可以删除对象中的属性吗？

假设列表查询需要传 `keyword`、`page` 和 `pageSize`，导出只需要传 `keyword`。你让 AI 去掉导出时的分页参数，它给出了下面这段代码。

```ts
type Query = {
  keyword: string;
  page: number;
  pageSize: number;
};

type ExportParams = Pick<Query, "keyword">;

const query = { keyword: "Java", page: 3, pageSize: 10 };
const params: ExportParams = query;

console.log(JSON.stringify(params));
```

`Pick` 和 `Omit` 都是 TypeScript 内置的[工具类型](https://www.typescriptlang.org/docs/handbook/utility-types.html)。

- `Pick<Query, "keyword">` 从 `Query` 类型中选取 `keyword` 属性。
- `Omit<Query, "page" | "pageSize">` 从 `Query` 类型中排除 `page` 和 `pageSize` 属性。

对于上面的 `Query`，两种写法得到的类型都是 `{ keyword: string }`。

**大家猜一下，最后一行打印的结果是什么？**

```text
{"keyword":"Java","page":3,"pageSize":10}
```

两个分页参数竟然都还在！把赋值的那一行改成 `const params: ExportParams = { keyword: query.keyword };`，再执行一次 `JSON.stringify(params)`，这次得到的就只有 `{"keyword":"Java"}` 了。

两次给 `params` 标注的类型都是 `ExportParams`，大家留意一下图中 `params` 这个标签分别贴在哪个对象上。

![只改类型时，query 和 params 指向同一个对象，3 个属性都还在。新建的对象里只有 keyword](https://oss.javaguide.cn/github/javaguide/full-stack/pick-vs-new-object.webp)

看左边的两个标签。`query` 指向的对象包含 `ExportParams` 要求的 `keyword` 属性，类型也符合要求，所以可以赋值给 `params`。赋值之后，两个变量指向的还是同一个对象。右边的写法则创建了一个只包含 `keyword` 的新对象。

**`Pick` 和 `Omit` 操作的都是类型，运行时并没有删除任何属性。**

有兴趣的朋友可以把 `query` 右边的对象字面量直接赋给 `const params: ExportParams` 试试。这时 TypeScript 反倒会提示多了 `page` 属性。这是因为直接赋值一个对象字面量会触发[额外属性检查](https://www.typescriptlang.org/docs/handbook/2/objects.html#excess-property-checks)。

所以，让 AI 修改接口参数之后，我建议大家打开浏览器开发者工具的 Network 面板，看一下实际发给后端的参数。就拿这个例子来说，`page` 和 `pageSize` 还在不在，一眼就能看出来。

<!-- @include: @article-footer.snippet.md -->
