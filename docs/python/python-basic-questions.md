---
title: Python 基础常见面试题总结
description: 通过 12 道 Python 基础面试题，讲解类型注解、可变对象、深浅拷贝、字典、装饰器、生成器、类与实例、异常处理和上下文管理器，结合后端开发中的实际问题分析面试追问。
category: Python
tag:
  - Python 基础
  - Python 面试
head:
  - - meta
    - name: keywords
      content: Python基础面试题,Python后端面试,类型注解,深拷贝,浅拷贝,字典,装饰器,迭代器,生成器,上下文管理器
---

你好，我是小 G。整理近一年的 Python 后端面经时，我看到一个挺有意思的问题。**项目里有些代码是 AI 写的，你怎么知道它写对了？**

假如你回答“我写了单元测试，都通过了”，面试官还可以接着问，你拿什么数据测的？检查了哪些结果？

就拿字典的浅拷贝来说吧。假设你让 AI 给智能客服写个函数，要求每次请求只带上当前用户的问题。请求模板是 `template = {"messages": []}`。AI 先用 `template.copy()` 复制一份字典，再往新字典的 `messages` 列表里追加一条消息。

用户 A 发来一句“查物流”，你检查了一下返回的字典 `a`，`a["messages"]` 里只有“查物流”，测试通过。接着，用户 B 发来一句“申请退货”，函数又返回了一个新字典 `b`。

先别急着看 `b`。**这时候再打印一下 `a["messages"]`，里面有几条消息？**

这篇文章汇总了 **12 道 Python 基础面试题**。涉及代码的题目，建议大家先自己想一下输出结果，再往下看解析。

文中的代码用 CPython 3.14.6 验证过。

## 对象与数据类型

### Python 是动态类型语言，为什么还要写类型注解？

在 Java 中，定义一个方法接收 `int` 类型的参数，直接传个字符串 `"123"` 进去，编译都通不过。换成 Python，明明给参数写了 `order_id: int`，怎么传个字符串进去，程序还跑得好好的？

**Python 是动态类型语言，对象有类型，同一个变量名可以先后指向不同类型的对象。** 比如，先执行 `order_id = 123`，再执行 `order_id = "123"`，两条语句都能正常执行。后面这个 `order_id` 指向的是一个字符串。

Python 通常也被称为强类型语言。动态类型和强类型并不矛盾。比如，Python 允许你把 `"123"` 传给这个函数，等到函数里执行 `order_id + 1` 时，发现字符串和整数不能直接相加，就会抛出 `TypeError`。

**那给参数写上 `int` 有什么用呢？**

