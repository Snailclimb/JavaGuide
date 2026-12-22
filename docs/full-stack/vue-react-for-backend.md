---
title: 后端开发者如何看懂 Vue 和 React 项目？
description: 从一次筛选发出两条订单查询请求说起，借助 Network 面板的调用栈找到 Vue 3 和 React 中调用接口的代码，看看为什么会查错页码、旧请求会覆盖新数据、切换用户后还留着上一个人的备注。
category: 全栈开发实战
tag:
  - Vue 3
  - React
  - AI 编程
  - 前后端交互
head:
  - - meta
    - name: keywords
      content: 后端学前端,Vue3,React,组件通信,响应式,ref,useState,computed,watch,useEffect,重复请求,请求乱序,AI辅助开发
---

咱们以订单列表为例，看看**后端开发者怎么从一个熟悉的接口入手，读懂 Vue 和 React 项目里的代码**。

勾选“只看待审批”之后，哪个组件发起了查询？请求里的筛选条件和页码是从哪儿来的？如果先发出去的请求后返回，怎么避免旧数据覆盖新数据？

文中的例子提供了 Vue 3（组合式 API）和 React（函数组件）两种写法。在代码框上方选一次自己用的框架，后面的代码也会跟着切换。

## 只点了一次筛选，为什么后端收到了两次请求？

在订单列表的第 3 页勾选“只看待审批”，页面应该从第 1 页开始展示待审批的订单。打开浏览器开发者工具的 Network 面板，选中 Fetch/XHR，清空记录，重新操作一次，能看到两次查询。

```http
GET /api/orders?status=pending&page=3
GET /api/orders?status=pending&page=1
```

两条请求只差一个页码。会不会是第 3 页没有数据，前端才去查了第 1 页？

来看一下用 Vue 3 在浏览器中复现这个问题时记录的数据。本地模拟接口把第 3 页的响应延迟了 2 秒。以第一次调用 `fetch` 的时间为起点，统计到响应体读取完毕，时间取整到毫秒。

| 请求    | 发出时间 | 接收完响应的时间 |
| ------- | -------- | ---------------- |
| 第 3 页 | 0 ms     | 2010 ms          |
| 第 1 页 | 0 ms     | 4 ms             |

第 1 页都查完了，第 3 页的结果还没回来。发起第 1 页的查询时，前端压根就不知道第 3 页有没有数据。

### 拿到一个陌生的前端项目，怎么找到调用后端接口的代码？

可以先在项目里搜 `/api/orders`。如果 `/api` 统一配在请求方法的 `baseURL` 中，搜 `/orders` 就能找到查询订单的方法。

一个方法可能有多处调用。**要知道某一次请求是谁发的，我更建议直接看调用栈。** 在 Network 面板中点开带有 `page=3` 的那条请求，切换到 Initiator（发起程序）。

