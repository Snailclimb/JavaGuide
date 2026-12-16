---
title: Go 基础常见面试题总结
description: 结合 Go 后端面经和代码示例，讲解值传递、数组与切片、map 底层实现和并发安全、字符串、结构体标签与反射、接口、泛型、错误处理、defer、panic 和 recover 等常见面试题。
category: Go
tag:
  - Go 基础
  - Go 面试
head:
  - - meta
    - name: keywords
      content: Go基础,Go面试题,Golang面试题,Go值传递,切片扩容,Go map,Swiss Table,Go接口,defer,panic,recover
---

你好，我是小 G。我把近一年的上百份 Go 后端面经整理了一下，发现有些题看着挺简单，面试官顺着你的回答再追问一两句，就没那么好答了。

我觉得，到了 AI 时代，这些追问在日常开发中也挺有用。比如，AI 写的代码跑通了，你会拿什么数据再测一遍？**除了返回值，还应该检查什么？**

就拿切片来说吧。假设你让 AI 取出切片 `a` 的前两个元素，再追加一个 30，要求不能改动原切片。AI 给出的代码只有一行，`b := append(a[:2], 30)`。

拿 `a := []int{1, 2}` 一测，没问题。换成 `a := []int{1, 2, 3}`，`b` 的结果还是预期的 `[1 2 30]`。不过，你再打印一下 `a`，**第三个元素还是 3 吗？**

这篇文章汇总了 **37 道 Go 基础面试题**。涉及代码的题目，建议大家先自己想一下输出结果，再往下看解析。

文中的代码用 Go 1.26.4 验证过，省略了包名和导入语句。

## 数组与切片

### 数组和切片有什么区别？

`[3]int` 和 `[4]int` 是两种不同的数组类型。**数组的长度是类型的一部分**。函数的形参是 `[3]int`，就不能直接传一个 `[4]int` 进去。换成切片类型 `[]int`，长度就不受这个限制了。

同样是修改第一个元素，为什么改 `b[0]` 没影响到 `a`，改 `c[0]` 却影响到了？

```go
a := [3]int{1, 2, 3}
b := a
b[0] = 10
fmt.Println(a, b) // [1 2 3] [10 2 3]

c := a[:]
c[0] = 20
fmt.Println(a, c) // [20 2 3] [20 2 3]
```

`b := a` 复制了整个数组，`c := a[:]` 则从 `a` 上切出了一个切片。给 `c[0]` 赋值，改的就是 `a[0]`。这时候再打印 `b`，第一个元素还是 10。

![数组 b 是 a 的副本，切片 c 和 a 共享数据。修改 c[0] 后，a[0] 变为 20，b[0] 仍是 10](./images/array-slice-assignment.svg)

