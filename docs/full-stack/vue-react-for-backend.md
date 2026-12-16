---
title: 后端开发者需要了解哪些 Vue 和 React 知识？
description: 从后端开发者的角度介绍 Vue 3 和 React 的组件、状态更新、父子组件通信、表单绑定、生命周期和异步请求，结合短代码分析重复请求、数据乱序、表单未重置等问题，帮助大家看懂 AI 生成的前端代码。
category: 全栈开发实战
tag:
  - Vue 3
  - React
  - AI 编程
  - 前后端交互
head:
  - - meta
    - name: keywords
      content: 后端学前端,Vue3,React,组件通信,响应式,ref,useState,computed,watch,useEffect,组件生命周期,重复请求,AI辅助开发
---

**后端开发者有必要把 Vue 和 React 都学一遍吗？**

我个人觉得没这个必要。假如你们公司的前端项目用的是 Vue，或者你打算借助 AI 用 Vue 给自己的项目写一个管理后台，那就先学 Vue。React 也是一样的道理。

那学到什么程度比较合适呢？我建议大家拿一个自己写过的后端接口试试。能不能找到前端在哪儿调用了这个接口？请求参数是从哪儿来的？拿到数据之后，又是怎么展示到页面上的？

这几个问题搞清楚了，假如只点了一次查询按钮，后端日志里却有两条查询记录，咱们也就知道该从哪儿查起了。

这篇文章就来聊聊后端开发者需要了解的一些 Vue 和 React 知识。文中的 Vue 3 示例采用组合式 API，React 示例采用函数组件。大家在代码框上方选一次 Vue 3 或者 React，其他同类代码框也会跟着切换。

如果对箭头函数、解构赋值、Promise 等不太熟悉，建议先看一下[后端开发者必知的 JavaScript 和 TypeScript 核心知识](./javascript-typescript-for-backend.md)。

## 组件和状态

### 什么是组件？

一个页面可以拆分成多个相互独立、可以复用的部分，比如导航栏、搜索框、分页器等。每一部分都可以封装成一个**组件（Component）**。

举个最简单的例子，咱们来写一个计数器组件 `Counter`。每点击一次按钮，按钮上显示的数字就加 1。

::: code-tabs#vue-react

@tab Vue 3

```vue
<script setup>
import { ref } from "vue";

const count = ref(0);

function increment() {
  count.value++;
}
</script>

<template>
  <button @click="increment">点击了 {{ count }} 次</button>
</template>
```

@tab React

```jsx
import { useState } from "react";

export default function Counter() {
  const [count, setCount] = useState(0);

  function increment() {
    setCount(count + 1);
  }

  return <button onClick={increment}>点击了 {count} 次</button>;
}
```

:::

第一次接触前端代码的朋友，可以先找一下按钮上的 `increment`。这就是点击按钮之后要执行的函数。后面的例子只保留和问题相关的代码，省略了部分 `import` 语句和组件的其他内容。

