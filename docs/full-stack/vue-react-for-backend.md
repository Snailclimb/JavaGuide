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

假如你用 Spring Boot 写了个订单查询接口，让 AI 给订单列表加了一个“只看待审批”的筛选条件。

翻到第 3 页，勾选一下“只看待审批”。按理说，这时候应该从第 1 页开始查。打开后端日志一看，第 3 页和第 1 页各查了一次。

## 只点了一次筛选，为什么后端收到了两次请求？

咱们先回到没勾选的第 3 页，打开浏览器开发者工具的 Network 面板，选中 Fetch/XHR，清空之前的记录，再勾选一次。看看浏览器发出去的这两条请求。

```http
GET /api/orders?status=pending&page=3
GET /api/orders?status=pending&page=1
```

会不会是第 3 页没有数据，前端才去查了第 1 页？

可以先看一下两次请求的时间。下面是用 Vue 3 在浏览器中复现这个问题时记录的一组数据。为了方便观察，本地模拟接口把第 3 页的响应延迟了 2 秒。以第一次调用 `fetch` 的时间为起点，统计到响应体读取完毕，时间取整到毫秒。

| 请求    | 发出时间 | 接收完响应的时间 |
| ------- | -------- | ---------------- |
| 第 3 页 | 0 ms     | 2010 ms          |
| 第 1 页 | 0 ms     | 4 ms             |

第 1 页都查完了，第 3 页的结果还没回来。可见，发起第 1 页的查询时，前端压根就不知道第 3 页有没有数据。

### 拿到一个陌生的前端项目，怎么找到调用后端接口的代码？

写 Spring Boot 项目，知道请求路径就能顺着 `@RequestMapping`、`@GetMapping` 找到 Controller 方法。看前端代码也可以搜 `/api/orders`。假如 `/api` 统一配在请求方法的 `baseURL` 中，就搜 `/orders` 试试。

不过，就算找到了查询订单的方法，项目里有十几处都调用了它，**这两次是谁调的呢？**

在 Network 面板中点开带有 `page=3` 的那条请求，切换到 Initiator（发起程序），就能看到这次请求的调用栈。