还有一个区别容易忽略。元素类型可比较时，相同类型的数组可以直接用 `==` 比较。两个切片不能用 `==` 比较内容。对于 `[]int`，可以用 [`slices.Equal`](https://pkg.go.dev/slices#Equal)。

### 切片的底层结构是怎样的？len 和 cap 有什么区别？

可以把切片理解成一段对底层数组的描述，它记录了三个信息。

- **指向底层数组的指针**，指向切片在数组中的起始位置。
- **长度（len）**，当前切片有多少个元素。
- **容量（cap）**，从起始位置开始，切片最多能扩展到多长而无须更换底层数组。

```go
a := [5]int{10, 20, 30, 40, 50}
s := a[1:3]
fmt.Println(s, len(s), cap(s)) // [20 30] 2 4
```

这里的容量为什么是 4？`s` 从 `a[1]` 开始，不包含右边界 `a[3]`，所以长度是 2。算容量时，从同一个起点一直数到数组末尾，40 和 50 也要算进去。

![s 从 a[1] 开始，当前长度为 2，向后还能扩展两个元素，容量为 4](./images/slice-len-cap.svg)

**既然容量是 4，直接访问 `s[2]` 可以吗？** 不行，按下标访问受长度限制，会发生越界 panic。不过，你可以先把切片扩展到 `s[:3]`，再访问下标 2，此时拿到的就是 40。

### Go 是值传递还是引用传递？为什么函数里能修改切片？

**Go 只有值传递。** 调用函数时，实参的值会复制给形参。哪怕传的是指针，复制的也是指针的值。两个指针可以指向同一个变量。

切片作为参数传递时，指针、长度和容量都会复制一份。回到开头那道题，咱们把 `append` 放到函数里，再加一行修改第一个元素的代码，看看函数外面能看到哪些变化。

```go
func change(s []int) {
    s[0] = 10
    s = append(s, 30)
    fmt.Println(s) // [10 2 30]
}

func main() {
    a := []int{1, 2, 3}
    b := a[:2]
    change(b)
    fmt.Println(b) // [10 2]
    fmt.Println(a) // [10 2 30]
}
```

函数刚开始执行时，`s` 和 `b` 的长度都是 2，容量都是 3。它们和 `a` 共用一个底层数组，`s[0] = 10` 的结果自然都能看到。追加 30 时，容量也够用，原来的 3 就被覆盖了。

**那为什么打印 `a` 能看到 30，打印 `b` 却看不到？**

![追加 30 后，形参 s 的长度变为 3，调用方 b 的长度仍是 2，二者共享底层数组](./images/slice-pass-by-value.svg)

`append` 返回的切片长度是 3，接收它的只有形参 `s`。`b` 的长度仍然是 2，试着打印一下 `b[:3]`，就能看到 30 了。

如果希望调用方也拿到追加后的切片，通常会让函数返回这个切片，调用方再用 `b` 接收。

### append 一定会修改原来的底层数组吗？

把上面例子中的 `b := a[:2]` 改成 `b := a[:2:2]`，其他代码一行都不用动。这次 `a` 的内容会是什么？

答案是 `[10 2 3]`。第一个元素变了，第三个元素没变。

[完整切片表达式](https://go.dev/ref/spec#Slice_expressions) `a[low:high:max]` 可以限制切片的容量，长度为 `high-low`，容量为 `max-low`。`a[:2:2]` 的长度和容量都是 2。

执行 `s[0] = 10` 时，`s` 还和 `a` 共用底层数组。等到追加 30 时，容量不够了，`append` 才会分配新的底层数组，把 10 和 2 复制过去，再写入 30。

**把容量限制到当前长度，能避免追加元素时覆盖后面的数据，但不能阻止修改已有元素。**

回到开头那道题，咱们去掉修改第一个元素的操作。两次都从 `a := []int{1, 2, 3}` 开始，分别试试 `b := append(a[:2], 30)` 和 `b := append(a[:2:2], 30)`。

![直接追加会把 a 中的 3 覆盖为 30，限制容量后再追加会分配新数组，保留原来的 3](./images/append-capacity.svg)

只检查 `b` 是不是 `[1 2 30]`，两种写法都能通过。再检查一下 `a` 的第三个元素是不是 3，就只有第二种写法能通过了。

**那两个 goroutine 分别对 `a[:2]` 追加一个元素，安全吗？** 还是拿 `a := []int{1, 2, 3}` 来说，两边都会往 `a[2]` 写数据，并发写就会发生数据竞争。如果提前分配好切片，让每个 goroutine 只读写自己负责的下标，就可以分开填充数据。

### 切片是如何扩容的？每次都扩容两倍吗？

[Go 语言规范](https://go.dev/ref/spec#Appending_and_copying_slices)只规定容量够用时复用原来的底层数组，容量不够时分配足够大的新数组。具体扩多大，得看运行时的实现。

以 Go 1.26 中 `[]int` 的扩容为例，`runtime.growslice` 会调用 [`nextslicecap`](https://go.dev/src/runtime/slice.go) 算出一个候选容量。

- 如果所需长度超过原容量的 2 倍，直接用所需长度。
- 否则，原容量小于 256 时，取原容量的 2 倍。
- 其他情况下，从原容量开始，每轮执行一次 `容量 += (容量 + 3 × 256) / 4`，按整数除法计算，直到能容纳追加后的元素。随着容量增大，单轮增长倍数逐渐接近 1.25。

举个例子，容量为 512 的切片放满后，再追加一个元素，算出来的候选容量是 `512 + (512 + 768) / 4 = 832`。那用 `cap` 打印出来的值就是 832 吗？

在 Go 1.26.4（darwin/arm64）下，`cap(append(make([]byte, 512), 1))` 得到的是 896。只把元素类型换成 `int`，`cap(append(make([]int, 512), 1))` 得到的却是 848。

原因在于，`cap` 算的是**元素个数**，内存分配器按**字节数**向上取整。

![候选容量同为 832，按分配规格取整后，896 字节能放 896 个 byte，6784 字节能放 848 个 int](./images/slice-growth.svg)

拿第二行来说，这里的 `int` 占 8 字节，832 个就需要 6656 字节。按分配规格向上取整到 6784 字节，再除以 8，才是实际容量 848。

如果能提前估算出查询结果有 100 条，可以用 `make([]int, 0, 100)` 预留容量。这里很容易写成 `make([]int, 100)`，再循环追加 100 次。这样切片里就有 200 个元素了，前 100 个全是 0。

### 切片赋值、copy 和 slices.Clone 有什么区别？

`b := a` 让两个切片共享底层数组。想单独复制一份数据，可以先用 `make` 创建目标切片，再调用 `copy`，也可以直接用 Go 1.21 引入的 [`slices.Clone`](https://pkg.go.dev/slices#Clone)。

```go
a := []int{1, 2, 3}
b := make([]int, 0, len(a))
fmt.Println(copy(b, a)) // 0

b = b[:len(a)]
fmt.Println(copy(b, a)) // 3
b[0] = 10
fmt.Println(a, b) // [1 2 3] [10 2 3]
```

为什么第一次一个元素都没复制？`copy` 复制的元素个数取决于源切片和目标切片**长度的较小值**。目标切片容量再大，长度为 0 也没用。

**那 `slices.Clone` 能实现深拷贝吗？** 它和 `copy` 都是按元素赋值，属于浅拷贝。把上面的 `[]int` 换成 `[][]int` 试试。

```go
a := [][]int{{1, 2}, {3, 4}}
b := slices.Clone(a)
b[0][0] = 9
fmt.Println(a[0]) // [9 2]
```

这次复制的每个元素都是一个 `[]int`。`a[0]` 和 `b[0]` 各有一份切片描述，顺着它们的指针找过去，找到的却是同一个数组。

![a[0] 和 b[0] 指向同一个底层数组，把 b 第一行的首个元素改为 9，a[0] 也变成了 [9 2]](./images/slice-clone.svg)

要让两边的数据互不影响，还得逐行复制。比如在修改第一行之前，先执行 `b[0] = slices.Clone(a[0])`，再给 `b[0][0]` 赋值，`a[0]` 就还是 `[1 2]`。

### 为什么只保留几十个字节，却可能占用几 MB 的内存？

假设把一个 4 MB 的文件整个读入切片 `data`，处理完文件后，只把前 32 个字节 `data[:32]` 作为文件头缓存起来。只要缓存还在引用这段数据，整个底层数组就可能一直无法被垃圾回收。

前面用完整切片表达式解决了 `append` 覆盖数据的问题。这里也把容量限制一下，改成 `data[:32:32]`，有用吗？

![直接切片和限制容量都引用原来的 4 MB 数组，bytes.Clone 只复制要缓存的 32 字节](https://oss.javaguide.cn/github/javaguide/go/slice-retention.webp)

没用。容量虽然变成了 32，切片指向的还是原来的数组。确认文件长度足够后，可以用 `bytes.Clone(data[:32])` 把这 32 个字节单独复制出来。等其他地方也不再引用原数组时，GC 就可以回收它了。

### nil 切片和空切片有什么区别？

`var a []int` 声明了一个 nil 切片，`b := []int{}` 得到一个非 nil 的空切片。两者的长度和容量都是 0，都可以直接 `append`，用 `range` 遍历时也都不会进入循环体。

写后端接口时，有一个区别要特别注意。

```go
var a []int
b := []int{}
fmt.Println(a == nil, b == nil) // true false

data, err := json.Marshal([][]int{a, b})
if err != nil {
    panic(err)
}
fmt.Println(string(data)) // [null,[]]
```

使用标准库 [`encoding/json`](https://pkg.go.dev/encoding/json#Marshal) 默认序列化时，前者得到 `null`，后者得到 `[]`。如果和前端约定列表没有数据时返回 `[]`，就要留意查询结果为空时返回的切片有没有初始化。

**给这个接口写测试，只用 `slices.Equal(a, b)` 能发现这个问题吗？** 不能。两个切片长度都为 0，按元素比较就相等了。[`reflect.DeepEqual(a, b)`](https://pkg.go.dev/reflect#DeepEqual) 会区分 nil 切片和非 nil 的空切片。如果关心的是前端收到什么，还可以直接检查响应里这个字段的 JSON 值。

## map

### new 和 make 有什么区别？用 new 创建的 map 能直接写入吗？

`new(T)` 创建一个类型为 `T` 的变量，初始值是 `T` 的零值，返回指向这个变量的指针 `*T`。`make` 用来初始化切片、`map` 和 `channel`，返回对应类型的值。

这个区别放在 `map` 上就很好理解了。

```go
p := new(map[string]int)
m := make(map[string]int)

fmt.Println(p == nil, *p == nil) // false true
fmt.Println(m == nil)            // false

m["Java"] = 1
// (*p)["Go"] = 2 // panic: assignment to entry in nil map
*p = make(map[string]int)
(*p)["Go"] = 2
fmt.Println(m["Java"], (*p)["Go"]) // 1 2
```

`p` 本身有值，但它指向的变量 `*p` 是一个 nil map。直接往里面写数据会 panic。平时需要一个能存键值对的 `map`，用 `make(map[string]int)` 或者 `map[string]int{}` 就行了。

这里说的是 `new(T)` 的用法。从 [Go 1.26](https://go.dev/doc/go1.26#language) 开始，`new` 还可以接收表达式。比如 `new(42)` 返回一个 `*int`，指向的整数初始值为 42。

### 如何判断 map 中是否存在某个 key？

假如用 `map[string]int` 记录商品库存，查询结果为 0，是商品卖完了，还是根本没录入这个商品？

```go
stock := map[string]int{"A": 0}

n, ok := stock["A"]
fmt.Println(n, ok) // 0 true

n, ok = stock["B"]
fmt.Println(n, ok) // 0 false
```

查询不存在的 key 会得到值类型的零值。**要判断 key 是否存在，得看第二个返回值 `ok`。**

如果 `stock` 是 nil map 呢？读取时同样返回 `0, false`。对 nil map 调用 `len` 得到 0，执行 `delete`、`clear` 或者用 `range` 遍历也都没问题。

### 哪些类型可以作为 map 的 key？

Go 要通过 `==` 判断两个 key 是否相等，所以 **key 的类型必须可比较**。

字符串、整数、指针都可以作为 key。数组的元素类型可比较，数组就可比较。结构体的所有字段都可比较，结构体也可以作为 key。切片、函数和 `map` 都不能直接作为 key。

举个例子，要统计每个用户每天的访问次数，可以直接把用户 ID 和日期组成一个结构体作为 key，省得自己拼接字符串。

```go
type VisitKey struct {
    UserID int64
    Day    string
}

visits := make(map[VisitKey]int)
key := VisitKey{UserID: 42, Day: "2026-12-01"}
visits[key]++
fmt.Println(visits[key]) // 1
```

**`map[any]int` 能通过编译吗？** 可以。不过，接口里实际存放的值也得能比较。比如 `m := make(map[any]int)` 之后执行 `m[[]int{1, 2}] = 1`，编译能通过，运行时却会 panic。具体规则可以看 Go 语言规范中的 [Map types](https://go.dev/ref/spec#Map_types)。

### 为什么不能直接修改 map 中结构体的字段？

```go
type User struct {
    Score int
}

users := map[int]User{1: {Score: 90}}
// users[1].Score++ // 编译不通过

u := users[1]
u.Score++
users[1] = u
fmt.Println(users[1].Score) // 91
```

Go 允许直接给 `users[1]` 赋值，但 `map` 的索引表达式不可寻址，不能拿到 `&users[1]`，也不能直接给它的结构体字段赋值。上面的做法是取出副本，改好后整个写回去。

如果值类型换成 `*User`，`users[1].Score++` 就可以编译通过了。此时改的是指针指向的对象，得先保证 key 存在且指针不为 nil。

### map 的遍历顺序是固定的吗？遍历时能删除元素吗？

[`range` 遍历 map](https://go.dev/ref/spec#For_statements) 的顺序没有保证。同一个 `map` 连续遍历两次，顺序可能相同，也可能不同。需要按 key 排序时，可以先取出所有 key，排序后再依次取值。

在同一个 goroutine 中，边遍历边删除是允许的。比如，删除库存为 0 的商品。

```go
stock := map[string]int{"A": 0, "B": 5, "C": 0}
for id, n := range stock {
    if n == 0 {
        delete(stock, id)
    }
}
fmt.Println(stock) // map[B:5]
```

如果删掉的是一个还没遍历到的 key，这一轮就不会再遍历到它。遍历期间新增的 key 则有可能遍历到，也有可能跳过。如果这批新增数据都要处理，建议把它们单独收集起来再处理。

### Go 的 map 底层是怎么实现的？

**Go 内置的 `map` 底层是哈希表。** 如果你以前看过 Go 的源码分析文章，可能对 `hmap`、`bmap` 和溢出桶这几个词还有印象。面试时要留意 Go 的版本。

- Go 1.24 之前的标准实现会把键值对放到桶里。多个 key 落到同一个桶，桶里的位置用完后，可以通过溢出桶继续存放。
- [Go 1.24](https://go.dev/doc/go1.24#runtime) 开始，标准实现默认采用基于 **Swiss Table** 的哈希表，通过开放寻址处理哈希冲突。

具体是怎么查找一个 key 的呢？假设 `stock` 里有几百种商品，咱们来查一下 `stock["A"]`。

在新实现中，一个普通的表由多个组（group）组成，每组有 8 个槽位，可以存放 8 个键值对。每组还有一个 8 字节的控制字，每个字节对应一个槽位，记录该槽位为空、已删除还是已占用。对于已占用的槽位，还会保存 key 的哈希值的低 7 位。

1. 计算 `"A"` 的哈希值，定位到相应的表和起始组。
2. 拿哈希值的低 7 位和这一组的控制字做匹配，一次就能筛出一组候选位置。
3. 逐个比较候选位置上完整的 key。找到 `"A"` 就返回库存。
4. 如果没找到且组里有空槽，说明 key 不存在。如果没有空槽，就按探测顺序查下一组。

**已经比较过哈希值的低 7 位，为什么还要比较 key？** 这 7 位只有 128 种取值。假设同一组里的 `"A"` 和 `"B"` 恰好得到了相同的结果，查 `"A"` 时，两个槽位都能通过第一轮筛选。

![低 7 位同时匹配 B 和 A，比较完整的 key 后排除 B、命中 A](./images/swiss-table-filter.svg)

这一组有 8 个槽位，接下来只需要比较这两个位置上的 key。碰到很长的 key，少做几次完整比较就能省下不少开销。

上面说的是一般的查找过程，小 map 有专门的优化。想结合图示了解探测过程，可以看看 Go 官方的 [Faster Go maps with Swiss Tables](https://go.dev/blog/swisstable)。

### map 是怎么扩容的？删除元素后会自动缩容吗？

如果一个 `map` 存放了几百万个键值对，扩容时要把它们全部搬一遍吗？

Go 将一个大的 `map` 拆成了多张可以独立增长的表，通过目录找到 key 所在的表。以 Go 1.26 的 [`table.rehash`](https://go.dev/src/internal/runtime/maps/table.go) 为例，某张表需要扩容时，会先尝试把这张表的容量翻倍。如果翻倍后超过单表的容量上限（1024 个槽位），就把这张表拆成两张，重新分配其中的键值对，更新目录。

假设目录按哈希值的前两位选表，`00` 和 `01` 原来都指向表 A。表 A 拆分后，这两个目录项就分别指向 A0 和 A1。

![表 A 拆分成 A0 和 A1，前缀 10 和 11 对应的表 B 和表 C 保持不变](./images/map-table-split.svg)

再看 `10` 和 `11`，它们指向的表 B 和表 C 都没变，里面的键值对也就不用搬了。**1024 是单张表的槽位上限**，整个 `map` 可以存放的键值对远不止这些。

**删除大量元素后，为什么内存占用没怎么降？** `delete` 会移除键值对。如果这些键值对引用的对象已经没有其他引用，就可以被 GC 回收。不过，存放键值对的底层表通常仍会保留，`len(m)` 变小不代表底层表跟着缩小。

如果高峰过后只需要长期保留很少一部分数据，可以新建一个小 `map`，把要保留的键值对复制过去。等旧 `map` 不再被引用，GC 才能回收它占用的空间。

### 两个 goroutine 写同一个 map 的不同 key，安全吗？

**不安全，两个 key 不同也一样。** [得物的一场 Go 面试](https://www.nowcoder.com/feed/main/detail/a53abaf07dfa43e289322d5dc0e5fdf9)还追问了一句，如果刚好不用扩容呢？

假设有两个 goroutine 分别给同一个 `map` 新增商品 A 和商品 B 的库存。即便它们写到了不同的组，也都要更新这个 `map` 的元素个数。光是更新同一个计数就可能发生数据竞争，和有没有触发扩容无关。

**如果 A 和 B 都已经存在，只改库存，连元素个数都不变呢？** 还是不安全。以 Go 1.26 的 [`map` 实现](https://go.dev/src/internal/runtime/maps/map.go)为例，更新已有的 key 也会读写同一个 `writing` 标志。它能帮运行时发现部分并发写入，不能替代锁。

普通 `map` 初始化好并安全地交给其他 goroutine 之后，[多个 goroutine 可以同时读](https://go.dev/doc/faq#atomic_maps)。如果有并发读写或者并发写入，就需要同步。运行时有可能直接报 `fatal error: concurrent map writes`，没有报错也不能证明程序安全。

常用的做法是用互斥锁保护 `map`。比如库存扣减，检查库存和修改库存要放在同一个临界区里。

```go
type Inventory struct {
    mu    sync.Mutex
    stock map[string]int
}

func (s *Inventory) BuyOne(id string) bool {
    s.mu.Lock()
    defer s.mu.Unlock()

    if s.stock[id] <= 0 {
        return false
    }
    s.stock[id]--
    return true
}
```

**读取和修改各加一次锁行不行？** 假设只剩一件商品，两个人先后查到的库存都为 1，两次检查就都通过了。即使每次访问 `map` 都加了锁，依然可能超卖。其他访问 `stock` 的代码也要遵守同一套加锁规则。这把锁只能保护当前进程中的这份库存。

### map 作为函数参数传递，需要传指针吗？

如果只需要增删改键值对，直接传 `map` 就可以了。注意下面的 `update` 要往 `map` 里写数据，调用方得先初始化它。传入一个 nil map，执行 `m["A"] = 10` 就会 panic。

```go
func update(m map[string]int) {
    m["A"] = 10
    m = map[string]int{"B": 20}
    fmt.Println(m) // map[B:20]
}

func main() {
    stock := map[string]int{"A": 1}
    update(stock)
    fmt.Println(stock) // map[A:10]
}
```

和切片一样，`map` 传参也是值传递。刚进入函数时，`m` 和 `stock` 引用同一张哈希表。注意 `update` 里两次赋值的左边，一次是 `m["A"]`，另一次是 `m`。

![m 修改了原表里 A 的库存，随后指向新表。stock 仍指向原表，读到 A 的库存为 10](./images/map-pass-by-value.svg)

第一次改了原表里 A 的库存，调用方也能看到。第二次只让局部变量 `m` 指向了新表。如果要把调用方的整个 `map` 换掉，可以让函数返回新的 `map`，由调用方赋值给 `stock`。

## 数据类型与函数

### Go 有哪些常用的数据类型？它们的零值是什么？

在 Go 中，声明一个变量时即使没有显式赋初值，它也有一个默认值，称为**零值（zero value）**。

| 类型                                 | 零值                       |
| ------------------------------------ | -------------------------- |
| 整数、浮点数、复数                   | 0                          |
| bool                                 | false                      |
| string                               | 空字符串 `""`              |
| 指针、切片、map、channel、函数、接口 | `nil`                      |
| 数组                                 | 每个元素都是对应类型的零值 |
| 结构体                               | 每个字段都是对应类型的零值 |

做后端开发时，经常要区分“用户没传”和“用户传了零值”。比如修改商品库存的接口，没传 `stock` 表示不修改，传 0 表示清空库存。

如果用 `int` 接收，请求体 `{}` 和 `{"stock":0}` 反序列化到新建的结构体后，`Stock` 都是 0。可以改用 `*int`。

```go
type UpdateRequest struct {
    Stock *int `json:"stock"`
}

for _, body := range []string{`{}`, `{"stock":0}`, `{"stock":null}`} {
    var req UpdateRequest
    if err := json.Unmarshal([]byte(body), &req); err != nil {
        panic(err)
    }
    if req.Stock == nil {
        fmt.Println("不修改")
        continue
    }
    fmt.Println("设置为", *req.Stock)
}
```

依次输出“不修改”“设置为 0”“不修改”。注意第三个请求，显式传入 `null` 和没传字段都会得到 nil 指针。如果业务还要区分这两种情况，可以先解析到 `map[string]json.RawMessage`，再判断 key 是否存在。

### string、byte 和 rune 有什么区别？

- `string` 是不可变的字节序列。Go 里的字符串可以包含任意字节，不一定是合法的 UTF-8 文本。
- `byte` 是 `uint8` 的别名，表示一个字节。
- `rune` 是 `int32` 的别名，通常用来表示一个 Unicode 码点。

```go
s := "Go语言"
fmt.Println(len(s))                    // 8
fmt.Println(utf8.RuneCountInString(s)) // 4
for i, r := range s {
    fmt.Printf("%d %c\n", i, r)
}
```

循环的输出如下。

```text
0 G
1 o
2 语
5 言
```

为什么“语”的下标是 2，到了“言”就跳到 5 了？`range` 遍历字符串时，拿到的是每个码点的**起始字节下标**和解码后的 `rune`。“语”的 UTF-8 编码是 `E8 AF AD`，正好占了下标 2、3 和 4 这三个位置。

![“Go语言”的四个码点分别从字节 0、1、2、5 开始，s[:3] 截断了“语”，s[:5] 得到完整的“Go语”](./images/utf8-offsets.svg)

### 如何截取包含中文的字符串？

还是上面的 `"Go语言"`。用 `s[:3]` 取前三个字节，除了 `"Go"`，只取到了“语”的第一个字节 `E8`。既然“言”从下标 5 开始，用 `s[:5]` 就能取到完整的 `"Go语"`。

如果事先不知道该切到哪个字节呢？对于合法的 UTF-8 字符串，最简单的办法是先转成 `[]rune`，确认长度够用后再截取。

[百度搜索的一场后端面试](https://www.nowcoder.com/feed/main/detail/827bbf23fcac4e8c9efc5dabc129cb68)还问到了按偏移量和长度截取字符串。如果字符串很长，只需要其中一小段，可以利用上面提到的字节下标，省掉把整个字符串转成 `[]rune` 的开销。

```go
func substr(s string, offset, count int) string {
    if offset < 0 || count <= 0 {
        return ""
    }
    start := len(s)
    for i := range s {
        if offset > 0 {
            offset--
            continue
        }
        if count == 0 {
            return s[start:i]
        }
        if start == len(s) {
            start = i
        }
        count--
    }
    return s[start:]
}

func main() {
    fmt.Println(substr("Go语言", 1, 2)) // o语
    fmt.Println(substr("Go语言", 2, 8)) // 语言
}
```

这里从 0 开始计数，起点超出范围返回空字符串，剩余长度不够则一直取到末尾。循环只写了一个变量 `i`，依然按照码点的起始位置往后走。

上面两种方法都是按 Unicode 码点计数。遇到由多个码点组成的 emoji 时，用户看到的一个字符可能包含多个 `rune`。

### 拼接字符串用 + 就行了，什么时候需要 strings.Builder？

给订单号加个前缀，写成 `"order:" + id` 就挺好。要把一万个订单号用逗号拼起来，还在循环里用 `+=` 呢？

假设每个订单号占 10 个字节，先不算逗号。咱们只看前三个订单号 A、B、C，用 `+=` 拼接和用 [`strings.Builder`](https://pkg.go.dev/strings#Builder) 预留好 30 字节再写入，区别在哪儿？

![拼接 B 和 C 时，+= 分别复制 10 和 20 字节的旧内容。Builder 预留 30 字节后可以直接追加](./images/string-builder.svg)

字符串不可变。用 `+=` 拼 B 时复制了一次 A，拼 C 时又复制了一次 A，连 B 也得一起复制。等拼到第一万个订单号时，光是前面的内容就有 99,990 个字节了。

- 订单号已经放在 `[]string` 里，直接用 `strings.Join(ids, ",")`。Go 1.26.4 的 [`Join` 实现](https://github.com/golang/go/blob/go1.26.4/src/strings/strings.go#L487-L517)在拼接多个字符串时，会先算出包括分隔符在内的总字节数，一次预留好空间。
- 如果要边遍历订单边拼接不同的内容，可以用 `strings.Builder`。用 `WriteString` 往缓冲区里追加，最后调用 `String()` 取结果。能预估大小的话，可以先用 `Grow` 预留空间，单位是字节。

**把拼接一行订单的逻辑抽成一个函数，参数怎么传？** 如果要继续往同一个 Builder 里写，传 `*strings.Builder`。标准库要求不能复制非零值的 Builder，哪怕只是调用过 `Grow` 预留了空间，还没写入订单号。

### for range 里的变量是原来的元素吗？

看下面这段给每门课加 5 分的代码。

```go
scores := []int{70, 80}
for _, score := range scores {
    score += 5
}
fmt.Println(scores) // [70 80]

for i := range scores {
    scores[i] += 5
}
fmt.Println(scores) // [75 85]
```

第一次遍历时，`score` 拿到的是元素的副本。第二次遍历时，直接通过下标修改了切片中的元素。如果切片存的是指针，复制的也是指针，通过它照样能修改所指向的对象。

**那在循环里保存 `&score`，拿到的是不是同一个地址？**

这道题要看代码使用的 [Go 语言版本](https://go.dev/blog/loopvar-preview)，通常由 `go.mod` 里的 `go` 指令决定。从 Go 1.22 开始，`for _, score := range scores` 用 `:=` 声明的循环变量每轮都有自己的一份。即使用 Go 1.26 编译，如果模块声明的还是 `go 1.21`，默认也会复用同一个 `score`。

如果提前声明了 `score`，循环里写的是 `for _, score = range scores`，每轮都是给已有变量赋值，`&score` 依然是同一个地址。

咱们重新取一个 `scores := []int{70, 80}`，这次不加分，只把每轮拿到的地址存起来。等循环结束，再通过这些地址去读分数。

![Go 1.22 及以上语言版本中，:= 声明的 score 每轮独立，= 复用同一个变量，&scores[i] 指向原元素](./images/range-addresses.svg)

图中第一列的 `&score` 和第三列的 `&scores[i]` 都能读出 70 和 80。要是把 `scores[0]` 改成 75 呢？第一列保存的指针指向副本，读到的还是 70，第三列读到的就是 75。

**无论哪个版本，要拿切片中元素本身的地址，都应该用 `&scores[i]`。**

### 匿名函数和闭包有什么区别？

匿名函数就是没有名字的函数。按照 [Go 语言规范](https://go.dev/ref/spec#Function_literals)，Go 中的函数字面量是闭包，可以引用外层函数的局部变量。即使外层函数已经返回，只要闭包还在使用这些变量，它们就会继续存在。

```go
func counter() func() int {
    n := 0
    return func() int {
        n++
        return n
    }
}

func main() {
    a, b := counter(), counter()
    fmt.Println(a()) // 1
    fmt.Println(a()) // 2
    fmt.Println(b()) // 1
}
```

每调用一次 `counter()`，都会创建一个新的 `n`。前两次调用 `a()` 用的是同一个 `n`，`b()` 用的是另外一个。

![两次调用 counter 得到两个独立的计数器，a 从 0 加到 2，b 从 0 加到 1](https://oss.javaguide.cn/github/javaguide/go/closure-state.webp)

如果把 `main` 里的第一行改成 `a := counter()`，接着写 `b := a` 呢？这次只调用了一次 `counter()`，两个函数变量用的是同一个 `n`，最后一次调用 `b()` 就会得到 3。

## 结构体与接口

### Go 如何实现封装、继承和多态？

Go 没有 Java 中的 `class`、`extends` 和 `implements` 关键字。平时写 Go 代码，通常用结构体保存数据，给类型定义方法，通过接口描述需要哪些行为。

- **封装**。Go 以包为单位控制可见性。包级标识符、结构体字段和方法名以大写字母开头时可以导出，其他包才能直接访问。小写字母开头的字段，同一个包里的其他代码也能访问。
- **代码复用**。可以在一个结构体中嵌入另一个类型，直接使用它提升上来的字段和方法。嵌入不会建立父子类关系。
- **多态**。不同类型只要实现了同一个接口，就能传给接收该接口的函数。实际调用哪个方法，由接口里保存的具体类型决定。

比如，发货后需要通知用户，有的人通过短信接收，有的人通过邮件接收。

```go
type Notifier interface {
    Notify(string)
}

type SMS struct{}

func (SMS) Notify(msg string) { fmt.Println("短信", msg) }

type Email struct{}

func (Email) Notify(msg string) { fmt.Println("邮件", msg) }

func send(n Notifier) {
    n.Notify("已发货")
}

func main() {
    send(SMS{})   // 短信 已发货
    send(Email{}) // 邮件 已发货
}
```

`send` 里只有一行 `n.Notify("已发货")`，也没有判断发短信还是发邮件。两次调用传入的具体类型不同，最终执行的方法也就不同。

![同一行 n.Notify 根据传入的具体类型分别调用 SMS.Notify 和 Email.Notify](https://oss.javaguide.cn/github/javaguide/go/notifier-dispatch.webp)

`SMS` 和 `Email` 都没有显式声明自己实现了 `Notifier`。只要[方法集](https://go.dev/ref/spec#Method_sets)包含接口要求的全部方法，方法名和签名也都匹配，就实现了这个接口。

### 值接收者和指针接收者有什么区别？

值接收者拿到的是接收者的副本，指针接收者可以通过指针修改原来的对象。它们还会影响一个类型实现了哪些接口。

如果把上面 `SMS` 的方法改成 `func (*SMS) Notify(msg string)`，`send(SMS{})` 就编译不通过了，得改成 `send(&SMS{})`。

| 方法的声明方式               | `SMS` 是否实现 Notifier | `*SMS` 是否实现 Notifier |
| ---------------------------- | ----------------------- | ------------------------ |
| `func (SMS) Notify(string)`  | 是                      | 是                       |
| `func (*SMS) Notify(string)` | 否                      | 是                       |

**那为什么 `s := SMS{}` 之后，`s.Notify("已发货")` 还是可以正常调用呢？**

因为这里的变量 `s` 可以取地址，Go 允许把这次方法调用简写成 `s.Notify(...)`，等价于 `(&s).Notify(...)`。把 `s` 作为接口参数传递时，没有这种自动取地址的处理。

### 结构体字段上的 tag 有什么用？反射能修改哪些字段？

前面更新库存的例子里，`Stock` 字段后面写了 `json:"stock"`。如果把字段名也改成小写的 `stock`，还保留这个标签，能收到请求里的库存吗？

用标准库 `encoding/json` 默认解码，收不到。**标签是写在字段上的元数据，不能改变字段的可见性。** 这里的 `stock` 是未导出字段，解码时会被忽略。

那 JSON 包怎么知道该把 `"stock"` 和 `Stock` 对应起来呢？这就用到了**反射**。程序在运行时可以查看一个值的类型、有哪些字段，还能在满足条件时修改字段的值。

- **读标签。** 沿用前面的 `var req UpdateRequest`。执行 `field, ok := reflect.TypeOf(req).FieldByName("Stock")`，确认 `ok` 为 true 后，用 `field.Tag.Get("json")` 就能读到 `"stock"`。
- **改字段。** 用 `reflect.ValueOf(req).FieldByName("Stock")` 拿到的是副本里的字段，不能直接给它赋值。换成 `reflect.ValueOf(&req).Elem().FieldByName("Stock")`，这个字段可以寻址，又是导出的，[`CanSet()`](https://pkg.go.dev/reflect#Value.CanSet) 就会返回 true。如果把字段改成未导出的 `stock`，即使能取到地址，直接调用 `Set` 也会 panic。

**再加个 `omitempty`，库存为 0 时，返回的 JSON 里还有这个字段吗？** 用 [`encoding/json` 默认编码](https://pkg.go.dev/encoding/json#Marshal)，`Stock` 是 `int` 时，0 会被省略。换成前面的 `*int`，只要指针指向 0，返回的 JSON 里就有 `"stock":0`。这里判断的是指针本身是否为 nil。

### 空接口和空结构体有什么区别？

`interface{}` 是没有任何方法要求的接口，任意具体类型都实现了它。从 Go 1.18 开始，也可以用它的别名 `any`。比如 `fmt.Println` 的参数是 `...any`，所以整数、字符串、结构体都能传进去。

`struct{}` 是一个没有任何字段的结构体类型，大小为 0。只关心某个用户 ID 有没有出现过，可以用 `map[int64]struct{}` 实现一个集合。

```go
seen := make(map[int64]struct{})
seen[42] = struct{}{}
_, ok := seen[42]
fmt.Println(ok) // true
```

空结构体本身不占空间，保存 key 和维护哈希表仍然需要内存。

### 接口值里存了什么？两个接口值能直接用 == 比较吗？

前面调用 `send(SMS{})` 时，参数 `n` 的类型是 `Notifier`，实际传进去的是 `SMS{}`。那执行 `n.Notify("已发货")` 时，怎么找到 `SMS.Notify` 呢？

看一下 Go 1.26.4 的[接口布局](https://github.com/golang/go/blob/go1.26.4/src/internal/abi/iface.go)。空接口和带方法的接口都用两个机器字表示，区别在于第一个机器字存了什么。

| 接口值                   | 第一个机器字                               | 第二个机器字     |
| ------------------------ | ------------------------------------------ | ---------------- |
| `var v any = SMS{}`      | 指向具体类型 `SMS` 的类型信息              | 表示具体值的数据 |
| `var n Notifier = SMS{}` | 指向 `SMS` 实现 `Notifier` 所对应的 `ITab` | 表示具体值的数据 |

源码里常见的 `eface` 和 `iface` 分别对应上面这两种情况。`ITab` 里记录了接口类型、具体类型和方法入口，运行时可以通过它找到对应的 `Notify` 方法。

**如果两个变量都声明成 `any`，就可以放心地用 `==` 比较了吗？** 能通过编译，运行时还得看它们装的是什么。按照 Go 规范的[比较规则](https://go.dev/ref/spec#Comparison_operators)，先看动态类型，再看具体值。

比如，一个装 `int(42)`，另一个装 `int64(42)`，动态类型不同，结果就是 false。那两个接口里装的都是切片，就一定会 panic 吗？

![比较两个 any 时，分别装入 []int 和 []string 得到 false，同为 []int 会 panic，同为 int(42) 则得到 true](./images/interface-equality.svg)

一个装 `[]int{42}`，另一个装 `[]string{"42"}`，比较到类型这一步就得到了 false。换成两边都装 `[]int{42}`，动态类型相同，接下来就要比较具体值了。切片不能比较，这时才会 panic。

如果两个接口值都是 nil，比较结果是 true。要是其中一个装了一个值为 nil 的 `*OrderError` 指针，它就有了动态类型，跟 nil 比较的结果是 false。后面讲错误处理时，咱们会碰到这个问题。

### 类型断言失败会发生什么？

```go
var v any = int64(42)

n, ok := v.(int)
fmt.Println(n, ok) // 0 false

id, ok := v.(int64)
fmt.Println(id, ok) // 42 true
```

接口里装的是 `int64`，哪怕值 42 也能用 `int` 表示，`v.(int)` 依旧会失败。类型断言不会帮你做数值转换。

如果只用一个变量接收结果，写成 `n := v.(int)`，断言失败会直接 panic。无法确定具体类型时，可以像上面这样用两个变量接收结果，也可以通过 `type switch` 分别处理几种可能的类型。

### 有了 any，为什么还需要泛型？

假如要写一个查找元素的函数，既能查 `[]int`，又能查 `[]string`，把参数写成 `[]any` 行不行？

不行，`[]int` 不能直接当作 `[]any` 传进去。即使逐个元素转换，编译器也没法帮我们检查传进去的查找目标是不是和元素类型一致。

```go
func Index[T comparable](items []T, target T) int {
    for i, item := range items {
        if item == target {
            return i
        }
    }
    return -1
}

func main() {
    fmt.Println(Index([]int{10, 20}, 20))         // 1
    fmt.Println(Index([]string{"a", "b"}, "c")) // -1
}
```

`T` 把切片元素和查找目标的类型关联了起来，`comparable` 约束让我们可以在函数里用 `==` 比较两个 `T` 类型的值。把第一行调用中的 20 换成字符串 `"20"`，编译时就能发现问题。

**有了 `comparable`，比较时就一定不会 panic 吗？** 从 [Go 1.20](https://go.dev/blog/comparable) 开始，`any` 也能满足这个约束。比如 `Index[any]([]any{[]int{1}}, []int{1})` 能通过编译，但执行 `item == target` 时，两个接口值里装的都是 `[]int`，切片不能比较，就会 panic。

实际项目中查找切片元素可以直接使用标准库的 [`slices.Index`](https://pkg.go.dev/slices#Index)。

## 错误处理与 defer

### error 和 panic 有什么区别？

`error` 是一个内置接口，只定义了一个方法 `Error() string`。文件不存在、请求超时、参数校验失败等情况，通常通过返回 `error` 交给调用方处理。调用方可以根据错误决定是重试、返回给用户，还是走其他分支。

`panic` 会中断当前函数的正常执行。比如访问切片时下标越界，运行时就会触发 panic。代码中也可以主动调用 `panic`。随着调用栈逐层展开，已经注册的 `defer` 会依次执行。如果一直没有被 `recover` 捕获，整个程序就会退出。

举个例子，用户查询一个不存在的订单，返回一个表示订单不存在的错误就行了。调用方拿到这个错误后，可以决定是否给客户端返回 HTTP 404。

### 返回了一个 nil 指针，为什么 err != nil？

下面这段代码中，`check` 函数没有检查出任何错误，最后打印的结果是什么？

```go
type OrderError struct {
    ID int
}

func (e *OrderError) Error() string {
    return fmt.Sprintf("订单 %d 不存在", e.ID)
}

func check() error {
    var err *OrderError
    return err
}

func main() {
    err := check()
    fmt.Printf("%T %v\n", err, err == nil)
}
```

输出结果是 `*main.OrderError false`。

理解这道题，得分清楚**接口的动态类型和动态值**。`check` 中的局部变量 `err` 是一个值为 nil 的 `*OrderError` 指针。函数返回时，需要把这个指针赋给 `error` 接口。

| 返回语句     | 接口的动态类型 | 动态值   | 调用方判断 `err == nil` |
| ------------ | -------------- | -------- | ----------------------- |
| `return err` | `*OrderError`  | nil 指针 | false                   |
| `return nil` | 无             | 无       | true                    |

只有动态类型和动态值都没有时，[接口才等于 nil](https://go.dev/doc/faq#nil_error)。所以函数返回类型为 `error` 时，确认没有错误就直接 `return nil`。

### 错误被包装后，怎么判断它是哪一种错误？

假设读取订单文件失败，底层返回的 `*fs.PathError` 里已经有了操作名、文件路径和“文件不存在”这个错误。上层再用 `%w` 包装一下，补上订单号。这时候还能直接用 `==` 判断文件是否不存在吗？

```go
cause := &fs.PathError{
    Op:   "open",
    Path: "orders/42.json",
    Err:  fs.ErrNotExist,
}
err := fmt.Errorf("查询订单 42 失败: %w", cause)

fmt.Println(err == fs.ErrNotExist)         // false
fmt.Println(errors.Is(err, fs.ErrNotExist)) // true

var pathErr *fs.PathError
if errors.As(err, &pathErr) {
    fmt.Println(pathErr.Op, pathErr.Path) // open orders/42.json
}
```

- [`errors.Is`](https://pkg.go.dev/errors#Is) 用来判断错误是否匹配某个目标错误。这里关心的是文件是否不存在。
- [`errors.As`](https://pkg.go.dev/errors#As) 用来查找匹配指定类型的错误。这里还想拿到失败的操作和文件路径，就可以把 `*fs.PathError` 取出来。Go 1.26 起也可以写成 `pathErr, ok := errors.AsType[*fs.PathError](err)`。

**把 `%w` 改成 `%v`，结果会有什么变化？** 直接打印 `err`，两次看到的错误信息是一样的。区别在于，能不能顺着 `err` 找到原来的 `cause`。

![%w 保留错误链，errors.As 能取出 *fs.PathError，errors.Is 能匹配 fs.ErrNotExist。%v 只保留文本](./images/error-chain.svg)

用 `%v` 只保留了格式化后的文本。再执行上面的代码，`errors.Is` 和 `errors.As` 都会返回 `false`，最后一行文件路径也不会打印出来了。

### defer 什么时候执行？多个 defer 的执行顺序是怎样的？

[`defer`](https://go.dev/ref/spec#Defer_statements) 将一次函数调用推迟到当前函数返回前执行。一个函数中执行了多条 `defer` 语句，按照**后进先出**的顺序调用。

大家可以先想一下，下面两次打印出来的 `n` 一样吗？

```go
func main() {
    n := 1
    defer fmt.Println("参数", n)
    defer func() {
        fmt.Println("闭包", n)
    }()
    n = 2
}
```

输出如下。

```text
闭包 2
参数 1
```

后注册的闭包先执行，这就解释了为什么先打印“闭包”。那同一个 `n`，两次打印出来的值怎么还不一样呢？

![先注册的 fmt.Println 保存参数 1，后注册的闭包在执行时读到 2，最终先打印 2 再打印 1](./images/defer-evaluation.svg)

执行第一条 `defer` 语句时，`fmt.Println` 的参数就已经求值了，当时 `n` 是 1。第二条 `defer` 中的闭包引用了外层变量 `n`，等到调用这个函数时，`n` 已经变成了 2。

如果想统计一个函数的执行耗时，直接写 `defer fmt.Println(time.Since(start))` 会有什么问题？`time.Since(start)` 在注册 `defer` 的时候就算完了。把它放到延迟执行的函数体里，写成 `defer func() { fmt.Println(time.Since(start)) }()`，才能把后续代码的耗时算进去。

### defer 能修改函数的返回值吗？

```go
func f() int {
    n := 1
    defer func() { n++ }()
    return n
}

func g() (n int) {
    defer func() { n++ }()
    return 1
}

func main() {
    fmt.Println(f(), g()) // 1 2
}
```

函数执行 `return` 时，先给返回值赋值，再执行延迟调用，最后才把结果交给调用方。

![两个函数执行完 n++ 后 n 都等于 2，f 的返回值仍为 1，g 的具名返回值变成了 2](./images/defer-returns.svg)

两个函数执行完 `n++`，`n` 都变成了 2。区别在于，`f` 里的 `n` 是局部变量，`return n` 已经把 1 复制给了返回值。`g` 里的 `n` 就是具名返回值，`return 1` 先把它设为 1，随后 `defer` 又把它加到了 2。

### 循环里用 defer 关闭文件有什么问题？

[利星能的一场 Go 后端面试](https://www.nowcoder.com/feed/main/detail/c213267cef30489b8063ccadec234fc1)问到了循环里关文件的问题。假设要批量检查几千个文件，每打开一个就写一句 `defer f.Close()`，还会遇到 `too many open files` 吗？

```go
func checkFiles(paths []string) error {
    for _, path := range paths {
        f, err := os.Open(path)
        if err != nil {
            return err
        }
        defer f.Close()

        if _, err := f.Stat(); err != nil {
            return err
        }
    }
    return nil
}
```

有可能。**`defer` 在所在函数返回前执行，一轮循环结束并不会触发它。** 如果一直没有出错，前面打开的文件都要等到 `checkFiles` 返回时才关闭，文件多了就可能耗尽进程可用的文件描述符。

一种简单的改法是把处理单个文件的逻辑提取成函数。

```go
func checkFile(path string) error {
    f, err := os.Open(path)
    if err != nil {
        return err
    }
    defer f.Close()

    _, err = f.Stat()
    return err
}
```

循环里每次调用 `checkFile(path)` 并检查返回的错误。假设依次检查 3 个文件，全程都没有出错，打开第 3 个文件的时候，前两个关了吗？

![依次成功检查 3 个文件，在 checkFiles 中 defer 最多同时打开 3 个，逐个调用 checkFile 最多只打开 1 个](./images/defer-file-lifetime.svg)

两种写法用的都是 `defer f.Close()`。第一种写法还没退出 `checkFiles`，3 个文件都开着。第二种写法里，前两次调用 `checkFile` 都已经返回，前两个文件自然也就关了。

### recover 能捕获其他 goroutine 的 panic 吗？

**不能。** [`recover`](https://go.dev/ref/spec#Handling_panics) 要在发生 panic 的同一个 goroutine 中，由延迟执行的函数直接调用。

```go
func run() {
    defer func() {
        if v := recover(); v != nil {
            fmt.Println("捕获到", v)
        }
    }()

    panic("任务失败")
    // 这里的代码不会执行
}

func main() {
    run()
    fmt.Println("继续执行下一个任务")
}
```

输出如下。

```text
捕获到 任务失败
继续执行下一个任务
```

`recover` 成功后，`run` 会在执行完剩余的延迟调用后返回。程序从 `main` 中调用 `run()` 的下一行继续执行。

如果在 HTTP 请求处理函数里用 `go` 启动一个后台任务，外层中间件已经做了 panic 恢复，后台任务还需要单独处理吗？

需要考虑后台任务自己的错误处理方式。即便中间件还没有返回，它也捕获不到另一个 goroutine 的 panic。如果希望单个任务失败后服务还能继续运行，就需要在执行任务的 goroutine 里处理 panic，保留错误和调用栈，并把任务标记为失败。