![changeFilter 在 orders.js 第 11 行调用了 load](https://oss.javaguide.cn/github/javaguide/full-stack/network-vue-initiator.webp)

先在调用栈里找到发请求的 `load`，再往下看一行就是 `changeFilter`。点一下右边的 `orders.js:11`，就能跳到调用 `load(next)` 的那一行。

再点开带有 `page=1` 的那条请求，同样能找到 `load`，这次调用它的却是 `watch` 的回调。

### 为什么两次请求的页码不一样？

筛选框、订单列表、分页器都可以单独写成一个组件。筛选条件、当前页码这些随着操作发生变化、又影响页面展示的数据，通常称为组件的**状态（State）**。

下面只保留和查询有关的代码。`query` 保存订单状态和页码，`load` 从其他模块导入，每次调用都会发起查询。页面加载完毕后，勾选一次“只看待审批”，会执行一次 `changeFilter("pending")`。

::: code-tabs#vue-react

@tab Vue 3

```js
const query = ref({ status: "all", page: 3 });

function changeFilter(status) {
  const next = { ...query.value, status };
  load(next);
  query.value = { ...next, page: 1 };
}

watch(query, (next) => load(next), { immediate: true });
```

@tab React

```jsx
const [query, setQuery] = useState({ status: "all", page: 3 });

function changeFilter(status) {
  setQuery({ status, page: 1 });
  load({ ...query, status });
}

useEffect(() => {
  load(query);
}, [query]);
```

:::

- **Vue** 中，`ref` 保存了查询条件，在脚本里通过 `query.value` 读写。执行 `load(next)` 时，`next.page` 还是 3。接着给 `query.value` 赋了一个新对象，监听它的 `watch` 又调了一次 `load`，这次查的是第 1 页。
- **React** 中，`useState` 返回的 `query` 是本次渲染拿到的值。调用 `setQuery` 会安排一次更新，下一行读到的 `query.page` 依然是 3。等更新提交后，`useEffect` 因为依赖的 `query` 变了，又查了一次第 1 页。

![事件处理函数查第 3 页，watch 或 useEffect 又查第 1 页](./images/vue-react-for-backend/duplicate-load.svg)

**这种情况下，删掉 `changeFilter` 中调用 `load` 的那一行就可以了。** 事件处理函数只更新查询条件，统一由 `watch` 或 `useEffect` 发起查询。Vue 里的 `immediate: true` 记得保留，首次进入页面还需要它加载数据。

如果 `query` 里还有关键词、每页条数等其他条件，React 中可以写成 `setQuery((prev) => ({ ...prev, status, page: 1 }))`，避免把这些条件丢了。

给 `changeFilter` 加防抖解决不了这个问题。它本来就只执行了一次，延迟 300 毫秒执行，照样会发两次请求。

检查 AI 对这段代码的修改时，我建议大家在 Network 里确认两件事，首次进入页面能正常加载列表，勾选后只发出一次 `status=pending&page=1` 的请求。光看表格最后显示了哪些订单，很容易漏掉多发的那次请求。

### React 开发环境下为什么会请求两次接口？

刚打开页面，什么都没点，就有两条参数完全一样的请求，可以看看应用根节点有没有开启 `StrictMode`（严格模式）。开发环境下，React 会在组件首次挂载时额外执行一轮 Effect 的设置和清理。Effect 里调用了 `load`，就可能看到两次查询。

开头那两条请求是勾选后才发出的，连页码都不一样，关掉严格模式也没用。

**如果接口一直在查呢？**

我会先看 `useEffect` 的依赖数组。比如依赖是 `[query, load]`，`load` 又定义在组件函数里。每次请求返回后更新列表，组件重新渲染，重新创建一个 `load` 函数。React 用 `Object.is` 一比较，发现 `load` 变了，又执行了一次 Effect。

只有 Effect 用到的函数，可以把定义移到 Effect 里。别为了避免重复请求直接把依赖数组改成 `[]`，这样查询条件变了，Effect 也不会跟着执行了。

## 组件和状态

### 修改了对象的属性，为什么页面没更新？

下面两段代码都把对象里的 `page` 从 1 改成了 2，页面上看到的结果却不一样。

::: code-tabs#vue-react

@tab Vue 3

```js
const query = ref({ page: 1 });

function nextPage() {
  query.value.page++;
}
```

@tab React

```jsx
const [query, setQuery] = useState({ page: 1 });

function nextPage() {
  query.page++;
  setQuery(query);
}
```

:::

Vue 中，模板里用到了 `query.page`，执行 `query.value.page++` 之后，页面上的页码会变成 2。不过，**页码变了，开头的 `watch(query, ...)` 却不会发起新的查询。**

这里的 `query` 是一个 ref，`watch` 默认监听的是 `query.value` 整体的变化。只修改 `page` 属性，`query.value` 还是原来的对象。可以像开头那样换个新对象，写成 `query.value = { ...query.value, page: query.value.page + 1 }`。只关心页码的话，也可以直接监听 `watch(() => query.value.page, (page) => loadPage(page))`。

React 中，传给 `setQuery` 的还是原来的对象。React 用 `Object.is` 比较新旧状态，发现两者相同，就会跳过这次更新。所以控制台打印的页码是 2，页面上显示的却还是 1。把 `nextPage` 里的两行代码换成下面这一行就可以了。

```jsx
setQuery((prev) => ({ ...prev, page: prev.page + 1 }));
```

React 里的 `useRef` 也要注意。修改 `ref.current` 本身不会触发重新渲染，适合保存上一次请求的序号。页面要展示的页码，建议用 `useState` 保存。

### 连续执行 3 次加 1，结果一定是 3 吗？

开头调用 `setQuery` 之后，下一行读到的还是旧页码。咱们把查询条件简化成一个数字，初始值为 0，点击一次按钮执行下面的 `increment`。

::: code-tabs#vue-react

@tab Vue 3

```js
const count = ref(0);

function increment() {
  count.value++;
  count.value++;
  count.value++;
  console.log(count.value);
}
```

@tab React

```jsx
const [count, setCount] = useState(0);

function increment() {
  setCount(count + 1);
  setCount(count + 1);
  setCount(count + 1);
  console.log(count);
}
```

:::

| 观察项                    | Vue 3 | React |
| ------------------------- | ----- | ----- |
| 点击之前按钮上的数字      | 0     | 0     |
| 在 `increment` 中打印的值 | 3     | 0     |
| 页面更新后按钮上的数字    | 3     | 1     |

Vue 这段代码比较好理解，`count.value` 每次自增之后就能读到最新值。不过，**数据更新了，DOM 不一定已经更新了**。如果想在 Vue 完成这次 DOM 更新之后再获取按钮上的文字，可以在异步函数中执行 `await nextTick()`。

React 每次渲染拿到的状态可以理解为一张快照。这次点击执行的 `increment` 函数中，`count` 的值始终为 0。因此，3 次 `setCount(count + 1)` 相当于执行了 3 次 `setCount(1)`。

如果希望在上一次的结果上继续加 1，可以给 `setCount` 传入更新函数。

```jsx
function increment() {
  setCount((n) => n + 1);
  setCount((n) => n + 1);
  setCount((n) => n + 1);
}
```

![直接传值和传更新函数时，React 分别怎样处理 3 次更新](./images/vue-react-for-backend/react-update-queue.svg)

这 3 个函数依次拿到的 `n` 分别是 0、1 和 2。注意，图中的 1 和 2 是 React 处理更新队列时算出的中间结果，按钮上的数字会直接从 0 变成 3。

### 输入框里的内容改了，还没点查询，翻页应该用哪个关键词？

如果约定点击“查询”才应用新的筛选条件，翻页就应该沿用上一次提交的关键词。比如，先搜 `Java`，再把输入框里的内容改成 `Go`，没点“查询”就翻页，应该看到 `Java` 的第 2 页。

![输入框里是 Go，翻页仍然查 Java 的第 2 页](https://oss.javaguide.cn/github/javaguide/full-stack/draft-vs-applied-query.webp)

**正在输入的条件和已经提交的条件，建议分开保存。** 这里用 `draft` 保存输入框里的内容，用 `query` 保存已提交的条件和页码。和开头一样，`query` 变化时由 `watch` 或 `useEffect` 发起查询。下面省略了发请求的代码和分页器。

::: code-tabs#vue-react

@tab Vue 3

```vue
<script setup>
const draft = ref("");
const query = ref({ keyword: "", page: 1 });

function search() {
  query.value = { keyword: draft.value.trim(), page: 1 };
}

function changePage(page) {
  query.value = { ...query.value, page };
}
</script>

<template>
  <input v-model="draft" />
  <button @click="search">查询</button>
</template>
```

@tab React

```jsx
const [draft, setDraft] = useState("");
const [query, setQuery] = useState({ keyword: "", page: 1 });

function search() {
  setQuery({ keyword: draft.trim(), page: 1 });
}

function changePage(page) {
  setQuery((prev) => ({ ...prev, page }));
}

return (
  <>
    <input value={draft} onChange={(e) => setDraft(e.target.value)} />
    <button onClick={search}>查询</button>
  </>
);
```

:::

Vue 的 `v-model` 和 React 这里的 `onChange` 都只更新 `draft`。点击“查询”才会把新的关键词写入 `query`，并把页码重置为 1。`changePage` 只修改页码。

检查这段逻辑时，大家可以对照 Network 里的请求参数看一下。

- 输入框里改成了 `Go`，没点“查询”就翻页，请求参数应该是 `keyword=Java&page=2`。
- 接着点“查询”，这次应该是 `keyword=Go&page=1`。
- 清空输入框再查询，之前的 `Go` 也得清掉。这里用 `||` 把空字符串替换成上一次的关键词，反倒没法取消筛选了。

“导出全部”要导出当前列表的查询结果，同样应该读 `query`，只是得[去掉分页参数](./javascript-typescript-for-backend.md#pick-和-omit-可以删除对象中的属性吗)。

## 同一份数据应该放在哪个组件里？

### 兄弟组件如何共享数据？一定要用状态管理库吗？

不一定。表格里勾选用户，工具栏显示已选人数，把选中的用户 ID 数组 `selectedIds` 放到它们共同的父组件里就够了。这种做法也叫**状态提升（Lifting State Up）**。

![父组件把选中的用户 ID 传给表格，把人数传给工具栏](https://oss.javaguide.cn/github/javaguide/full-stack/lift-shared-state.webp)

::: code-tabs#vue-react

@tab Vue 3

```vue
<UserTable :selected-ids="selectedIds" @change="handleChange" />
<Toolbar :count="selectedIds.length" />
```

@tab React

```jsx
<>
  <UserTable selectedIds={selectedIds} onChange={handleChange} />
  <Toolbar count={selectedIds.length} />
</>
```

:::

父组件通过 props 把 `selectedIds` 传给表格，把人数 `selectedIds.length` 传给工具栏。

在 `UserTable` 中搜一下 `emit("change", ids)`（Vue）或者 `onChange(ids)`（React），就能找到表格通知父组件的地方。接着看父组件的 `handleChange`，它更新了 `selectedIds`，工具栏显示的人数也就跟着变了。

我不建议把这份勾选记录直接放到全局。同一个页面可以有多个表格，每个表格和对应的工具栏共用一份记录就行了，表格之间的勾选互不影响。

### 已经有了用户列表，还需要单独保存用户数量吗？

能够根据已有数据计算出来的值，我一般不会再单独保存一份。比如 `users` 里有所有用户的信息，统计已启用的用户数量，直接算就行了。这样新增、删除、修改用户时，也不用记得再更新一次 `enabledCount`。

::: code-tabs#vue-react

@tab Vue 3

```js
const enabledCount = computed(
  () => users.value.filter((user) => user.enabled).length,
);
```

@tab React

```jsx
const enabledCount = users.filter((user) => user.enabled).length;
```

:::

Vue 的计算属性 `computed` 会根据响应式依赖缓存计算结果。React 函数组件重新渲染的时候，会再次执行上面这行代码。

**后端分页的时候，`users` 里只有当前页的数据。** 这时候能不能直接读接口返回的 `total`，得看这次查询用的是什么条件。

![查询已启用用户和查询全部用户时，total 分别为 12 和 25](./images/vue-react-for-backend/filtered-total.svg)

只查已启用的用户，第 2 页虽然只有 2 条记录，`total` 却正好是咱们要的 12。查全部用户时，`total` 就变成了 25。这时候还想知道已启用的总人数，就得让后端多返回一个统计值，或者再单独查一次。

### 列表渲染时，为什么要指定 key？

列表中的 `key` 用来标识每一项。列表会新增、删除、重新排序的话，我建议用数据本身的唯一 ID 做 `key`。

看一下删除第一行 A 之后，B 和 C 的下标有什么变化。

| 下标 | 删除之前 | 删除之后 |
| ---- | -------- | -------- |
| 0    | A        | B        |
| 1    | B        | C        |
| 2    | C        | —        |

如果用下标作 `key`，原来下标为 1 的行组件可能会被复用来展示 C。假如每行的备注保存在行组件内部，刚才给 B 填的备注就跑到 C 那一行去了。

Vue 中给行组件加上 `:key="user.id"`，React 中写成 `key={user.id}`。这样一来，B 虽然换了位置，框架还能认出它，原来填的备注也还在 B 这一行。

### 切换了用户，为什么编辑框里还保留着上一个用户的内容？

和列表里希望保留每一行的状态相反，切换用户时，咱们可能希望清空编辑框里的草稿。

如果 `Editor` 用自己的 `ref("")` 或者 `useState("")` 保存备注，只改变传入的 `userId`，组件的位置和类型都没变，原来的组件会被复用，内部的备注也就保留了下来。可以把用户 ID 同时作为 `key`。

::: code-tabs#vue-react

@tab Vue 3

```vue
<Editor :key="userId" :user-id="userId" />
```

@tab React

```jsx
<Editor key={userId} userId={userId} />
```

:::

![用 userId 作 key，切换用户时重建编辑框](./images/vue-react-for-backend/component-key.svg)

Vue 和 React 都会在 `key` 变化时重新创建整个编辑框。**原来组件内部没保存的内容会丢失，再切回去也找不回来了。** 想给每个用户保留一份草稿，可以把草稿放在父组件中，按用户 ID 保存和读取。

关掉编辑框再打开，能不能保留备注，也取决于组件还在不在。Vue 的 `v-show` 只是把编辑框隐藏起来。换成 `v-if`，或者 React 中的 `{visible && <Editor />}`，关闭时卸载了组件，保存在组件内部的备注也就没了。

## 组件切换时，之前的请求怎么办？

### 离开列表页了，为什么后端每隔 5 秒还会收到请求？

列表页用 `setInterval` 每隔 5 秒刷新一次，组件卸载时得记得调用 `clearInterval`。否则，原来的定时器还在运行，回到列表页又创建了一个，这时候每隔 5 秒就会发两次请求。

下面的 `refresh` 是从其他模块导入的刷新方法。

::: code-tabs#vue-react

@tab Vue 3

```js
let timer;

onMounted(() => {
  timer = setInterval(refresh, 5000);
});

onUnmounted(() => {
  clearInterval(timer);
});
```

@tab React

```jsx
useEffect(() => {
  const timer = setInterval(refresh, 5000);

  return () => {
    clearInterval(timer);
  };
}, []);
```

:::

Vue 的写法比较直观，挂载时创建定时器，卸载时清除定时器。React 的 `useEffect` 可以返回一个函数，这个函数就是**清理函数**。

![列表组件卸载时清除定时器](https://oss.javaguide.cn/github/javaguide/full-stack/interval-cleanup.webp)

离开列表页，组件不一定会卸载。Vue 用 `<KeepAlive>` 缓存组件时，切换页面可能只是把组件停用了，这时可以在 `onDeactivated` 中停止定时器，在 `onActivated` 中恢复。

### 先发出去的请求后返回，如何避免旧数据覆盖新数据？

从用户 A 的详情页切换到用户 B，B 的信息先返回，A 的信息后返回。每次请求结束都直接更新页面，最后看到的反倒是 A 的信息。

除了[给请求加序号](./frontend-backend-interaction-interview-questions.md#加了防抖-为什么还会出现请求乱序的问题)，还可以利用清理函数。哪怕详情组件没卸载，下一次查询开始前，也能先让上一次查询的结果失效。

下面的 `userId` 由父组件传入。`getUser` 是从其他模块导入的查询方法，成功返回用户对象，失败抛出异常。`result` 用来保存加载状态、用户信息或报错信息。

::: code-tabs#vue-react

@tab Vue 3

```js
const result = ref({ loading: true });

watch(
  () => props.userId,
  async (id, oldId, onCleanup) => {
    let ignore = false;
    onCleanup(() => {
      ignore = true;
    });

    result.value = { loading: true };
    try {
      const user = await getUser(id);
      if (!ignore) result.value = { loading: false, user };
    } catch (error) {
      if (!ignore) result.value = { loading: false, error };
    }
  },
  { immediate: true },
);
```

@tab React

```jsx
const [result, setResult] = useState({ loading: true });

useEffect(() => {
  let ignore = false;

  async function load() {
    setResult({ loading: true });
    try {
      const user = await getUser(userId);
      if (!ignore) setResult({ loading: false, user });
    } catch (error) {
      if (!ignore) setResult({ loading: false, error });
    }
  }

  load();
  return () => {
    ignore = true;
  };
}, [userId]);
```

:::

- Vue 的 `watch` 通过回调的第三个参数 `onCleanup` 注册清理函数。注意这里监听的是 `() => props.userId`。直接写 `watch(props.userId, ...)`，传进去的只是当前 ID 的值，无法监听这个属性后续的变化。
- React 的 `useEffect` 在 `userId` 变化时重新查询。回调只能返回清理函数或者不返回值，所以异步查询单独写在 `load` 里。直接把回调写成 `async` 函数，返回的就成了 Promise。

两种写法都会在下次执行回调前和组件卸载时调用清理函数。这里正好用到了 JavaScript 的闭包，**每次查询都有自己的 `ignore` 变量**。

![切换用户后，A 的 ignore 变成 true，B 的 ignore 仍为 false](./images/vue-react-for-backend/ignore-per-request.svg)

切换到 B 时，清理函数把 A 的 `ignore` 改成了 `true`。此后 A 的请求不管成功还是失败，都不会再更新页面。请求本身仍然可以正常结束，用 `fetch` 的话，还可以配合 `AbortController` 取消已经不需要的查询。

**怎么验证旧请求确实不会影响页面了？**

如果测试只等 1 秒，看到页面显示的是 B 就结束了，这时候 A 可能还没返回。即使去掉代码里的 `ignore` 判断，测试也能通过。

![测试结束后，旧请求 A 的结果覆盖了 B](./images/vue-react-for-backend/early-assertion.svg)

更稳妥的做法是让测试控制两个请求的返回顺序。先让 B 返回，等页面显示 B 的信息，再让 A 返回。**等页面处理完 A 的响应，再检查一次，显示的应该依然是 B。**

旧请求失败时，同样要等页面处理完异常再检查。

- 让 A 先失败，B 还没查完。页面应该继续显示“加载中”。如果把关闭“加载中”的操作挪到 `finally` 里，漏掉了对 `ignore` 的判断，A 就可能提前把 B 的“加载中”关掉了。
- 让 B 先成功，A 再失败。页面应该继续显示 B 的信息。要是只在 `try` 里判断了 `ignore`，B 的信息就可能被 A 的错误提示替换掉。

<!-- @include: @article-footer.snippet.md -->