Python 运行时默认不会根据[类型注解](https://docs.python.org/zh-cn/3.14/library/typing.html)检查普通函数的参数和返回值。不过，有了类型注解，调用方就知道该传什么，IDE 可以提供补全和错误提示，静态类型检查工具也能在运行之前发现一部分问题。

举个例子，查询订单的函数返回值标注为 `Order | None`，表示有可能查不到订单。调用方直接用 `order.tracking_no` 取快递单号，拿一笔存在的订单测试，代码能跑通。开启空值检查后，类型检查工具就能提醒你，`order` 还可能是 `None`，得先处理查不到订单的情况。

**能传 `None`，调用时就能省略这个参数吗？** 还得看有没有默认值。

| 函数参数                     | 传 `None` | 省略参数 |
| ---------------------------- | --------- | -------- |
| `remark: str \| None`        | 可以      | 不可以   |
| `remark: str \| None = None` | 可以      | 可以     |

**为什么到了 FastAPI 里，传错参数又会报错呢？**

以 [FastAPI 的请求体校验](https://fastapi.tiangolo.com/zh/tutorial/body/)为例。用 Pydantic 模型声明请求体后，FastAPI 会在调用接口处理函数之前，借助 Pydantic 解析和校验请求数据。比如，整数字段收到 `"abc"` 会校验失败，收到 `"123"` 默认却能通过，处理函数拿到的是转换后的整数 `123`。如果业务要求只接受整数，可以给字段开启[严格模式](https://docs.pydantic.dev/latest/concepts/strict_mode/)。

![字符串“123”传入普通函数仍是字符串，加 1 报 TypeError。经过 Pydantic 默认校验后变成整数，加 1 得到 124](https://oss.javaguide.cn/github/javaguide/python/order-id-validation.webp)

### ⭐️ 可变对象和不可变对象有什么区别？

区分两者，就看**对象创建之后，能不能在原对象上修改它的值**。

- **可变对象**常见的有列表（`list`）、字典（`dict`）和集合（`set`）。
- **不可变对象**常见的有整数（`int`）、浮点数（`float`）、字符串（`str`）和元组（`tuple`）。

假设 `a = [1, 2]`，执行 `b = a`，再执行 `b += [3]`，这时候 `a` 里有几个元素？如果把列表换成字符串，拼接后 `a` 的内容也会变吗？

![执行 b = a 后对 b 使用 +=，列表 a 和 b 都能读到新增的 3，字符串 a 仍是 Java，b 变成 JavaGuide](./images/python-basic-questions/plus-assign.svg)

同样是 `+=`，列表直接在原列表上追加元素。字符串的内容不能原地修改，拼接后 `b` 指向了另一个字符串。

**怎么判断两个变量指向的是不是同一个对象？**

用 `is`。比如，分别执行 `a = [1, 2]` 和 `b = [1, 2]`，`a == b` 为 `True`，两个列表的内容相同。要是问 `a is b` 呢？结果是 `False`，这里创建了两个列表。判断一个对象是不是 `None`，通常写成 `obj is None`。

**Python 函数的参数是怎么传递的？**

Python 官方 FAQ 把这种方式称为[通过赋值传递参数](https://docs.python.org/zh-cn/3.14/faq/programming.html#how-do-i-write-a-function-with-output-parameters-call-by-reference)。调用函数时，形参和调用方传进来的实参指向同一个对象。

比如，把购物车列表传给一个函数，形参叫 `items`。在函数里执行 `items.clear()`，调用方的购物车也空了。改成 `items = []`，只是让函数里的 `items` 指向一个新的空列表，原来的购物车里该有几件商品还是几件。

学过 Java 的朋友可以对照[为什么 Java 只有值传递？](../java/basis/why-there-only-value-passing-in-java.md)里传递数组的例子来理解。

**为什么不建议用空列表作为函数的默认参数？**

假设有个函数 `add_item(item, items=[])`，每次把商品追加到 `items` 里再返回。第一次调用 `add_item("汉堡")`，第二次调用 `add_item("薯条")`。怎么第二次点的只有薯条，返回的列表里还有汉堡？

![两次调用 add_item 都省略了 items，第二次点薯条时，第一次点的汉堡还在同一个列表里](https://oss.javaguide.cn/github/javaguide/python/mutable-cart-default.webp)

因为[默认参数的值](https://docs.python.org/zh-cn/3.14/tutorial/controlflow.html#default-argument-values)在执行函数定义时就已经求出来了。两次调用都没传 `items`，用的自然是同一个列表。

如果希望每次省略参数时都得到一个新列表，可以把默认值设为 `None`，在函数里判断 `if items is None`，再创建空列表。这里别随手写成 `if not items`，否则调用方特意传进来的空列表也会被换掉。

### ⭐️ 赋值、浅拷贝和深拷贝有什么区别？

以一个包含列表的字典为例。

- **赋值**（`b = a`）让两个变量指向同一个字典。
- **浅拷贝**（`b = a.copy()`）创建一个新字典，里面的列表还是原来的列表。
- **深拷贝**（`b = copy.deepcopy(a)`）递归地拷贝对象。这里的字典和里面的列表都会有各自的副本。

回到文章开头那个智能客服的例子。下面两行 `print` 分别会输出什么？

```python
template = {"messages": []}

def build_request(question):
    body = template.copy()
    body["messages"].append(question)
    return body

a = build_request("查物流")
b = build_request("申请退货")
print(a is b, a["messages"] is b["messages"])
print(a["messages"])
```

第一行输出 `False True`。两次调用返回了不同的字典，字典里的 `messages` 却指向同一个列表。

所以，第二行输出的是 `['查物流', '申请退货']`。再看一下模板，里面也多了这两条消息。

![两次浅拷贝生成了两个新字典，三个字典的 messages 都指向同一个列表](./images/python-basic-questions/shallow-copy.svg)

**给 `build_request()` 加把锁能解决这个问题吗？**

解决不了。上面的代码本来就是先处理完 A 的请求，再处理 B 的请求。只要 B 往这个列表里追加消息，A 就能看到。

这个例子中，每个请求只需要一条新消息。把追加消息的那行改成 `body["messages"] = [question]` 就行了。新列表只赋给了当前字典的 `messages`，模板里的列表不会变。

**如果模板里原本就有一条系统消息呢？**

要保留它，可以用 `body["messages"] = [*template["messages"], question]` 创建新列表。和列表切片 `messages[:]` 一样，这种写法也只拷贝一层。假如每条消息又是一个字典，后面还要修改系统消息的内容，就得把要修改的字典也拷贝一份。

用 [`copy.deepcopy()`](https://docs.python.org/zh-cn/3.14/library/copy.html) 也能解决这里的共享问题。不过，如果请求模板里还有很多只读的配置，每次请求都把这些配置递归拷贝一遍就没必要了。

回到开头那个空模板，**怎么写测试才能发现这个问题？** 我会等两次调用都结束，再检查 A 的列表里只有“查物流”，B 的列表里只有“申请退货”，模板里的列表仍然为空。只在第一次调用结束时检查 A，当然看不到后来追加的消息。

## 常用数据结构

### list、tuple、dict 和 set 怎么选？

| 类型            | 特点                             | 使用场景                         |
| --------------- | -------------------------------- | -------------------------------- |
| 列表（`list`）  | 有序、可变，允许重复元素         | 按时间顺序保存聊天消息           |
| 元组（`tuple`） | 有序、不可变，允许重复元素       | 用商家 ID 和订单号组成一个联合键 |
| 字典（`dict`）  | 按键查找值，键唯一，保留插入顺序 | 根据订单号获取订单详情           |
| 集合（`set`）   | 元素唯一，不保证迭代顺序         | 记录已经处理过的订单号           |

**元组不可变，为什么里面的列表还能修改？**

比如，`t = ("A", [1, 2])`。执行 `t[1] = []` 会报错，执行 `t[1].append(3)` 却可以。元组的第二个位置一直指向原来的列表，发生变化的是列表的内容。

**判断一个订单号是否已经处理过，用列表还是集合？**

如果要在一批订单号里反复查找，我会用集合。列表需要从头往后找，最坏要比较 n 次。集合通过哈希表查找，平均时间复杂度为 O(1)。不过，如果手里已经有一个列表，只查一次就结束了，还要算上把列表转成集合的时间和空间开销。

假如要求去重后保留订单号第一次出现的顺序，直接用 `list(set(ids))` 就不合适了。对于可哈希的订单号，可以用 `list(dict.fromkeys(ids))`，利用字典的键唯一且保留插入顺序这两个特点。

### Python 的字典底层是怎么实现的？为什么查找速度快？

[CPython 的字典](https://docs.python.org/zh-cn/3.14/faq/design.html#how-are-dictionaries-implemented-in-cpython)底层用的是可以动态扩容的[哈希表](../cs-basics/data-structure/hash-table.md)。

假设我们要从字典里查找订单号为 `"A001"` 的订单。Python 先计算 `"A001"` 的哈希值，根据哈希值确定从哪个位置开始找。如果对应的位置已经被其他键占了，就按一定的规则继续探测其他位置，直到找到匹配的键，或者遇到从未使用过的空位，确定这个键不存在。

![找 A001 时先遇到其他键，继续探测，遇到 A001 就返回订单，遇到从未用过的空位就停止查找](./images/python-basic-questions/dict-probe.svg)

哈希值分布比较均匀时，通常只需要检查很少几个位置，平均查找时间复杂度为 O(1)。如果大量键发生哈希冲突，最坏会退化到 O(n)。

**哪些对象可以作为字典的 key？**

键必须[可哈希](https://docs.python.org/zh-cn/3.14/glossary.html#term-hashable)。对象的哈希值在它的生命周期内要保持不变，两个对象如果相等，哈希值也必须相等。反过来，哈希值相同的两个对象不一定相等。

字符串、整数都可以作为键，列表和字典不行。元组得看里面的元素，`("A", 123)` 可以，上一题的 `("A", [1, 2])` 就不行。

这和 Java 中[重写 `equals()` 为什么还要重写 `hashCode()`](../java/basis/java-basic-questions-02.md#为什么重写-equals-时必须重写-hashcode-方法)的道理一样。Python 中，普通自定义类如果重写了 `__eq__()`，却没定义 `__hash__()`，它的实例默认就不能作为字典的键了。

**把 `1`、`True` 和 `1.0` 依次作为键写入一个空字典，最后有几个键？**

只有一个。这三个值相等，哈希值也相同，后写入的值会覆盖前面的值。

再说一个开发中容易遇到的问题。假设接口允许把重试次数设置为 0，没配置时默认重试 3 次。写成 `config.get("retries") or 3` 有什么问题？

传入的 `0` 也会被换成 `3`。这里用 `config.get("retries", 3)` 就可以了，只有键不存在时才使用默认值。如果还需要区分没传这个字段和显式传了 `None`，可以先用 `"retries" in config` 判断键是否存在。

## 函数、装饰器与生成器

### `*args` 和 `**kwargs` 有什么用？

想给一批函数统一加上日志，又不知道每个函数接收几个参数、参数名是什么，怎么办？这时候就可以用到 `*args` 和 `**kwargs`。

**定义函数时用来收集参数，调用函数时用来解包。** 起作用的是 `*` 和 `**`，`args` 和 `kwargs` 是约定俗成的名字。

比如，定义一个函数 `def query(*args, **kwargs)`，调用时写成 `query(1001, 1002, timeout=3)`。

这时 `args` 是由两个订单号组成的元组，`kwargs` 是只包含 `timeout` 的字典。在 `query` 里面调用 `fetch(*args, **kwargs)`，就相当于调用了 `fetch(1001, 1002, timeout=3)`。

![query 把订单号 1001 和 1002 收进元组，把 timeout 收进字典，再解包传给 fetch](./images/python-basic-questions/args-forward.svg)

**既然这么方便，定义函数时把所有关键字参数都收进一个字典里行不行？**

假如用 `kwargs.get("timeout", 10)` 获取超时时间，调用方把 `timeout` 拼成了 `timeuot`，函数照样能接收这个参数，最后用的却是默认的 10 秒。

参数固定的话，我更建议直接写清楚。比如 `def get_order(order_id, *, timeout=10)`，这里单独的 `*` 表示后面的参数只能通过关键字传递。调用时写成 `get_order(1001, timeout=3)`，参数名拼错了就会报错。

### ⭐️ Python 装饰器是什么？它是怎么实现的？

假设有十几个接口都要统计执行耗时，你会怎么做？写过 Spring 的朋友应该很容易想到用 AOP，在方法执行前后加上计时代码。Python 中可以用**装饰器**（Decorator）来实现。

Python 中的函数也是对象，可以作为参数传给另一个函数，也可以作为返回值返回。一个常见的函数装饰器接收原函数，返回一个包装函数，在包装函数里给原函数增加额外的功能。

下面这个装饰器可以统计普通同步函数的执行耗时。

```python
from functools import wraps
from time import perf_counter

def timed(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = perf_counter()
        try:
            return func(*args, **kwargs)
        finally:
            print(f"{func.__name__} 耗时 {perf_counter() - start:.6f} 秒")
    return wrapper
```

想看看效果，可以接着执行 `total = timed(sum)`，再调用 `total([1, 2, 3])`。除了打印耗时，还能拿到原来的求和结果 `6`。

用在查询订单的函数上，只需要在 `get_order` 的函数定义上方加上 `@timed`，效果相当于定义完函数后执行了 `get_order = timed(get_order)`。这里有两次函数调用容易混淆。

1. **定义函数时**，Python 调用 `timed`，传入原来的 `get_order`，把返回的 `wrapper` 绑定到名字 `get_order` 上。这时候还没开始查订单。
2. **调用 `get_order(1001, timeout=3)` 时**，实际执行的是 `wrapper`。它记下开始时间，把参数传给原函数，最后打印耗时。

**`timed` 都已经执行完了，为什么 `wrapper` 还能调用里面的 `func`？**

这里用到了**闭包**（Closure）。内部函数 `wrapper` 用到了外层函数的变量 `func`。即使外层函数已经返回，`wrapper` 仍然可以访问这个变量。给查询订单和查询物流两个函数分别加上 `@timed`，两次调用 `timed` 返回的包装函数各自保留了对应的 `func`。

再回头看这个装饰器，有两处代码值得注意。

- `return func(*args, **kwargs)` 里的 `return` 不能漏。漏掉以后，订单照样能查到，日志也会打印耗时，调用方拿到的却是 `None`。
- [`@wraps(func)`](https://docs.python.org/zh-cn/3.14/library/functools.html#functools.wraps) 会把原函数的名称、文档字符串等信息复制到包装函数上，还会通过 `__wrapped__` 属性保留对原函数的引用。去掉这个装饰器再打印 `get_order.__name__`，看到的就是 `wrapper`。

**一个函数上有多个装饰器，按什么顺序执行？**

假设上面一行是 `@timed`，下面一行是 `@cache`（来自 `functools` 模块），相当于 `get_order = timed(cache(get_order))`。调用时先计时，再查缓存，命中缓存也会打印耗时。把两行交换一下，缓存命中后就直接返回了，连计时的代码都不会执行。

![同样命中缓存，@timed 写在 @cache 上方会打印耗时，交换顺序后跳过计时](https://oss.javaguide.cn/github/javaguide/python/decorator-cache-hit.webp)

还有个问题，**如果把这个装饰器用到 `async def` 定义的协程函数上，测出来的时间准确吗？**

测不到实际查询耗时。调用协程函数会先返回一个协程对象，`wrapper` 打印耗时的时候，查询还没开始。要统计这次查询的耗时，包装函数也要改成 `async def`，并在计时范围内执行 `return await func(*args, **kwargs)`。

### ⭐️ 可迭代对象、迭代器和生成器有什么区别？

同一个列表用 `for` 循环遍历两次，两次都能拿到里面的元素。把列表换成生成器，第一次能拿到数据，第二次怎么就没了？

先来看看 `for` 循环是怎么工作的。

1. 调用 `iter()` 从**可迭代对象**（Iterable）获取一个**迭代器**（Iterator）。
2. 反复调用 `next()` 从迭代器取出下一个元素。迭代器会记住当前遍历到了哪里。
3. 没有更多元素时，迭代器抛出 `StopIteration` 异常，`for` 循环捕获这个异常后结束遍历。

列表是可迭代对象，每次对它调用 `iter()` 都能拿到一个新的列表迭代器。迭代器本身也可以迭代，不过对它调用 `iter()`，返回的是它自己。

**生成器（Generator）是一种特殊的迭代器。** 自己写一个迭代器，通常要实现 `__iter__()` 和 `__next__()`，还得自己记录遍历到了哪里。用[生成器函数](https://docs.python.org/zh-cn/3.14/tutorial/classes.html#generators)就省事多了，只需要在普通的 `def` 函数里用 `yield` 逐个给出元素。

```python
def order_ids():
    yield 1001
    yield 1002

ids = order_ids()
print(next(ids))  # 1001
print(list(ids))  # [1002]
print(list(ids))  # []
```

**`yield` 和 `return` 有什么区别？**

普通函数执行到 `return` 就把结果返回给调用方，函数随之结束。生成器函数执行到 `yield` 时会交出一个值，保留局部变量和执行位置，下次取值时还能接着往下执行。在生成器函数里写 `return` 则表示迭代结束。

调用 `order_ids()` 时，拿到的是生成器对象，函数体还没执行。第一次调用 `next(ids)`，生成器执行到 `yield 1001` 就暂停了。接下来的 `list(ids)` 先取到 `1002`，再取一次，发现函数已经执行完了。此时再调用 `list(ids)`，就只能得到一个空列表。

![第一次取走订单号 1001，第一次转成列表只剩 1002，再次转换得到空列表](./images/python-basic-questions/generator-consumption.svg)

这也解释了为什么有时候**只是加了一行日志，后面的业务代码就读不到数据了**。为了看看查到了哪些订单，你在遍历之前打印了 `list(ids)`。打印出来的数据没问题，可这一步已经把生成器里的数据取完了。想记录每笔订单，可以在原来的循环里顺手记一条日志。

**列表推导式和生成器表达式有什么区别？用生成器一定省内存吗？**

比如要从日志文件中过滤出包含 `ERROR` 的行。`[line for line in f if "ERROR" in line]` 会把符合条件的行全部放进一个列表。把方括号换成圆括号，就得到了生成器表达式，遍历时才会逐行查找。

如果只想找第一条错误日志，找到就可以停下来，后面的内容都不用读。要是先用 `f.readlines()` 把整个文件读进内存，再套一层生成器，读文件时占用的那部分内存可就省不下来了。

## 面向对象

### 类属性和实例属性有什么区别？

**类属性**定义在类上，可以由多个实例共享。**实例属性**属于具体的实例，通常在 `__init__()` 里通过 `self` 赋值。调用实例方法时，`self` 指向调用这个方法的实例。

还记得前面两个用户共用消息列表的问题吗？现在咱们给每个用户都创建一个 `ChatSession` 对象，两个会话还有可能共用一个列表吗？

有可能。假设把 `messages = []` 直接写在类里，创建两个会话 `a` 和 `b`，它们都没有自己的 `messages` 属性。这时访问 `a.messages` 和 `b.messages`，找到的都是类上的那个列表。

- 执行 `a.messages.append("查物流")`，修改的是共享列表，`b.messages` 也能看到这条消息。
- 执行 `a.messages = []`，给 `a` 新增了一个同名的实例属性。以后访问 `a.messages` 就能找到自己的列表了，`b.messages` 还是原来的列表。

![a 追加的消息保存在类的共享列表里，给 a.messages 重新赋值后，a 读到空列表，b 仍能读到“查物流”](./images/python-basic-questions/class-messages.svg)

要让每个会话都有自己的消息列表，在 `__init__()` 里写 `self.messages = []` 就行了。如果用 [`@dataclass`](https://docs.python.org/zh-cn/3.14/library/dataclasses.html) 自动生成 `__init__()` 等方法，可以把字段定义成 `messages: list[str] = field(default_factory=list)`。创建实例时没传这个字段，就会调用 `list()` 创建新列表。

**创建实例时，`__new__()` 和 `__init__()` 哪个先执行？**

先调用 `__new__()` 创建并返回实例，再调用 `__init__()` 初始化这个实例。一般情况下，咱们只需要定义 `__init__()`。如果 [`__new__()`](https://docs.python.org/zh-cn/3.14/reference/datamodel.html#object.__new__) 返回的对象并非当前类或其子类的实例，就不会接着调用当前类的 `__init__()`。

### 实例方法、类方法和静态方法有什么区别？

主要区别在于调用方法时，Python 会不会自动传入第一个参数，以及传进来的是谁。

| 方法     | 装饰器          | 自动传入        |
| -------- | --------------- | --------------- |
| 实例方法 | 无需装饰器      | 当前实例 `self` |
| 类方法   | `@classmethod`  | 当前类 `cls`    |
| 静态方法 | `@staticmethod` | 无              |

`self` 和 `cls` 都是约定俗成的参数名。拿订单类 `Order` 来说，取消一笔订单需要知道具体是哪一笔，根据字典创建订单需要知道创建哪种订单，检查订单号的格式只需要拿到订单号。

![取消订单时 self 是当前订单，调用 Order.from_dict 时 cls 是 Order，静态方法只收到显式传入的订单号](./images/python-basic-questions/method-binding.svg)

**`from_dict()` 里直接写 `return Order(...)` 也能创建订单，为什么还要用 `cls`？**

假设 `Order` 有个子类 `RefundOrder`，沿用了父类的初始化方法。调用 `RefundOrder.from_dict(data)` 时，传给类方法的 `cls` 就是 `RefundOrder`。这时 `return cls(...)` 创建的是退款订单，写死成 `return Order(...)` 得到的还是父类的实例。

静态方法和普通函数的调用方式很接近。如果一个函数既不需要访问实例，也不需要访问类，放到哪个类下面都觉得不合适，直接在模块里定义一个函数就行了。

## 异常处理与资源管理

### Python 是怎么处理异常的？

Python 通过 `try` 和 `except` 捕获、处理异常，还可以搭配 `else` 和 `finally` 使用。

| 语句      | 什么时候执行                                                                        |
| --------- | ----------------------------------------------------------------------------------- |
| `try`     | 先执行这里的代码，发生异常后跳过块内剩余的语句                                      |
| `except`  | 发生异常时，按顺序查找并执行第一个匹配的分支，没匹配到就继续向外抛                  |
| `else`    | `try` 正常执行完，没有抛出异常，也没有通过 `return`、`break` 或 `continue` 提前离开 |
| `finally` | 离开整个 `try` 语句前执行，常用于清理资源                                           |

**有了 `try`，为什么还需要 `else`？**

假设先把用户传来的订单号转换成整数，再查询订单。如果两步都放到 `try` 里面，统一捕获 `ValueError` 并提示“订单号格式错误”，万一查询订单时解析数据库里的日期也抛出了 `ValueError`，这个提示就把人带偏了。

把 `try` 的范围缩小到订单号转换这一步，查询订单的逻辑放到 `else` 里。这样，即使查询时也抛出 `ValueError`，前面的 `except` 也不会把它当成订单号格式错误来处理。

**`try` 里面已经 `return` 了，`finally` 还会执行吗？**

会。Python 会先计算返回值，执行完 `finally` 里的清理逻辑，再把结果返回给调用方。如果在 `finally` 里又写了一个 `return`，前面的返回值就会被覆盖，连原本要向外抛出的异常也可能被吞掉。Python 3.14 起，编译器会对这种[从 `finally` 中跳出的写法](https://docs.python.org/zh-cn/3.14/reference/compound_stmts.html#finally-clause)发出 `SyntaxWarning`。

**查不到订单和查询订单失败，都返回 `None` 有什么问题？**

假设一个查询订单的函数，没查到记录时返回 `None`。你让 AI 给这个函数补上异常处理，它加了一段 `except Exception`，捕获异常后也返回 `None`。

这时候只要数据库连接超时，用户就可能收到“订单不存在”的提示。更麻烦的是，即使函数里把属性名拼错了，抛出的 `AttributeError` 也会被这个 `except` 捕获。排查了半天订单数据，最后才发现是代码写错了。

我建议保留 `None` 表示查询成功但没有对应记录。对于查询失败的情况，只捕获这一层能处理的具体异常，处理不了就让异常继续向外抛。

**捕获了异常，怎么把它再抛出去？**

需要记录日志再原样抛出时，在 `except` 里直接写 `raise` 即可。如果想把数据库驱动抛出的异常 `exc` 转换成业务异常，可以用 [`raise OrderQueryError(order_id) from exc`](https://docs.python.org/zh-cn/3.14/tutorial/errors.html#exception-chaining) 保留原始异常，排查时还能看到具体原因。

这个函数至少要测下面三种情况。后两种都拿不到订单，调用方该怎么处理？

| 测试场景           | 查询函数的表现 | 用户看到什么         |
| ------------------ | -------------- | -------------------- |
| 订单存在           | 返回订单对象   | 订单详情             |
| 查询成功，结果为空 | 返回 `None`    | 订单不存在           |
| 数据库连接超时     | 抛出异常       | 查询失败，请稍后重试 |

### `with` 语句有什么用？什么是上下文管理器？

打开文件后要关闭文件，获取锁之后要释放锁。用 `try...finally` 可以做到这一点，不过每次都得自己写一遍清理逻辑。Python 的 `with` 语句可以把进入和退出代码块时要做的事情交给**上下文管理器**（Context Manager）。

以 `with open("orders.txt", encoding="utf-8") as f` 为例。`open()` 返回的文件对象就是上下文管理器。进入代码块前，Python 调用它的 `__enter__()` 方法，把返回值赋给 `f`。这里返回的是文件对象本身。

**只读了第一行就 `return`，文件还会关闭吗？** 会。只要成功进入了代码块，退出时就会调用文件对象的 `__exit__()` 方法关闭文件。

![进入 with 代码块后，读完、提前 return 或读取报错都会触发文件关闭](./images/python-basic-questions/with-file.svg)

写过 Java 的朋友可以对照 [try-with-resources](../java/basis/java-basic-questions-03.md#如何使用-try-with-resources-代替-try-catch-finally) 来理解。不过，具体退出时做什么，得看上下文管理器是怎么实现的。

**数据库连接放进 `with` 里，出来以后连接就关闭了吗？**

不一定。以标准库 [`sqlite3` 的连接对象](https://docs.python.org/zh-cn/3.14/library/sqlite3.html#how-to-use-the-connection-context-manager)为例，`with con` 本身不会打开新事务，也不会关闭连接。连接设置了 `autocommit=False` 时，正常退出代码块会提交事务，异常传到代码块外面则会回滚事务。退出之后连接仍然可以使用，需要关闭时还得调用 `con.close()`。

假设在同一个事务里写入两条记录。如果在 `with con` 里面捕获了写入第二条记录时的异常，打印一行日志就返回了，第一条记录会回滚吗？

**第一条记录有可能被提交。** 假设第一条写入成功，第二条违反唯一约束，数据库只撤销了第二条语句。异常在代码块里面就被处理掉了，退出时上下文管理器看到的是正常返回。如果要求两条记录要么都写入，要么都不写，可以把捕获异常的代码放到 `with con` 外面，让上下文管理器先处理回滚。

![SQLite 中第二次插入主键冲突，在 with 内捕获且正常退出会留下 1 行，在外面捕获则回滚至 0 行](./images/python-basic-questions/sqlite-except-scope.svg)

**自己实现上下文管理器时，`__exit__()` 的返回值有什么用？**

如果代码块抛出了异常，Python 会把异常类型、异常对象和回溯信息传给 `__exit__()`。它返回真值，表示异常已经处理，外层就捕获不到这次异常了。只想清理资源、让异常继续向外传播的话，返回 `False` 或 `None` 即可。

在异步代码里还会看到 [`async with`](https://docs.python.org/zh-cn/3.14/reference/compound_stmts.html#the-async-with-statement)。它调用的是 `__aenter__()` 和 `__aexit__()`，进入和退出时都可以等待异步操作完成。比如，从异步连接池获取连接时，暂时没有空闲连接，当前协程就可以先挂起，让事件循环去执行其他任务。