![第 3 页请求的调用栈中，changeFilter 在 orders.js 第 11 行调用了 load](https://oss.javaguide.cn/github/javaguide/full-stack/network-vue-initiator.webp)

先在调用栈里找到发请求的 `load`，再往下看一行就是 `changeFilter`。点一下右边的 `orders.js:11`，就能跳到调用 `load(next)` 的那一行。

再点开带有 `page=1` 的那条请求，同样能找到 `load`，这次调用它的却是 `watch` 的回调。

### 为什么两次请求的页码不一样？

订单列表、筛选框、分页器都可以单独写成一个组件。在订单列表组件里，咱们找到了勾选时执行的 `changeFilter` 函数。它用到了一个变量 `query`，里面保存着当前页码和筛选条件。这些随着操作发生变化、又影响页面展示的数据，咱们通常称为组件的**状态（State）**。

下面只看执行一次 `changeFilter("pending")` 会发生什么。假设页面已经加载完毕，`load` 是从其他模块导入的函数，每调用一次就发一次请求。

Vue 3 的例子用的是组合式 API，React 用的是函数组件，只保留了和问题相关的代码。在代码框上方选一次自己项目里用的框架，后面的例子也会跟着切换。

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

- **Vue** 中，`ref` 保存了查询条件，在脚本里通过 `query.value` 读写。执行 `load(next)` 时，只改了订单状态，`next.page` 还是 3。紧接着给 `query.value` 赋了一个新对象，监听它的 `watch` 又调用了一次 `load`，这次查的是第 1 页。
- **React** 中，`useState` 返回的 `query` 是这次渲染拿到的值。调用 `setQuery` 会安排一次更新，接下来那行代码读到的 `query.page` 依然是 3。等新状态对应的更新提交之后，`useEffect` 发现依赖的 `query` 变了，用新的查询条件又查了一次第 1 页。

![勾选一次，事件处理函数仍查第 3 页，更新条件后 watch 或 useEffect 又查第 1 页](./images/vue-react-for-backend/duplicate-load.svg)

假如 AI 建议给 `changeFilter` 加个 300 毫秒的防抖，有用吗？

用户就点了一次，`changeFilter` 也只执行了一次。加上防抖，300 毫秒之后，该发的两次请求照样会发出去。

**这种情况下，删掉 `changeFilter` 中调用 `load` 的那一行就可以了。** 事件处理函数只负责更新查询条件，统一由 `watch` 或 `useEffect` 发起查询。Vue 中的 `immediate: true` 也不用删，首次进入页面还需要它加载数据。

**反过来，如果 AI 保留了事件里的 `load`，删掉了 `watch` 或者 `useEffect` 呢？**

勾选时倒是只查了一次，查的却是第 3 页。再刷新一下页面，连首次加载列表的请求也没了。

上面 `query` 中只有 `status` 和 `page` 两个属性。假如还有关键词和每页显示的条数，切换状态时也得保留，React 中可以写成 `setQuery((prev) => ({ ...prev, status, page: 1 }))`。

改完之后再试一下，勾选时应该只发一次 `status=pending&page=1` 的请求。让 AI 补测试时，我建议在发送 HTTP 请求的地方记录调用次数和参数。假如直接把整个 `load` 方法替换成返回固定数据的 Mock，只检查表格里展示了几条记录，原来多查了一次的代码也有可能通过。

### React 开发环境下为什么会请求两次接口？

假如刚打开页面，什么都没点，就有两条参数完全一样的请求，可以看一下应用根节点有没有开启 [`StrictMode`（严格模式）](https://zh-hans.react.dev/reference/react/StrictMode)。开发环境下，React 会在组件首次挂载时额外执行一轮 Effect 的设置和清理。假如在 Effect 中调用了 `load`，就可能看到两次查询。

开头那个例子，页面早就打开了，勾选一次，先查第 3 页再查第 1 页。即便关掉严格模式，这两次请求也都还在。

**要是没点筛选，接口却一直在查呢？**

看看 `useEffect` 的第二个参数，也就是依赖数组。假如写的是 `[query, load]`，看看 `load` 定义在哪里。要是在组件函数里，每次渲染都重新定义了一个 `load`，会怎么样？

查询回来更新列表，组件重新渲染。React 用 `Object.is` 一比较，发现 `load` 变了，又执行了一次 Effect。

假如这个函数只有 Effect 会用到，可以把它的定义移到 Effect 里面。要是 AI 把依赖数组改成了 `[]`，记得再点一次筛选，看看查询条件变了之后，订单列表还会不会更新。

## 组件和状态

### 修改了对象的属性，为什么页面没更新？

假设要把当前页码从 1 改成 2，下面两种写法都能让页面显示第 2 页吗？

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

Vue 中，模板里用到了 `query.page`，执行 `query.value.page++` 之后，页面上的页码会变成 2。

**那开头的 `watch(query, ...)` 会跟着查第 2 页吗？**

不会。这里的 `query` 是一个 ref，`watch` 默认监听的是 `query.value` 整体的变化。只改对象里的 `page` 属性，`query.value` 还是原来的对象。可以像开头那样换个新对象，写成 `query.value = { ...query.value, page: query.value.page + 1 }`。假如只关心页码，也可以直接监听 `watch(() => query.value.page, (page) => loadPage(page))`。

React 中，`query.page` 虽然变成了 2，但传给 `setQuery` 的还是原来的对象。React 用 `Object.is` 比较新旧状态，发现两者相同，就会跳过这次更新。控制台打印的页码是 2，页面上显示的却还是 1。把 `nextPage` 里的两行代码换成下面这一行就可以了。

```jsx
setQuery((prev) => ({ ...prev, page: prev.page + 1 }));
```

用 React 的朋友还可以留意一下 `useRef`。修改 `ref.current` 本身不会触发重新渲染，拿它保存上一次请求的序号没问题。要是拿它保存页面上显示的页码，还得等别的操作触发了渲染，页面上的数字才可能跟着变。

### 连续执行 3 次加 1，结果一定是 3 吗？

回到开头那段 React 代码，调用 `setQuery` 之后，怎么读到的还是旧页码呢？咱们把查询条件换成一个数字试试。按钮上的数字初始为 0，点击一次执行下面的 `increment`。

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

React 每次渲染拿到的 state 可以理解为一张[快照](https://zh-hans.react.dev/learn/state-as-a-snapshot)。这次点击执行的 `increment` 函数中，`count` 的值始终为 0。因此，3 次 `setCount(count + 1)` 相当于执行了 3 次 `setCount(1)`。

如果希望在上一次的结果上继续加 1，可以给 `setCount` 传入更新函数。

```jsx
function increment() {
  setCount((n) => n + 1);
  setCount((n) => n + 1);
  setCount((n) => n + 1);
}
```

这次传给 `setCount` 的是 3 个函数。第 2 个函数拿到的 `n` 还是 0 吗？

![同一次点击中，3 次 setCount(count + 1) 都把值设为 1，传入 3 个更新函数则从 0 开始依次算出 1、2、3](./images/vue-react-for-backend/react-update-queue.svg)

这 3 个函数依次拿到的 `n` 分别是 0、1 和 2。注意，图中的 1 和 2 是 React 处理更新队列时算出的中间结果，按钮上的数字会直接从 0 变成 3。

### 输入框里的内容改了，还没点查询，翻页应该用哪个关键词？

这取决于具体的需求。假设只有点击“查询”按钮才应用新的筛选条件，翻页沿用上一次查询的条件。

比如，输入 `Java`，点一下“查询”。看到第 1 页的结果之后，把输入框里的内容改成 `Go`，先别点“查询”，直接点第 2 页。

![只改了输入框、还没点击查询，翻页请求沿用上次提交的 Java，查询第 2 页](https://oss.javaguide.cn/github/javaguide/full-stack/draft-vs-applied-query.webp)

这时候咱们要看的是 `Java` 的第 2 页。等到真正点了“查询”，才去查 `Go` 的第 1 页。**输入框里的关键词和当前列表使用的关键词，完全有可能是两个不同的值。**

可以用 `draft` 保存正在输入的内容，用 `query` 保存已经提交的查询条件。还是按开头的写法，`query` 变化时由 `watch` 或 `useEffect` 发起查询。下面省略了发请求的代码和分页器，翻页时调用 `changePage`。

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

Vue 的 `v-model` 和 React 这里的 `onChange` 都只更新 `draft`。要是 AI 建议把 `draft` 和 `query.keyword` 合成一个变量，刚才翻页的时候，一个是 `Go`，另一个是 `Java`，该留下哪一个呢？

让 AI 写这类功能时，我建议大家多测一步。**输入框里已经改成了 `Go`，没点“查询”就翻页，发出去的请求里应该是 `keyword=Java&page=2`。** 只测试“输入时不发请求，点击查询后能搜到数据”，即使翻页时用错了关键词，测试也能通过。

接着点“查询”，确认查到的是 `Go` 的第 1 页。再把输入框清空，重新点一次“查询”。假如 AI 给关键词加了个默认值，React 中写成了 `draft.trim() || query.keyword`，Vue 中写成了 `draft.value.trim() || query.value.keyword`，请求里带的关键词又变成了什么呢？

还是 `Go`。空字符串在这里表示取消关键词筛选，用 `||` 取默认值，反倒把上一次的关键词又带上了。

假如再给这个列表加一个“导出全部”按钮，要求导出当前查询结果，该读哪个变量？还是 `query`，只是得[去掉分页参数](./javascript-typescript-for-backend.md#pick-和-omit-可以删除对象中的属性吗)。

## 同一份数据应该放在哪个组件里？

### 兄弟组件如何共享数据？一定要用状态管理库吗？

不一定。比如，表格和工具栏是两个兄弟组件。在表格里勾选了两个用户，工具栏怎么知道该显示“已选 2 人”呢？

比较简单的做法是把选中的用户 ID 数组 `selectedIds` 放到它们共同的父组件中。

![表格通知父组件更新选中的用户 ID，父组件把选中名单传给表格，把人数传给工具栏](https://oss.javaguide.cn/github/javaguide/full-stack/lift-shared-state.webp)

打开父组件的代码，大家可能会看到下面这几行。表格和工具栏都是它的子组件。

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

父组件通过 props 把勾选的用户 ID 传给表格，把人数传给工具栏。取消一个勾选，表格怎么告诉父组件呢？

在 `UserTable` 中搜一下 `emit("change", ids)`（Vue）或者 `onChange(ids)`（React），就能找到通知父组件的地方。接着看父组件的 `handleChange`，它把 `selectedIds` 换成了新的 ID 数组。工具栏再拿到的 `count` 就是 1 了。

这种把多个组件共享的状态放到共同父组件中的做法，也叫**状态提升（Lifting State Up）**。

**那把 `selectedIds` 放到全局，其他组件用起来岂不是更方便？**

假如现在要给项目选成员和审批人，AI 把刚才的表格和工具栏封装成了一个选人组件，在同一个页面上用了两次。大家可以在左边的成员列表里勾选两个人，看看右边的审批人列表上方显示的是“已选 0 人”还是“已选 2 人”。

这两个地方用的是同一个组件，选中的人却要分开保存。把 `selectedIds` 放在选人组件内部，每个选人组件就有自己的一份。假如都去读写全局的同一个 `selectedIds`，勾选成员的时候，审批人也跟着变了。

### 已经有了用户列表，还需要单独保存用户数量吗？

假设 `users` 中保存了所有用户的信息，现在要统计一下已启用的用户数量。AI 给你定义了一个新的状态 `enabledCount`，每次新增、删除、修改用户之后都要重新给它赋值。

有这个必要吗？直接根据 `users` 计算就可以了。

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

这个例子有个前提，**`users` 中包含了全部用户**。假如后端返回的是分页数据，系统里有 25 个用户，其中 12 个已启用，每页显示 10 人。想在页面上显示“已启用 12 人”，直接用接口返回的 `total` 行不行？

![只查已启用的用户，第 2 页有 2 人，total 为 12。查全部用户，第 2 页有 10 人，total 为 25](./images/vue-react-for-backend/filtered-total.svg)

得看这次查的是什么。只查已启用的用户，第 2 页虽然只有 2 条记录，`total` 却正好是咱们要的 12。换成查询全部用户，`total` 就变成了 25。要是展示全部用户的时候也得显示已启用的人数，光靠当前页的数据和这个 `total` 就算不出来了。

### 列表渲染时，为什么要指定 key？

假如列表中有 A、B、C 三个用户，每一行都有一个输入框，输入的备注保存在行组件自己的状态中。给 B 填了个备注“重点关注”，然后删掉第一行 A。

| 下标 | 删除之前 | 删除之后 |
| ---- | -------- | -------- |
| 0    | A        | B        |
| 1    | B        | C        |
| 2    | C        | —        |

如果用下标作为 `key`，原来下标为 1 的行组件可能会被复用来展示 C，刚才给 B 填的备注就跑到 C 那一行去了。

每个用户都有唯一的 ID，直接用它当 `key` 就行。Vue 中给行组件加上 `:key="user.id"`，React 中写成 `key={user.id}`。这样一来，B 虽然换了位置，框架还能认出它，原来填的备注也还在 B 这一行。

### 切换了用户，为什么编辑框里还保留着上一个用户的内容？

`key` 除了用在列表渲染中，还可以用来重置组件的状态。

假设编辑框 `Editor` 用自己的 `ref("")` 或者 `useState("")` 保存尚未提交的备注。从用户 A 直接切换到用户 B，编辑框始终处于打开状态，只有传入的 `userId` 变了。

这种情况下，组件的类型和位置都没变，原来的组件会被复用。传入的用户 ID 虽然变了，组件中保存的备注却还在。

如果希望切换用户时清空备注，可以把用户 ID 作为 `key`。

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

比如，给用户 A 输入了一条备注“重点关注”，还没保存就切换到了用户 B。加不加 `key`，区别就出来了。

![只改 userId 会保留用户 A 的备注，用 userId 作 key 会重建编辑框并清空组件内的备注](./images/vue-react-for-backend/component-key.svg)

Vue 和 React 都会在 `key` 变化时重新创建整个编辑框，里面其他没保存的内容也会丢失。

**那我再切回用户 A，原来输入的备注还在吗？** 也不在了。如果希望每个用户都能保留一份草稿，可以把草稿放到父组件中，根据用户 ID 保存和读取。假如备注本来就保存在父组件中，单独给子组件换个 `key` 也清不掉它。

**假如关掉编辑框再打开，备注还在吗？** 看看关掉的时候组件还在不在。Vue 的 `v-show` 只是把编辑框隐藏起来，再打开还能看到备注。换成 `v-if`，或者 React 中的 `{visible && <Editor />}`，关闭时卸载了组件，保存在组件内部的备注也就没了。

## 组件切换时，之前的请求怎么办？

### 离开列表页了，为什么后端每隔 5 秒还会收到请求？

假设订单列表每隔 5 秒刷新一次。点击订单进了详情页，列表组件已经卸载，Network 里却还在查订单列表。再回到列表页，每隔 5 秒就能看到两条请求。大家可以在项目里搜一下 `setInterval`，看看每次创建定时器之后，有没有对应的 `clearInterval`。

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

![组件卸载后，没清理的定时器仍会每隔 5 秒发起请求，调用 clearInterval 后就不再定时刷新](https://oss.javaguide.cn/github/javaguide/full-stack/interval-cleanup.webp)

挂载一次列表组件就会创建一个定时器。漏了清理，之前的定时器还在运行，回到列表页又创建了一个。

这里说的离开页面，指的是组件被卸载。比如使用了 Vue 的 [`<KeepAlive>`](https://cn.vuejs.org/guide/built-ins/keep-alive.html) 缓存组件，切换页面时组件可能只是被停用，这时就要考虑在 `onDeactivated` 中停止定时器，在 `onActivated` 中恢复。

### 先发出去的请求后返回，如何避免旧数据覆盖新数据？

先查看用户 A 的信息，紧接着切换到用户 B。B 的信息先返回，A 的信息后返回。如果每次请求结束都直接更新页面，最后看到的反倒是 A 的信息。

前后端交互篇介绍过[给请求加序号的办法](./frontend-backend-interaction-interview-questions.md#加了防抖-为什么还会出现请求乱序的问题)。这里还可以利用刚才提到的清理函数。用户从 A 切换到 B，哪怕详情组件没卸载，下一次查询开始之前，也能先让 A 的结果失效。

假设父组件把用户 ID 传给详情组件，`getUser` 是从其他模块导入的查询方法。查询成功返回用户对象，失败就抛出异常。咱们用一个对象 `result` 保存加载状态、用户信息或报错信息。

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

Vue 的 `watch` 监听 `() => props.userId`，通过回调的第三个参数 `onCleanup` 注册清理函数。这里为什么要写成一个函数？假如 `userId` 的值是数字 1，写成 `watch(props.userId, ...)` 就相当于 `watch(1, ...)`，拿到一个数字，Vue 怎么知道接下来该盯着哪个属性呢？

React 的 `useEffect` 通过依赖数组 `[userId]` 指定什么时候重新查询。返回的函数会在下一次执行这个 Effect 之前调用，组件卸载时也会调用。

这里为什么要在 `useEffect` 里面再定义一个 `async` 函数呢？如果直接写成 `useEffect(async () => { ... }, [userId])`，回调函数返回的就是一个 Promise。而 React 要求这个回调要么返回清理函数，要么不返回任何值。

**每次执行回调时都会声明一个新的 `ignore`，后一次又把它初始化为 `false`，上一次设置的 `true` 还有用吗？**

当然有用！这里正好用到了 JavaScript 的闭包。查询 A 和查询 B 时，各自都有一个 `ignore` 变量。

![切换到 B 时，清理函数把 A 的 ignore 改为 true，B 的 ignore 为 false。B 先返回，页面显示 B，随后返回的 A 被忽略](./images/vue-react-for-backend/ignore-per-request.svg)

顺着 A 那一列往下看。切换到 B 时，清理函数把 A 的 `ignore` 改成了 `true`。B 初始化自己的 `ignore`，影响不到 A 的那个变量。因此 A 的请求不管成功还是失败，都不会再更新页面。

这种写法只是忽略了旧请求的结果。打开 Network 依然能看到请求正常结束。如果使用 `fetch`，还可以配合 `AbortController` 取消已经不需要的查询。

**假如 AI 把两处关闭“加载中”的代码提取到 `finally` 里，只检查最后显示的是不是 B，够吗？**

让测试里的 `getUser` 先别返回结果。等 A、B 两次查询都发出去了，再试一下这两种情况。

- 让 A 先失败，B 还没查完。页面应该继续显示“加载中”。要是 `finally` 里没判断 `ignore`，A 就可能提前把 B 的“加载中”关掉了。
- 让 B 先成功，A 再失败。页面应该继续显示 B 的信息。要是只在 `try` 里判断了 `ignore`，B 的信息就可能被 A 的错误提示替换掉。

假如测试里只等 1 秒就检查页面，A 要 2.4 秒才返回呢？大家可以看看[这条已经通过的测试](./ai-generated-tests.md#异步代码怎么测-多等几秒就可以了吗)，再对照 Network 里的两条请求，看看测试结束的时候哪一条还没查完。

<!-- @include: @article-footer.snippet.md -->