- **Vue** 的[单文件组件](https://cn.vuejs.org/guide/essentials/component-basics.html)通常以 `.vue` 结尾。`<script setup>` 中编写组件逻辑，`<template>` 中编写模板，样式可以写在 `<style>` 中。`@click` 是 `v-on:click` 的简写，用来监听点击事件。
- **React** 的函数组件用 JavaScript 函数来定义，组件名的首字母要大写。函数返回值里这种类似 HTML 的写法叫做 JSX，花括号中可以写 JavaScript 表达式。`onClick={increment}` 表示把 `increment` 函数传给按钮，点击时再调用。

**假如在同一个页面中使用了两次 `<Counter />`，点击第一个按钮，第二个按钮上的数字会跟着变吗？**

不会。这里的 `count` 就是组件的**状态（State）**，每个计数器都有自己的一份 `count`。第一个按钮点击了 3 次，第二个按钮一次也没点，两个按钮上显示的数字分别为 3 和 0。

### Vue 中的 ref 和 reactive 有什么区别？

在 Vue 3 中，咱们可以通过 `ref` 和 `reactive` 来声明[响应式状态](https://cn.vuejs.org/guide/essentials/reactivity-fundamentals.html)。如果模板中用到了这些数据，数据发生变化时，Vue 会自动更新对应的页面内容。

```js
const count = ref(0);
const user = ref({ name: "Guide" });
const form = reactive({ keyword: "" });

count.value++;
user.value.name = "JavaGuide";
form.keyword = "Java";
```

- `ref` 既可以接收基本类型的值，也可以接收对象。在 JavaScript 代码中，通过 `.value` 读写它的值。
- `reactive` 接收对象，返回这个对象的响应式代理，可以直接读写代理对象的属性。

**为什么上面的计数器在脚本里写的是 `count.value`，模板里却直接写 `count` 呢？**

因为在模板中访问 `count` 这种顶层的 ref 时，Vue 会自动解包。

还有一个容易忽略的问题。假如 AI 帮你把下面这段代码简化了一下，把 `form` 的属性解构出来了，打印结果是什么？

```js
const form = reactive({ keyword: "Java" });
const { keyword } = form;

form.keyword = "Go";
console.log(keyword); // Java
console.log(form.keyword); // Go
```

解构的时候，`keyword` 拿到的是当时的字符串 `"Java"`。如果希望后续能读到最新的值，可以直接使用 `form.keyword`，也可以写成 `const { keyword } = toRefs(form)`，再通过 `keyword.value` 获取最新值。

### React 中的 useState 和 useRef 有什么区别？

```jsx
const [count, setCount] = useState(0);
const countRef = useRef(0);
```

`useState(0)` 返回一个数组，第一项是本次渲染拿到的状态 `count`，第二项是用来更新状态的函数 `setCount`。调用 `setCount(1)`，React 会安排一次新的渲染。

[`useRef(0)`](https://zh-hans.react.dev/reference/react/useRef) 返回一个对象，可以通过 `countRef.current` 读写它的值。组件重新渲染时，依然能拿到同一个 ref 对象。不过，**修改 `countRef.current` 本身不会触发组件重新渲染**。

假如把计数器的值存在 `countRef.current` 中，点击按钮时执行 `countRef.current++`，控制台打印的值确实变了，按钮上显示的数字却没变。

那 `useRef` 有什么用呢？比如保存定时器 ID、上一次请求的序号，这些数据在组件重新渲染时要保留，修改之后又不需要更新页面，就可以用 `useRef`。

`useState` 和 `useRef` 都是 React 提供的 Hook。像这两个 Hook 以及后面会提到的 `useEffect`，都应该在函数组件或自定义 Hook 的[顶层调用](https://zh-hans.react.dev/reference/rules/rules-of-hooks)，不要放到 `if`、循环或者点击事件的回调函数中。

### 连续执行 3 次加 1，结果一定是 3 吗？

把计数器的 `increment` 方法改成下面这样。假设初始值为 0，只点击一次按钮。

::: code-tabs#vue-react

@tab Vue 3

```js
function increment() {
  count.value++;
  count.value++;
  count.value++;
  console.log(count.value);
}
```

@tab React

```jsx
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

React 的结果就有点出乎意料了。调用了 3 次 `setCount`，怎么才加了 1 呢？

React 每次渲染拿到的 state 可以理解为一张[快照](https://zh-hans.react.dev/learn/state-as-a-snapshot)。这次点击执行的 `increment` 函数中，`count` 的值始终为 0。因此，3 次 `setCount(count + 1)` 相当于执行了 3 次 `setCount(1)`。

如果希望在上一次的结果上继续加 1，可以给 `setCount` 传入[更新函数](https://zh-hans.react.dev/learn/queueing-a-series-of-state-updates)。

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

Vue 中，普通的 `ref` 会对对象进行深层响应式转换。模板中如果用到了 `query.page`，执行 `query.value.page++` 之后，页面上的页码会随之更新。

React 中，虽然 `query.page` 的值变成了 2，但传给 `setQuery` 的还是原来的对象。React 使用 `Object.is` 比较新旧状态，发现两者相同，就会跳过这次更新。这个时候打印 `query.page` 是 2，页面上显示的却还是 1。

React 中应该把[状态中的对象当作只读数据](https://zh-hans.react.dev/learn/updating-objects-in-state)来处理。把上面 React 版 `nextPage` 中的两行代码替换成下面这一行即可。

```jsx
setQuery((prev) => ({ ...prev, page: prev.page + 1 }));
```

## 组件通信和状态管理

### 父子组件之间如何通信？

假如用户列表中的每一个用户都用一个 `UserItem` 组件来展示。父组件把用户名传给 `UserItem`，点击用户名之后，`UserItem` 再告诉父组件选中了谁。

先看一下子组件的代码。

::: code-tabs#vue-react

@tab Vue 3

```vue
<script setup>
const props = defineProps({ name: String });
const emit = defineEmits(["choose"]);
</script>

<template>
  <button @click="emit('choose', props.name)">{{ props.name }}</button>
</template>
```

@tab React

```jsx
function UserItem({ name, onChoose }) {
  return <button onClick={() => onChoose(name)}>{name}</button>;
}
```

:::

父组件使用 `UserItem` 的时候，传入用户名，再指定选中用户之后要执行的函数 `handleChoose`。

::: code-tabs#vue-react

@tab Vue 3

```vue
<UserItem name="Guide" @choose="handleChoose" />
```

@tab React

```jsx
<UserItem name="Guide" onChoose={handleChoose} />
```

:::

**父组件向子组件传递数据**，Vue 和 React 都可以通过 props 实现。Vue 中通过 [`defineProps`](https://cn.vuejs.org/guide/components/props.html) 声明需要接收的属性。React 函数组件通过参数接收 [props](https://zh-hans.react.dev/learn/passing-props-to-a-component)，这里直接解构出了 `name` 和 `onChoose`。

**子组件通知父组件**，两者的写法稍有不同。

- Vue 中，子组件通过 `defineEmits` 声明[自定义事件](https://cn.vuejs.org/guide/components/events.html)，通过 `emit("choose", props.name)` 触发事件，父组件通过 `@choose` 监听该事件。
- React 中，父组件把 `handleChoose` 当作一个普通的函数传给子组件。点击按钮时，子组件调用 `onChoose(name)` 即可。

两种写法最终都会执行父组件的 `handleChoose("Guide")`。

假如父组件里有个变量叫 `username`，想把它的值传给子组件，Vue 中可以写 `:name="username"`（`:name` 是 `v-bind:name` 的简写），React 中可以写 `name={username}`。直接写 `name="username"` 传过去的就是字符串 `"username"` 了。

**子组件可以直接修改父组件传过来的 props 吗？** 建议把 props 当作只读数据。如果需要修改，子组件可以通过事件或者回调通知父组件，由父组件更新对应的状态。尤其要注意，传过来的是对象时，子组件直接修改它的某个属性，父组件中使用的对象也可能跟着变。

### 兄弟组件如何共享数据？一定要用状态管理库吗？

不一定。比如，表格和工具栏是两个兄弟组件。在表格里勾选了两个用户，工具栏怎么知道该显示“已选 2 人”呢？

比较简单的做法是把选中的用户 ID 数组 `selectedIds` 放到它们共同的父组件中。

![表格通知父组件更新选中的用户 ID，父组件把选中名单传给表格，把人数传给工具栏](https://oss.javaguide.cn/github/javaguide/full-stack/lift-shared-state.webp)

表格勾选项发生变化时，通知父组件更新 `selectedIds`。工具栏只关心选了几个人，父组件把 `selectedIds.length` 传给它就够了。这样一来，表格里取消一个勾选，工具栏也就跟着变成了“已选 1 人”。

这种将多个组件共享的状态移到共同父组件中的做法，也叫[状态提升（Lifting State Up）](https://zh-hans.react.dev/learn/sharing-state-between-components)。

如果是当前登录用户的信息、系统主题等，很多层级的组件都需要用到，逐层传递 props 就比较麻烦了。Vue 可以用 `provide/inject`，React 可以用 Context。项目中已经使用了 [Pinia](https://cn.vuejs.org/guide/scaling-up/state-management.html)、Redux 等状态管理库的话，也可以直接复用。

### 表单中的输入框是如何跟变量绑定的？

::: code-tabs#vue-react

@tab Vue 3

```vue
<script setup>
import { ref } from "vue";

const keyword = ref("");
</script>

<template>
  <input v-model="keyword" />
  <p>搜索关键词为 {{ keyword }}</p>
</template>
```

@tab React

```jsx
function SearchBox() {
  const [keyword, setKeyword] = useState("");

  return (
    <>
      <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      <p>搜索关键词为 {keyword}</p>
    </>
  );
}
```

:::

在输入框中输入 `Java`，下面的文字就会变成“搜索关键词为 Java”。

Vue 中可以通过 [`v-model`](https://cn.vuejs.org/guide/essentials/forms.html) 实现表单输入的双向绑定。对于上面这个普通文本框，可以简单理解为通过 `value` 设置输入框的值，监听 `input` 事件更新 `keyword`。

React 中，`value` 决定输入框显示什么内容，`onChange` 中调用 `setKeyword` 更新状态。这种由 React 状态控制输入值的组件也叫[受控组件](https://zh-hans.react.dev/reference/react-dom/components/input)。

如果输入框绑定了 `value={keyword}`，却没有在 `onChange` 中更新 `keyword`，会怎么样？大家可以把 `setKeyword(e.target.value)` 换成 `console.log(e.target.value)` 试试。控制台能打印出输入的内容，输入框里的字却留不住。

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

Vue 中的[计算属性（`computed`）](https://cn.vuejs.org/guide/essentials/computed.html)会根据响应式依赖缓存计算结果。React 函数组件重新渲染的时候，会再次执行上面这行代码。假如计算开销确实比较大，可以考虑用 [`useMemo`](https://zh-hans.react.dev/reference/react/useMemo) 缓存计算结果。

这个例子有个前提，**`users` 中包含了全部用户**。如果后端返回的是分页数据，当前页只有 10 条记录，遍历这 10 条记录能统计出整个系统有多少已启用的用户吗？

## 条件渲染和列表渲染

### 如何控制一个组件的显示和隐藏？

假如 `visible` 为 `true` 时显示编辑框，为 `false` 时隐藏编辑框，代码可以这样写。

::: code-tabs#vue-react

@tab Vue 3

```vue
<Editor v-if="visible" />
```

@tab React

```jsx
<div>{visible && <Editor />}</div>
```

:::

**Vue 中的 `v-if` 和 `v-show` 有什么区别？**

- `v-if` 的条件由真变为假时，会卸载对应的组件。条件再次变为真时，重新创建组件。
- `v-show` 通过修改 CSS 的 `display` 属性来控制显隐，组件还在。假如需要频繁切换显隐，可以考虑使用 [`v-show`](https://cn.vuejs.org/guide/essentials/conditional.html#v-show)。

React 的[条件渲染](https://zh-hans.react.dev/learn/conditional-rendering)经常会用到 JavaScript 的逻辑与运算符 `&&`。这里有个容易踩的坑，假设 `users` 是个空数组，下面这行代码会显示什么？

```jsx
<div>{users.length && <UserList users={users} />}</div>
```

页面上会多出一个 **0**。因为 `users.length` 的值为 0，整个表达式的结果也是 0，React 会把这个数字渲染出来。改为 `users.length > 0 && <UserList users={users} />` 即可。

### 列表渲染时，为什么要指定 key？

在 Vue 中，一般通过 `v-for` 遍历数组。在 React 中，使用 JavaScript 数组提供的 `map` 方法即可。

::: code-tabs#vue-react

@tab Vue 3

```vue
<ul>
  <li v-for="user in users" :key="user.id">{{ user.name }}</li>
</ul>
```

@tab React

```jsx
<ul>
  {users.map((user) => (
    <li key={user.id}>{user.name}</li>
  ))}
</ul>
```

:::

`key` 可以帮助框架在列表更新前后识别出哪些是同一个列表项。一般建议使用数据本身稳定且唯一的标识，比如用户 ID。`key` 在同一组兄弟节点中唯一即可。

**直接使用数组下标作为 `key` 可以吗？**

假如列表中有 A、B、C 三个用户，每一行都有一个输入框，输入的备注保存在行组件自己的状态中。给 B 填了个备注“重点关注”，然后删掉第一行 A。

| 下标 | 删除之前 | 删除之后 |
| ---- | -------- | -------- |
| 0    | A        | B        |
| 1    | B        | C        |
| 2    | C        | —        |

如果用下标作为 `key`，原来下标为 1 的行组件可能会被复用来展示 C，刚才给 B 填的备注就跑到 C 那一行去了。

所以，对于可能发生插入、删除、排序的列表，我不建议用数组下标作为 `key`。每次渲染都用 `Math.random()` 生成一个新的 `key` 就更不合适了，列表项每次都得重新创建。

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

[Vue](https://cn.vuejs.org/api/built-in-special-attributes.html#key) 和 [React](https://zh-hans.react.dev/learn/preserving-and-resetting-state) 都会在 `key` 变化时重新创建这个组件。这里重新创建的是整个编辑框，里面其他没有保存的内容也会丢失。

**那我再切回用户 A，原来输入的备注还在吗？** 也不在了。如果希望每个用户都能保留一份草稿，可以把草稿放到父组件中，根据用户 ID 保存和读取。假如备注本来就保存在父组件中，单独给子组件换个 `key` 也清不掉它。

## 组件生命周期和副作用

### 什么是组件的生命周期？

一个组件从创建到销毁的整个过程，咱们通常称为组件的**生命周期（Lifecycle）**。平时接触比较多的有挂载、更新和卸载这几个阶段。

以 Vue 3 为例，可以通过[生命周期钩子](https://cn.vuejs.org/guide/essentials/lifecycle.html)在对应的阶段执行自己的代码。

| 生命周期函数  | 什么时候调用                          |
| ------------- | ------------------------------------- |
| `onMounted`   | 组件挂载完成后                        |
| `onUpdated`   | 组件因为响应式状态变化更新了 DOM 之后 |
| `onUnmounted` | 组件卸载之后                          |

React 函数组件中经常用到 `useEffect`，它和上面几个生命周期钩子并没有一一对应的关系。理解 `useEffect`，先得知道什么是副作用。

### 什么是副作用？为什么有些代码需要清理？

根据用户列表计算用户数量，只需要读取列表中的数据。假如在计算的过程中顺便发了个 HTTP 请求、启动了一个定时器，就对外部环境产生了影响，这种影响称为**副作用（Side Effect）**。

举个例子，打开页面之后，每隔 5 秒刷新一次数据，离开页面之后停止刷新。假设 `refresh` 是从其他模块导入的函数。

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

假如漏掉了 `clearInterval(timer)`，组件卸载之后，后端还会收到请求吗？

![组件卸载后，没清理的定时器仍会每隔 5 秒发起请求，调用 clearInterval 后就不再定时刷新](https://oss.javaguide.cn/github/javaguide/full-stack/interval-cleanup.webp)

组件卸载了，之前创建的定时器却还在运行。来回进入这个页面几次，后端每隔 5 秒就可能收到好几次请求。

这里说的离开页面，指的是组件被卸载。比如使用了 Vue 的 [`<KeepAlive>`](https://cn.vuejs.org/guide/built-ins/keep-alive.html) 缓存组件，切换页面时组件可能只是被停用，这时就要考虑在 `onDeactivated` 中停止定时器，在 `onActivated` 中恢复。

### Vue 的 watch 和 React 的 useEffect 什么时候执行？

假设有一个用户详情组件。第一次打开时要获取用户信息，用户 ID 发生变化时也需要重新查询。

下面的 `loadUser` 负责查询并展示用户信息。为了方便大家理解，先只看什么时候调用它。Vue 中的 `props.userId` 和 React 中的 `userId` 都由父组件传入，`loadUser` 的函数引用保持不变。

::: code-tabs#vue-react

@tab Vue 3

```js
watch(
  () => props.userId,
  (id) => loadUser(id),
  { immediate: true },
);
```

@tab React

```jsx
useEffect(() => {
  loadUser(userId);
}, [userId, loadUser]);
```

:::

Vue 中的 [`watch`](https://cn.vuejs.org/guide/essentials/watchers.html) 用来监听响应式数据的变化。默认情况下，监听的值发生变化时才执行回调。加上 `immediate: true`，创建侦听器时就会先执行一次。

**这里能直接写 `watch(props.userId, ...)` 吗？** 假如 `userId` 是一个数字，直接写 `props.userId`，传给 `watch` 的就只是一个数字。传入 `() => props.userId`，Vue 就可以在执行这个函数时跟踪它读取的响应式属性。

再举个例子。`const query = ref({ page: 1 })`，通过 `watch(query, load)` 监听它。执行 `query.value.page++`，模板里的页码更新了，`load` 却没有执行。这是因为这里默认监听的是 `query.value` 整体的变化。如果只关心页码的变化，可以写成 `watch(() => query.value.page, (page) => loadPage(page))`。

React 中，[`useEffect`](https://zh-hans.react.dev/reference/react/useEffect) 的第二个参数叫做依赖数组。常见的写法有 3 种。

| 写法                      | 什么时候执行 Effect                        |
| ------------------------- | ------------------------------------------ |
| `useEffect(fn)`           | 组件每次渲染并提交后                       |
| `useEffect(fn, [])`       | 组件首次挂载后                             |
| `useEffect(fn, [userId])` | 首次挂载后，以及 `userId` 变化的更新提交后 |

如果上一次 Effect 返回了清理函数，React 会在下一次执行这个 Effect 之前先调用上一次的清理函数。组件卸载时也会调用清理函数。

**明明 `userId` 没变，为什么接口还会一直调用？**

留意一下 `loadUser` 是在哪里定义的。假如在组件函数中每次渲染都重新定义一个 `loadUser`，React 使用 `Object.is` 比较依赖时，就会发现它和上一次的函数引用不同。请求回来更新状态，组件重新渲染，`loadUser` 变了，Effect 又执行了一次。

如果这个函数只在 Effect 里使用，可以把函数定义移到 Effect 里面。如果使用的是从其他模块导入的查询方法，可以直接在 Effect 中调用。不要为了少查一次，就把实际依赖的 `userId` 从数组里删掉。

### React 开发环境下为什么会请求两次接口？

假如在应用根节点开启了 [`StrictMode`（严格模式）](https://zh-hans.react.dev/reference/react/StrictMode)，开发环境下，React 会在组件首次挂载时额外执行一轮 Effect 的设置和清理。

拿定时器举例，实际执行的顺序为“创建定时器 → 清除定时器 → 创建定时器”。清理逻辑写对了，最终只会有一个定时器在运行。漏掉清理逻辑，就会有两个定时器同时运行。

这个额外的检查只在开发环境下执行。如果每次点击按钮都会发出两次请求，甚至两次请求带的参数都不一样，就得再看一下事件处理函数和 Effect 分别做了什么。

## 接口调用常见问题

### 拿到一个陌生的前端项目，怎么找到调用后端接口的代码？

写 Spring Boot 项目，知道了请求路径，咱们可以通过 `@RequestMapping`、`@GetMapping` 等注解找到对应的 Controller 方法。看前端项目，我也建议先从请求路径入手。

比如，浏览器地址栏中显示的是 `/users/1`，打开开发者工具的 Network 面板，选中 Fetch/XHR，看到获取用户信息的请求是 `GET /api/users/1`。前者是页面地址，后者才是要找的接口地址。关于两者的区别，还可以看看[前后端分离项目的部署与排障](./frontend-backend-deployment.md)。

用户 ID 是动态的，接口地址中的 `/api` 又有可能统一配置在请求方法的 `baseURL` 中。直接拿 `/api/users/1` 去搜，可能一处都搜不到。换成 `/users/` 试试，找到 `getUser(id)` 之类的请求方法，再看看哪些组件调用了它。

### 只点了一次筛选，为什么后端收到了两次请求？

假设订单列表当前在第 3 页。勾选“只看待审批”之后，需要从第 1 页开始查询。打开浏览器开发者工具的 Network 面板，却看到了两条请求。下面只保留和这个问题相关的参数。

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

**那这两条请求分别是谁发的呢？**

在 Network 面板中点开带有 `page=3` 的那条请求，切换到 [Initiator（发起程序）](https://developer.chrome.com/docs/devtools/network/reference?hl=zh-cn)，就能看到这次请求的调用栈。

![第 3 页请求的调用栈中，changeFilter 在 orders.js 第 11 行调用了 load](https://oss.javaguide.cn/github/javaguide/full-stack/network-vue-initiator.webp)

先在调用栈里找到发请求的 `load`，再往下看一行就是 `changeFilter`。点一下右边的 `orders.js:11`，就能跳到调用 `load(next)` 的那一行。

再点开带有 `page=1` 的那条请求，同样能找到 `load`，这次调用它的却是 `watch` 的回调。

咱们对照着代码看一下。假设页面初始数据已经加载完毕，`load` 每调用一次就发一次请求，下面只看执行一次 `changeFilter("pending")` 会发生什么。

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

- **Vue** 中，执行 `load(next)` 的时候，`next.page` 还是 3。紧接着给 `query.value` 赋了一个新对象，触发 `watch` 的回调，又查了一次第 1 页。
- **React** 中，虽然先调用了 `setQuery`，但这次事件处理函数读到的 `query.page` 依然是 3。等新状态对应的更新提交之后，`useEffect` 又查了一次第 1 页。

![勾选一次，事件处理函数仍查第 3 页，更新条件后 watch 或 useEffect 又查第 1 页](./images/vue-react-for-backend/duplicate-load.svg)

假如 AI 建议给 `changeFilter` 加个 300 毫秒的防抖，有用吗？

用户就点了一次，`changeFilter` 也只执行了一次。加上防抖，300 毫秒之后，该发的两次请求照样会发出去。

**这种情况下，删掉 `changeFilter` 中调用 `load` 的那一行就可以了。** 事件处理函数只负责更新查询条件，统一由 `watch` 或 `useEffect` 发起查询。Vue 中的 `immediate: true` 也不用删，首次进入页面还需要它加载数据。

改完之后再试一下，勾选时应该只发一次 `status=pending&page=1` 的请求。让 AI 补测试时，我建议在发送 HTTP 请求的地方记录调用次数和参数。假如直接把整个 `load` 方法替换成返回固定数据的 Mock，只检查表格里展示了几条记录，原来多查了一次的代码也有可能通过。

### 先发出去的请求后返回，如何避免旧数据覆盖新数据？

先查看用户 A 的信息，紧接着切换到用户 B。B 的信息先返回，A 的信息后返回。如果每次请求结束都直接更新页面，最后看到的反倒是 A 的信息。

解决办法有多种，之前在[前后端交互常见面试题](../interview-preparation/frontend-backend-interaction-interview-questions.md#加了防抖-为什么还会出现请求乱序的问题)中介绍过给请求加序号的方式。这里再介绍一种，利用侦听器或 Effect 的清理函数，让上一次请求的结果失效。

假设 `getUser` 是从其他模块导入的异步函数，返回用户信息，请求失败时会抛出异常。这里用一个对象表示加载中、查询成功和查询失败这 3 种状态。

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

Vue 通过 `watch` 回调的第三个参数 `onCleanup` 注册清理函数，React 则直接在 Effect 中返回清理函数。

这里为什么要在 `useEffect` 里面再定义一个 `async` 函数呢？如果直接写成 `useEffect(async () => { ... }, [userId])`，回调函数返回的就是一个 Promise。而 React 要求这个回调要么返回清理函数，要么不返回任何值。

**每次执行回调时都会声明一个新的 `ignore`，后一次又把它初始化为 `false`，上一次设置的 `true` 还有用吗？**

当然有用！这里正好用到了 JavaScript 的闭包。查询 A 和查询 B 时，各自都有一个 `ignore` 变量。

![切换到 B 时，清理函数把 A 的 ignore 改为 true，B 的 ignore 为 false。B 先返回，页面显示 B，随后返回的 A 被忽略](./images/vue-react-for-backend/ignore-per-request.svg)

顺着 A 那一列往下看。切换到 B 时，清理函数把 A 的 `ignore` 改成了 `true`。B 初始化自己的 `ignore`，影响不到 A 的那个变量。因此 A 的请求不管成功还是失败，都不会再更新页面。

这种写法只是忽略了旧请求的结果。打开 Network 依然能看到请求正常结束。如果使用 `fetch`，还可以配合 `AbortController` 取消已经不需要的查询。

### 输入框里的内容改了，还没点查询，翻页应该用哪个关键词？

这取决于具体的需求。假设只有点击“查询”按钮才应用新的筛选条件，翻页沿用上一次查询的条件。

比如，输入 `Java`，点一下“查询”。看到第 1 页的结果之后，把输入框里的内容改成 `Go`，先别点“查询”，直接点第 2 页。

![只改了输入框、还没点击查询，翻页请求沿用上次提交的 Java，查询第 2 页](https://oss.javaguide.cn/github/javaguide/full-stack/draft-vs-applied-query.webp)

这时候咱们要看的是 `Java` 的第 2 页。等到真正点了“查询”，才去查 `Go` 的第 1 页。**输入框里的关键词和当前列表使用的关键词，完全有可能是两个不同的值。**

可以用 `draft` 保存正在输入的内容，用 `query` 保存已经提交的查询条件。假设 `query` 的变化会触发查询，输入框只绑定 `draft`。

::: code-tabs#vue-react

@tab Vue 3

```js
const draft = ref("");
const query = ref({ keyword: "", page: 1 });

function search() {
  query.value = { keyword: draft.value.trim(), page: 1 };
}

function changePage(page) {
  query.value = { ...query.value, page };
}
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
```

:::

点“查询”时才读取 `draft`，翻页时只修改 `query` 中的页码。

让 AI 写这类功能时，我建议大家多测一步。**输入框里已经改成了 `Go`，没点“查询”就翻页，发出去的请求里应该是 `keyword=Java&page=2`。** 只测试“输入时不发请求，点击查询后能搜到数据”，即使翻页时用错了关键词，测试也能通过。

接着点“查询”，确认查到的是 `Go` 的第 1 页。再把输入框清空，重新点一次“查询”。假如 AI 给关键词加了个默认值，React 中写成了 `draft.trim() || query.keyword`，Vue 中写成了 `draft.value.trim() || query.value.keyword`，请求里带的关键词又变成了什么呢？

还是 `Go`。空字符串在这里表示取消关键词筛选，用 `||` 取默认值，反倒把上一次的关键词又带上了。

<!-- @include: @article-footer.snippet.md -->
