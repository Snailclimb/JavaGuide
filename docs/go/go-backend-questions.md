---
title: Go 后端开发常见面试题总结
description: 结合 Go 后端开发中的实际问题，讲解 Gin 路由和中间件、HTTP 连接复用与超时、数据库连接池和事务、GORM 零值更新、Go Modules、接口测试、pprof 性能排查和优雅停机。
category: Go
tag:
  - Go 后端开发
  - Go 面试
  - Gin
  - GORM
head:
  - - meta
    - name: keywords
      content: Go后端面试题,Golang面试题,Gin中间件,HTTP超时,连接池,Go事务,GORM,Go Modules,httptest,pprof,优雅停机
---

你好，我是小 G。今天咱们来给一家外卖店做个接单开关。老板关掉开关后，顾客再下单，接口就要拒绝这笔订单，返回 503。

你让 AI 写了个 Gin 中间件，又让它补了个测试。关掉开关，请求 `POST /orders`，返回 503，测试通过。

**这时候去数据库里查，有没有可能多了一笔订单？**

咱们就从这道题开始。这篇文章整理了 **22 道 Go 后端开发面试题**，涉及 Gin、HTTP、数据库、依赖管理、测试和线上排查。示例使用 Go 1.26.4、Gin v1.11.0 和 GORM v1.31.1，省略了包名和导入语句。

## Gin 框架

### Gin 中间件里已经 return 了，为什么还会执行后面的处理函数？

先看开头那个中间件。为了方便测试，这里注册路由时就把开关的值传进来，实际需要动态切换时，可以在处理请求时读取店铺的接单状态。

```go
func orderGate(open bool) gin.HandlerFunc {
    return func(c *gin.Context) {
        if !open {
            c.JSON(http.StatusServiceUnavailable, gin.H{"msg": "暂停接单"})
            return
        }
        c.Next()
    }
}
```

假如你是面试官，只看到了测试返回的 503，还想让对方验证什么？

我会让他在下单函数里加个计数器。下面这个测试可以直接放在同一个包的 `_test.go` 文件里，先不用连数据库。

```go
func TestOrderGate(t *testing.T) {
    calls := 0
    r := gin.New()
    r.POST("/orders", orderGate(false), func(c *gin.Context) {
        calls++
        c.Status(http.StatusCreated)
    })

    w := httptest.NewRecorder()
    req := httptest.NewRequest(http.MethodPost, "/orders", nil)
    r.ServeHTTP(w, req)

    if w.Code != http.StatusServiceUnavailable || calls != 0 {
        t.Fatalf("status=%d, calls=%d", w.Code, calls)
    }
}
```

运行结果是 `status=503, calls=1`。**下单函数执行了一次，只是响应状态码已经写出去了，后面再改成 201 也没用。**

问题出在哪儿呢？Gin 会把匹配到的中间件和处理函数组成一条调用链。看一下 Gin 的 [handleHTTPRequest](https://github.com/gin-gonic/gin/blob/v1.11.0/gin.go) 方法就知道了，匹配到路由后，Gin 自己就调用了一次 `c.Next()`。这个方法会循环执行调用链里剩下的函数。

`return` 退出了当前中间件，外层循环还会继续。把 `if !open` 里面的代码换成下面这两行，测试就能通过了。

```go
c.AbortWithStatusJSON(http.StatusServiceUnavailable, gin.H{"msg": "暂停接单"})
return
```

![同样返回 503，只用 c.JSON 时下单函数执行了 1 次，改用 c.AbortWithStatusJSON 后执行了 0 次](./images/gin-abort.svg)

两次请求的状态码都是 503，变的是 `calls`。如果像开头那样只检查状态码，两种写法都能通过测试。

**[`c.Abort()`](https://pkg.go.dev/github.com/gin-gonic/gin#Context.Abort) 阻止后续处理函数执行，`return` 负责结束当前函数。** 只调用 `Abort`，写在它后面的代码照样会执行。`AbortWithStatusJSON` 顺便把状态码和 JSON 响应也写好了。

### c.Next() 有什么用？多个中间件按什么顺序执行？

既然 Gin 自己会执行后面的函数，为什么写中间件时还经常要调一次 `c.Next()`？

假设要统计下单接口的耗时，得在下单之前记下开始时间，等下单结束再算一次时间差。

```go
func accessLog(c *gin.Context) {
    start := time.Now()
    c.Next()
    log.Printf("%s %d %s", c.FullPath(), c.Writer.Status(), time.Since(start))
}
```

按 `accessLog`、`orderGate`、下单函数的顺序注册。正常接单时，`accessLog` 调用 `c.Next()`，等后面的中间件和下单函数都执行完，再回来打印日志。

**暂停接单时，`orderGate` 已经调用了 `AbortWithStatusJSON`，这条日志还会打印吗？**

![accessLog 先于 orderGate 执行，正常下单记下 201，暂停接单跳过下单函数后仍记下 503](./images/gin-next.svg)

会。`Abort` 跳过了下单函数，已经执行到 `c.Next()` 的 `accessLog` 还会接着往下走，记下这次的 503。如果把 `accessLog` 注册在 `orderGate` 后面，被拒绝的请求就记不到了。

### Gin 的路由是怎么匹配的？和 net/http 有什么关系？

`gin.New()` 返回的 `*gin.Engine` 实现了标准库的 `http.Handler` 接口。把它赋给 `http.Server` 的 `Handler` 字段，标准库就会把收到的请求交给 Gin 的 [`ServeHTTP`](https://github.com/gin-gonic/gin/blob/v1.11.0/gin.go#L637-L646) 方法处理。注意这里的星号，`ServeHTTP` 的接收者是指针，`gin.Engine` 值本身没有实现这个接口。

Gin 按 HTTP 方法分别维护[路由树](https://gin-gonic.com/en/docs/routing/)，用压缩前缀树（Radix Tree）组织路径。举个例子，注册下面三条路由。

| 路由                 | 用途         |
| -------------------- | ------------ |
| `GET /orders/export` | 导出订单     |
| `GET /orders/:id`    | 查询订单详情 |
| `DELETE /orders/:id` | 删除订单     |

收到 `GET /orders/42?detail=true`，Gin 先找 GET 对应的树。前两条路由共用前缀 `/orders/`，接下来的 `42` 匹配到了参数 `:id`。

![路径中的 42 匹配 GET 路由树的 :id 分支，查询参数 detail=true 不参与路径匹配](https://oss.javaguide.cn/github/javaguide/go/gin-route-tree.webp)

在处理函数里，用 `c.Param("id")` 取到的是 `"42"`。问号后面的 `detail=true` 不参与路径匹配，用 `c.Query("detail")` 可以取到 `"true"`。

**如果请求的是 `GET /orders/export`，会把 export 当成订单号吗？** 这里会优先匹配静态路径，执行导出函数。上面记录日志用的 `c.FullPath()` 返回的是匹配到的路由模板。用它统计各接口耗时，查 42 号和 43 号订单都会算到 `/orders/:id` 下面。

### BindJSON 和 ShouldBindJSON 有什么区别？

两者都能把 JSON 请求体绑定到 Go 变量上。区别主要在[绑定失败时怎么处理](https://gin-gonic.com/en/docs/binding/binding-and-validation/)。

- `BindJSON` 绑定失败时会中止后续处理，并直接写入错误状态码。JSON 格式有误或参数校验失败通常是 400。如果用 `http.MaxBytesReader` 限制了请求体大小，解码时返回了 `*http.MaxBytesError`，[Gin v1.11.0](https://github.com/gin-gonic/gin/blob/v1.11.0/context.go#L790-L804) 会写入 413。此时再想改成 422 就晚了。
- `ShouldBindJSON` 把错误返回给调用方，适合自己统一处理错误码和响应格式。

举个容易出错的例子。商家切换接单状态时，前端必须传 `open`，传 `true` 表示接单，传 `false` 表示暂停接单。下面这个字段定义有问题吗？

```go
type Settings struct {
    Open bool `json:"open" binding:"required"`
}
```

用 `{"open":false}` 请求一下就知道了，校验过不了。对于 `bool` 类型，`false` 是零值，通不过这里的 `required` 校验。

把字段类型换成 `*bool`，标签不变。每次请求都用一个新的 `Settings` 变量接收数据，就可以区分下面几种情况了。

| 请求体                  | Open 的值         | 校验结果 |
| ----------------------- | ----------------- | -------- |
| `{}` 或 `{"open":null}` | nil               | 失败     |
| `{"open":false}`        | 指向 false 的指针 | 通过     |
| `{"open":true}`         | 指向 true 的指针  | 通过     |

请求参数校验通过后，把这个 `false` 交给 GORM 更新还有一个坑，后面会讲到。

### 能把 gin.Context 直接传给 goroutine 吗？

别把原来的 `*gin.Context` 直接交给异步任务。处理请求的 goroutine 可能还在修改它，等请求处理完，Gin 又会把它放回对象池，下一个请求可能复用这个对象。

发一条异步访问日志，只需要订单号和请求 ID，提前把这两个字符串取出来传进去就行。确实需要读取 Gin 上下文中的其他信息，可以按 [Gin 官方示例](https://gin-gonic.com/en/docs/middleware/goroutines-inside-a-middleware/)在启动 goroutine **之前**调用 `c.Copy()`，把副本当作只读数据。[Gin 会复制 `Keys` 这个 map](https://github.com/gin-gonic/gin/blob/v1.11.0/context.go#L119-L144)，但如果某个值本身是指针或 map，它指向的数据仍可能被共享。

**用了 `c.Copy()`，就能在请求结束后继续用原来的请求上下文查数据库吗？** 不能指望它还有效。副本和原对象共用同一个 `Request`。对于 `http.Server` 收到的请求，最外层的 `ServeHTTP` 返回时，标准库会取消[请求上下文](https://pkg.go.dev/net/http#Request.Context)。开头的测试直接调用了 Gin 的 `ServeHTTP`，没经过 `http.Server`，不会自动触发这一步。

必须可靠执行的任务，比如下单成功后发放积分，还要考虑进程重启和任务重试，单独起一个 goroutine 解决不了这些问题。

## net/http

### http.Client.Do 返回的 err 为 nil，说明请求成功了吗？

假如库存服务返回 503，`client.Do(req)` 完全可能返回 `err == nil`。只要正常拿到了 HTTP 响应，[非 2xx 状态码本身不会导致 Do 返回错误](https://pkg.go.dev/net/http#Client.Do)。

假设库存接口约定，正常时返回 200，响应体只有一行十进制的库存数量。下面的函数还限制了响应体大小，避免下游意外返回一个很大的页面。

```go
func getStock(ctx context.Context, client *http.Client, url string) (int, error) {
    req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
    if err != nil {
        return 0, err
    }
    resp, err := client.Do(req)
    if err != nil {
        return 0, err
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        return 0, fmt.Errorf("库存服务返回 %d", resp.StatusCode)
    }
    data, err := io.ReadAll(io.LimitReader(resp.Body, 65))
    if err != nil {
        return 0, err
    }
    if len(data) > 64 {
        return 0, errors.New("库存响应过长")
    }
    return strconv.Atoi(strings.TrimSpace(string(data)))
}
```

**最多接收 64 字节，为什么要多读一个字节？** 假设两个响应体的前 64 个字节完全一样，一个刚好 64 字节，另一个有 65 字节。把 `LimitReader` 的上限设成 64，读出来的内容就没区别了。

![只读前 64 字节无法区分两个响应体，读到第 65 字节就能确认超长](./images/response-byte-limit.svg)

只要读到了第 65 个字节，就能确认响应体超长。反过来，读到 64 个字节就停了，还得先检查 `io.ReadAll` 有没有报错。下游可能已经返回了 200，响应体却只发了一半就断开了连接。

### 为什么要复用 http.Client？关掉响应体就一定能复用连接吗？

管理连接池的是 [`http.Transport`](https://pkg.go.dev/net/http#Transport)。`Client` 和 `Transport` 都可以被多个 goroutine 并发使用，通常在初始化时配置好，后续复用。

**每次都写 `client := &http.Client{}`，就一定会新建 TCP 连接吗？**

也不一定。`Transport` 字段为 nil 时，客户端使用共享的 `http.DefaultTransport`。如果每次请求都创建一个新的 `&http.Transport{}`，这些连接池才是分开的。

![两个 Client 使用 DefaultTransport 时共用连接池，各自创建 Transport 时连接池相互独立](https://oss.javaguide.cn/github/javaguide/go/http-transport-pools.webp)

**共用一个连接池，下次请求就能用上刚才那条连接吗？** 以 HTTP/1.1 为例，上一次的响应体还有一半没读，怎么区分哪些字节是上次留下来的呢？所以想复用连接，一般要把响应体读到 EOF，再关闭它。即使做到了这两点，服务端也可能主动关闭连接。

上面的 `getStock` 遇到 503 直接返回，只关闭响应体，可能放弃这条连接的复用。错误页大小未知时，没必要为了保住一条连接把几百 MB 的内容全读完。

### http.Client 的 Timeout 包含读取响应体的时间吗？

**包含。** [`http.Client.Timeout`](https://pkg.go.dev/net/http#Client) 限制的是整次请求的时间，包括建立连接、跟随重定向、读取响应体等。即便 `Do` 已经返回，超时后继续读 `resp.Body` 也可能报错。

如果要单独限制某个阶段，可以配置 `Transport`。下面几个参数的含义容易混淆。

| 参数                    | 限制的时间                                 |
| ----------------------- | ------------------------------------------ |
| `net.Dialer.Timeout`    | 使用该 Dialer 建立新连接的时间             |
| `TLSHandshakeTimeout`   | TLS 握手时间                               |
| `ResponseHeaderTimeout` | 写完请求（包括请求体）后，等待响应头的时间 |
| `IdleConnTimeout`       | 空闲连接在连接池中保留的时间               |

假设下游花了 50 ms 就返回响应头，接下来每隔两秒才发一个字节。把 `ResponseHeaderTimeout` 设置成一秒能解决问题吗？不能，等待响应头的阶段早就过去了。

`http.Client{}` 的 `Timeout` 默认为 0，表示客户端没有设置总超时。用 `http.Get` 也要注意这一点。对于需要长时间读取的流式接口，还要考虑正常的流会持续多久。

### 接口只允许耗时 800 ms，调用三个下游，超时时间怎么设置？

一个商品详情接口要查商品、价格和库存。假设前面查商品花了 300 ms，剩下的价格和库存查询可以并行。现在分别给这两个请求设置 800 ms 超时，整个接口还能保证在 800 ms 内返回吗？

很可能不行。后两个请求最晚可能要等到第 1100 ms 才超时。

假设还要给拼装和写回响应预留 100 ms，三个下游最晚都得在第 700 ms 前返回。这个时间得从商品详情接口收到请求时算起。

![查商品用掉 300 ms，价格和库存并行查询，共用剩下的 400 ms，最后预留 100 ms 写回响应](./images/timeout-budget.svg)

查完商品还剩约 400 ms。价格和库存可以同时查，两边都能用这 400 ms，不用再平分成两份。

在入口用 `context.WithTimeout` 设置好截止时间，把同一个 `ctx` 传给三个查询函数。下面只演示库存查询这一路。

```go
func stockHandler(client *http.Client, url string) http.HandlerFunc {
    return func(w http.ResponseWriter, r *http.Request) {
        ctx, cancel := context.WithTimeout(r.Context(), 700*time.Millisecond)
        defer cancel()

        stock, err := getStock(ctx, client, url)
        if errors.Is(err, context.DeadlineExceeded) {
            http.Error(w, "库存查询超时", http.StatusGatewayTimeout)
            return
        }
        if err != nil {
            http.Error(w, "库存查询失败", http.StatusBadGateway)
            return
        }
        fmt.Fprint(w, stock)
    }
}
```

前面的 `getStock` 用 [`http.NewRequestWithContext`](https://pkg.go.dev/net/http#NewRequestWithContext) 把 `ctx` 传给了 HTTP 请求。换成 `client.Get(url)`，刚才设置的截止时间就约束不了这次调用了。如果中间件已经给 `r.Context()` 设置了更早的截止时间，仍然以更早的为准。

**所有超时都会走到上面的 504 分支吗？** 不一定。假设请求还剩 400 ms，但 TLS 握手只允许等 100 ms。握手先超时时，Go 1.26.4 标准库返回的错误不匹配 `context.DeadlineExceeded`，这段代码会返回 502。如果也想把这类超时归为 504，可以用 `errors.As` 取出 `net.Error`，再检查它的 `Timeout()` 方法是否返回 `true`。

**下游也能读到这个 700 ms 的截止时间吗？** 标准库不会自动把 Go 上下文里的截止时间写进 HTTP 请求头。下游要知道还剩多长时间，两边得事先约定怎么传递这个信息。即使本地已经停止等待，下游也有可能提交了事务。对于下单这类写操作，超时后能不能重试，还要看[接口是否支持幂等](../high-availability/idempotency.md)。

### 服务端配置了 WriteTimeout，执行时间过长的处理函数会停下来吗？

不会。[`http.Server`](https://pkg.go.dev/net/http#Server) 的这几个超时参数主要约束网络读写。

- `ReadHeaderTimeout` 限制读取请求头的时间。
- `ReadTimeout` 限制读取整个请求的时间，包括请求体。
- `WriteTimeout` 限制写响应的时间。以普通 HTTP/1.1 请求为例，读完请求头后就会设置写截止时间，业务处理也会消耗这段时间。
- `IdleTimeout` 限制长连接等待下一个请求的时间。

假设 `WriteTimeout` 设为两秒，从读完请求头开始计时，下单函数到了第三秒才提交事务。

![HTTP/1.1 的写截止时间在第 2 秒到期，下单函数仍可在第 3 秒提交事务](./images/write-timeout.svg)

这时客户端可能没收到响应，数据库里却已经有订单了。**`WriteTimeout` 不会给 `r.Context()` 自动设置两秒的截止时间。** 要限制业务等待时间，可以像上面的库存查询一样，用 `context.WithTimeout` 从 `r.Context()` 派生一个带超时的上下文，传给支持取消的数据库查询和 HTTP 调用。

## 数据库操作

### sql.Open 会立即建立数据库连接吗？每次请求都要调用一次吗？

`sql.Open` 返回的 `*sql.DB` 管理着一个[数据库连接池](https://go.dev/doc/database/manage-connections)，可以被多个 goroutine 共享。通常应用启动时创建，退出时关闭。每次请求都调用一次 `sql.Open`，就可能创建很多个连接池。

**`sql.Open` 没报错，能说明数据库的地址、用户名和密码都正确吗？** 不能。它可能只检查了参数，还没有真正建立连接。需要在启动时确认数据库是否可用，可以用带超时的 `db.PingContext(ctx)`。

面试官问连接池怎么配置，除了最大连接数，下面几个参数也要分清。

| 方法                 | 作用                                       |
| -------------------- | ------------------------------------------ |
| `SetMaxOpenConns`    | 限制打开的连接总数，包括正在使用的和空闲的 |
| `SetMaxIdleConns`    | 限制最多保留多少条空闲连接                 |
| `SetConnMaxIdleTime` | 限制连接空闲的时长                         |
| `SetConnMaxLifetime` | 限制连接可被复用的最长时间                 |

假设数据库能给订单服务分配 200 条连接，服务部署了 10 个实例，每个实例只有一个连接池。每个池子把上限设为 20 条，10 个池子都开满时，刚好把额度用完。滚动发布时，新实例已经启动，旧实例还没退出，连接数就可能超出预期。配置时得把这个余量也算进去。

### 导入数据库驱动为什么要写下划线？init 函数什么时候执行？

用 `database/sql` 连接 MySQL 时，经常能看到一行 `import _ "github.com/go-sql-driver/mysql"`。整个文件里都没用过 `mysql.`，这行能删吗？

假设程序里只有这一处导入了驱动，删掉后再调用 `sql.Open("mysql", dsn)`，就会报 `sql: unknown driver "mysql" (forgotten import?)`。连数据库的地址和密码都还没用上，怎么就报错了？

`sql.Open` 得先拿第一个参数 `"mysql"` 去找驱动。[MySQL 驱动的 `init` 函数](https://github.com/go-sql-driver/mysql/blob/v1.9.3/driver.go#L84-L89)会调用 [`sql.Register`](https://pkg.go.dev/database/sql#Register)，默认用这个名字注册驱动。

![导入 MySQL 驱动后，init 调用 sql.Register 注册 mysql，sql.Open 才能按名称找到驱动](https://oss.javaguide.cn/github/javaguide/go/mysql-driver-register.webp)

咱们只需要导入这个包时完成驱动注册，当前文件里用不到它导出的名字，所以写成 `import _`。如果业务里还要用 `mysql.Config` 构造连接参数，正常导入就行，`init` 照样会执行。

**两个包都导入了这个驱动，`init` 会执行两次吗？** 不会。按照 Go 的[包初始化规则](https://go.dev/ref/spec#Package_initialization)，依赖包先于导入它的包完成初始化，同一个包只初始化一次。包内先按依赖关系初始化包级变量，再依次调用各个 `init` 函数。所有包初始化完成后，才会调用 `main` 包的 `main` 函数。

### SQL 只执行了 5 ms，为什么 Go 里查一次数据库要 500 ms？

从调用 `db.QueryContext` 到读完结果，中间还要从池里取连接、收发数据、把结果读到 Go 变量里。数据库记录的 SQL 执行时间只占其中一部分。

举个例子，连接池上限（`MaxOpenConnections`）是 20。咱们隔一分钟取两次 [`db.Stats()`](https://pkg.go.dev/database/sql#DBStats)，假设拿到下面这组数据。

![连接池从空闲 2 条变成全部占用，一分钟里累计等待时长增加 40 秒，等待次数增加 100 次](./images/db-pool-wait.svg)

10 点整有 18 条连接在使用（`InUse`），还空闲 2 条（`Idle`）。一分钟后 20 条都在使用，第 21 个请求就得等了。光看这两个时刻的连接数，没法知道这一分钟里一共等了多久。

再看右边两个累计值。`WaitDuration` 增加了 40 秒，`WaitCount` 增加了 100 次，平均每次等待约 **400 ms**。

**刚才那次耗时 500 ms 的查询，光等连接就用了 400 ms 吗？** 不能这么算。这是整个连接池的统计，跨越采样时间的等待也会影响计算。想定位具体请求，可以给获取连接、执行查询、读取结果分别计时。比如在排查时用 `db.Conn(ctx)` 单独测获取连接的耗时，后续用拿到的 `conn` 查询，用完调用 `conn.Close()` 归还连接。

如果等待数持续上涨，先看看慢查询、长事务和没关掉的结果集。直接把连接上限翻倍，可能只是让更多请求一起到数据库里排队。

### QueryRowContext 和 QueryContext 有什么区别？为什么要检查 rows.Err()？

只需要一条记录时，可以用 `QueryRowContext`。它返回一个 `*sql.Row`，通常直接在 `Scan` 时检查错误。如果查到了多条记录，`Scan` 只取第一条，不能用这种写法保证数据唯一。

**[`row.Err()`](https://pkg.go.dev/database/sql#Row.Err) 返回 nil，能说明查到了记录吗？** 不能。它可以在 `Scan` 前告诉你查询本身有没有出错，比如表不存在。查询成功但没有匹配记录时，`row.Err()` 仍然是 nil，调用 `Scan` 才会得到 `sql.ErrNoRows`。

查多条记录用 `QueryContext`。假设要查一家店所有待处理的订单号。

```go
func pendingIDs(ctx context.Context, db *sql.DB, shopID int64) ([]int64, error) {
    rows, err := db.QueryContext(ctx,
        "SELECT id FROM orders WHERE shop_id = ? AND status = ? ORDER BY id",
        shopID, "pending")
    if err != nil {
        return nil, err
    }
    defer rows.Close()

    ids := make([]int64, 0)
    for rows.Next() {
        var id int64
        if err := rows.Scan(&id); err != nil {
            return nil, err
        }
        ids = append(ids, id)
    }
    if err := rows.Err(); err != nil {
        return nil, err
    }
    return ids, nil
}
```

假设有 100 个待处理的订单。正常读完 100 行，和读完 20 行后连接断了，下一次调用 [`rows.Next()`](https://pkg.go.dev/database/sql#Rows.Next) 都会返回 `false`。

![正常读完时 rows.Err() 为 nil，断线时返回错误，pendingIDs 会丢弃不完整的订单号列表](./images/rows-iteration.svg)

**循环结束了，订单号不一定读全了。** 如果省掉循环后的 `rows.Err()` 检查，直接返回 `ids, nil`，调用方就可能把这 20 个订单当成全部订单去处理。

正常遍历到最后一个结果集的末尾，`Rows` 会自动关闭。这里仍然写了 `defer rows.Close()`，是因为 `Scan` 出错时可能提前返回。

### Go 里怎么使用事务？事务里混着用 db 和 tx 有什么问题？

假设商家暂停接单，除了更新店铺状态，还要写一条操作记录。两步要么一起成功，要么一起失败。下面假设店铺原本正在接单，SQL 使用 SQLite 和 MySQL 支持的 `?` 占位符。

```go
func pauseShop(ctx context.Context, db *sql.DB, id int64) error {
    tx, err := db.BeginTx(ctx, nil)
    if err != nil {
        return err
    }
    defer tx.Rollback()

    result, err := tx.ExecContext(ctx,
        "UPDATE shops SET open = ? WHERE id = ? AND open = ?", false, id, true)
    if err != nil {
        return err
    }
    n, err := result.RowsAffected()
    if err != nil {
        return err
    }
    if n != 1 {
        return errors.New("店铺不存在或已经暂停接单")
    }
    _, err = tx.ExecContext(ctx,
        "INSERT INTO shop_logs (shop_id, action) VALUES (?, ?)", id, "pause")
    if err != nil {
        return err
    }
    return tx.Commit()
}
```

[`sql.Tx`](https://go.dev/doc/database/execute-transactions) 在整个事务期间占用同一条连接。中途出错，返回时会执行 `Rollback`。如果 `Commit` 已经成功，后续的 `Rollback` 不会撤销提交的修改。

**如果把第二个 `tx.ExecContext` 写成 `db.ExecContext` 呢？** 写操作记录的 SQL 就跑到了当前事务之外。咱们再用 `db.SetMaxOpenConns(1)` 把连接数限制为 1，程序还能执行到最后一行的 `tx.Commit()` 吗？

![tx 占着唯一的连接，db.ExecContext 等连接，pauseShop 又在等 db.ExecContext 返回](https://oss.javaguide.cn/github/javaguide/go/one-connection.webp)

`BeginTx` 已经拿走了唯一的连接，`db.ExecContext` 还要再拿一条。它不返回，`pauseShop` 就走不到 `Commit`，也执行不了推迟到函数返回时的 `Rollback`。如果没有超时或其他取消操作，这里就可能一直等下去。

即使把上限调成 2，顺利写入了操作记录，也还有个问题。万一更新店铺状态的事务回滚了，另一条连接写进去的操作记录可不会跟着回滚。

### GORM 更新成功了，为什么数据库里的 true 没改成 false？

还记得前面那个接单开关吗？前端传了 `{"open":false}`，Gin 也成功解析出了 `false`。假设店铺表只有 `id` 和 `open` 两列，1 号店目前正在接单。

```go
type Shop struct {
    ID   int64
    Open bool
}

func updateShop(db *gorm.DB) error {
    return db.Model(&Shop{}).Where("id = ?", 1).
        Updates(Shop{Open: false}).Error
}
```

用 GORM 的传统 API 调用 [`Updates`](https://gorm.io/docs/update.html) 时，如果传入结构体，默认只更新非零值字段。`false` 被跳过了，剩下的 `ID` 也是零值，最后就没有需要更新的字段了。

下面三种写法都用同一个模型，分别在 SQLite 中把 1 号店初始化为接单状态，再执行一次更新。

| 更新方式                                    | Error | RowsAffected | 重新查到的 open |
| ------------------------------------------- | ----- | -----------: | --------------- |
| `Updates(Shop{Open: false})`                | nil   |            0 | true            |
| `Select("Open").Updates(Shop{Open: false})` | nil   |            1 | false           |
| `Updates(map[string]any{"open": false})`    | nil   |            1 | false           |

只改一个字段，直接用 `Update("open", false)` 也可以。使用 map 更新多个字段时，在服务端明确列出允许修改的字段，别把请求里的所有键值直接交给 GORM。

**`RowsAffected == 0` 一定代表记录不存在吗？** 这个例子就能说明问题。还要结合实际生成的 SQL、更新条件以及数据库驱动对受影响行数的定义来判断。

## Go Modules 和测试

### go.mod 和 go.sum 有什么区别？同一个依赖有多个版本怎么办？

`go.mod` 描述当前模块的路径、Go 版本要求和依赖关系等信息。`go.sum` 记录模块内容和模块 `go.mod` 文件的校验值，用来验证下载的依赖。两个文件都应该随项目一起提交。

假设订单服务依赖 A 和 B，A 要求模块 C 至少是 v1.2.0，B 要求 C 至少是 v1.5.0。仓库里还有个更新的 v1.8.0，构建时会选哪个？

![模块 C 的 v1.2.0 满足不了 B，v1.5.0 已经同时满足 A 和 B，无需升级到 v1.8.0](./images/module-selection.svg)

如果没有其他约束，Go 会选 **v1.5.0**。这就是[最小版本选择（MVS）](https://go.dev/ref/mod#minimal-version-selection)里“最小”的含义。对于同一模块路径，把依赖图中要求的最低版本放到一起，取其中最高的那个，就能同时满足这些要求。

**`go.sum` 里同时出现了 C 的两个版本，说明最终程序用了两份吗？** 不能这么判断。解析依赖关系时可能读取过多个版本的 `go.mod`。在项目目录里可以用下面几条命令核对。

```bash
go list -m all
go mod graph
go mod why -m github.com/gin-gonic/gin
```

第一条查看选中的模块版本，第二条查看模块之间的依赖关系，第三条用 Gin 举例，查看项目为什么依赖这个模块。增删依赖后执行 `go mod tidy`，可以补齐缺失的依赖，移除不再需要的依赖。

### 怎么用 httptest 测试 HTTP 接口？什么时候需要启动一个服务？

开头的测试用 [`httptest.NewRecorder`](https://pkg.go.dev/net/http/httptest#NewRecorder) 记录处理函数写入的状态码、响应头和响应体。直接调用 `ServeHTTP` 就能验证 Gin 的路由匹配、中间件是否拦截请求，以及下单函数有没有执行，整个过程不需要监听端口。

如果要测试前面的 `getStock`，还要验证客户端收到 503、空响应或者格式错误的库存时怎么处理。用 [`httptest.NewServer`](https://pkg.go.dev/net/http/httptest#NewServer) 可以在本机临时启动一个 HTTP 服务，让真正的客户端去请求它。

```go
func TestGetStock(t *testing.T) {
    cases := []struct {
        name    string
        status  int
        body    string
        want    int
        wantErr bool
    }{
        {"有货", 200, "12", 12, false},
        {"售罄", 200, "0", 0, false},
        {"刚好 64 字节", 200, strings.Repeat("0", 63) + "1", 1, false},
        {"超出 1 字节", 200, strings.Repeat("0", 64) + "1", 0, true},
        {"响应为空", 200, "", 0, true},
        {"格式错误", 200, "unknown", 0, true},
        {"服务不可用", 503, "0", 0, true},
    }
    for _, tc := range cases {
        t.Run(tc.name, func(t *testing.T) {
            srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
                w.WriteHeader(tc.status)
                fmt.Fprint(w, tc.body)
            }))
            defer srv.Close()

            got, err := getStock(t.Context(), srv.Client(), srv.URL)
            if (err != nil) != tc.wantErr || got != tc.want {
                t.Fatalf("got=%d, err=%v", got, err)
            }
        })
    }
}
```

这就是 Go 中常用的**表驱动测试**。注意中间两组数据，给数字 1 补上前导零，刚好凑成 64 和 65 字节。如果误把 `io.LimitReader` 的上限写成 64，65 字节的响应就只剩下前面的 64 个 0，函数会把超长响应当成库存为 0。

**为什么最后一组数据让下游故意返回一个合法的数字 `"0"`？**

如果响应体用的是 `"服务不可用"`，哪怕把 `getStock` 里判断状态码的代码删掉，`strconv.Atoi` 也会报错，测试照样能通过。改用 `"0"`，漏掉状态码检查的代码就会把库存服务故障当作商品售罄。

## 性能排查与服务发布

### Go 服务 CPU 使用率过高，怎么用 pprof 排查？

先找出 CPU 使用率高的实例，确认是哪个时间段、哪些接口的流量或耗时发生了变化。如果高峰还在，采一段 CPU profile，看看 CPU 时间主要花在哪些函数上。

假设服务已经在仅供本机访问的 `127.0.0.1:6060` 上单独开启了 [`net/http/pprof`](https://pkg.go.dev/net/http/pprof)，下面的命令采集 30 秒数据。

```bash
go tool pprof 'http://127.0.0.1:6060/debug/pprof/profile?seconds=30'
```

进入交互界面后，可以先输入 `top`，再输入 `top -cum`，对比两列数据。

- **flat** 统计采样时直接落在这个函数里的 CPU 时间。
- **cum** 还包括它调用的其他函数消耗的 CPU 时间。

假设订单导出函数的 `flat` 只有 10 ms，`cum` 却有 100 ms。另外 90 ms 花在哪儿了？

![订单导出函数自身占 10 ms，加上 JSON 编码的 60 ms 和压缩的 30 ms，cum 为 100 ms](./images/pprof-flat-cum.svg)

顺着调用关系往下看，JSON 编码占了 60 ms，压缩占了 30 ms。这个例子里，我会先查 JSON 编码，用 `list 函数名` 看看[哪些代码行消耗了 CPU](https://go.dev/blog/pprof)。

**如果接口响应很慢，CPU 却很空闲呢？** 比如，请求在连接池里等了几百毫秒才拿到连接，这段等待在 CPU profile 里并不显眼。可以对照 goroutine 的调用栈、连接池的等待指标和请求链路，看看请求到底卡在哪儿。

### Go 服务内存一直涨，怎么看是分配太多还是对象没释放？

```bash
go tool pprof -inuse_space 'http://127.0.0.1:6060/debug/pprof/heap'
go tool pprof -alloc_space 'http://127.0.0.1:6060/debug/pprof/allocs'
```

[`inuse_space` 和 `alloc_space`](https://pkg.go.dev/runtime/pprof#hdr-Heap_profile) 都根据采样估算字节数，前者看仍然存活的堆对象占了多少空间，后者看累计分配量，已经被回收的也算在里面。heap profile 通常反映最近一次 GC 完成时的情况，刚分配的对象不一定已经计入。

假设每秒处理 100 个导出请求，每次分配 1 MB 临时缓冲区。持续一分钟，光这部分就累计分配了约 6 GB。如果缓冲区用完就可以被回收，当前存活的对象占用可能远小于 6 GB。**累计分配量一直涨，不能据此判断发生了内存泄漏。**

如果流量已经稳定，经过多轮 GC 后，存活堆的大小仍在持续增长，可以隔一段时间再采一份 heap profile，对比哪些分配点对应的存活对象越来越多。比如[切片只保留了文件头](./go-basic-questions.md#为什么只保留几十个字节-却可能占用几-mb-的内存)，底层数组却一直被缓存引用。pprof 可以帮你找到分配数组的位置，至于谁还持有这个数组，要接着查它被传给了哪些对象、缓存有没有淘汰机制。

### goroutine 数量一直涨，怎么判断有没有泄漏？

假设平时服务里有 200 个 goroutine，压测时涨到了 2000 个，能断定发生了泄漏吗？

先看压测结束后，等在途请求都处理完了，数量能不能降下来。要是每压一轮就多出几百个，先后采集几次 [goroutine 的调用栈](https://pkg.go.dev/runtime/pprof#Profile.WriteTo)，看看增加的这批 goroutine 都停在了哪里。

沿用前面仅供本机访问的 pprof 服务。下面两个命令分别用来查看相同调用栈的数量和每个 goroutine 的等待状态。

```bash
go tool pprof -traces 'http://127.0.0.1:6060/debug/pprof/goroutine'
curl -sS 'http://127.0.0.1:6060/debug/pprof/goroutine?debug=2'
```

拿并发篇的[两个副本查价格](./go-concurrency-questions.md#什么是-goroutine-泄漏-只取第一个查询结果-另一个-goroutine-怎么办)举例。假设每次查询都能完成，两个 goroutine 直接往无缓冲的 `out` 发送结果，调用方只收一次就返回。连续请求 100 次，就会留下 100 个 goroutine。

我把查询简化成直接返回 99，跑了 100 次。第一份输出里，包含 `runtime.chansend` 和 `main.first.func1` 的调用栈对应的计数正好是 100。再看第二份输出，能找到 100 个处于 `[chan send]` 状态的 goroutine，顺着文件名和行号就能找到卡住的发送语句。

**看到很多 goroutine 卡在同一行，就是泄漏吗？** 协程池里等任务的 8 个 goroutine 也可能长期停在同一行。区别在于，有新任务时它们还能继续工作。查价格的例子里，每个请求都有自己的 `out`，请求结束后已经没人会再接收这些结果了。

### Go 服务如何实现优雅停机？调用 Shutdown 后能马上退出吗？

假设正在发布新版本，旧实例还有一笔订单没处理完。直接结束进程，这个请求就可能中断。

对于标准库的 HTTP 服务，可以用 [`signal.NotifyContext`](https://pkg.go.dev/os/signal#NotifyContext) 监听退出信号，在收到信号后调用 [`srv.Shutdown`](https://pkg.go.dev/net/http#Server.Shutdown)。它会关闭监听器和空闲连接，再等待活跃连接变为空闲并关闭。

```go
func run(srv *http.Server) error {
    ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
    defer stop()

    errCh := make(chan error, 1)
    go func() {
        errCh <- srv.ListenAndServe()
    }()

    select {
    case err := <-errCh:
        return err
    case <-ctx.Done():
        stop()
    }

    timeout, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()
    return srv.Shutdown(timeout)
}
```

假设收到 `SIGTERM` 时，那笔订单还在处理中。主 goroutine 调用 `Shutdown` 后，最多等 10 秒。

![Shutdown 关闭监听器后等待已有请求完成，等满 10 秒超时返回时，下单请求仍可能在执行](https://oss.javaguide.cn/github/javaguide/go/shutdown-flow.webp)

**为什么不用刚才的 `ctx` 创建 10 秒的超时上下文？** 收到退出信号后，`ctx` 已经取消了。从它派生的上下文也会立刻取消，根本等不了 10 秒。

**为什么让主 goroutine 等待 `Shutdown` 返回？** 一旦开始关闭，`ListenAndServe` 就会返回 `http.ErrServerClosed`，但已经接收的请求可能还在执行。如果把 `Shutdown` 扔进另一个 goroutine，主函数看到 `ListenAndServe` 返回就直接退出，那笔订单还是可能处理到一半就被中断。

**等满 10 秒，订单还没处理完呢？** `Shutdown` 会超时返回，但它不会主动取消这个请求的 `r.Context()`。下单函数可能还在写数据库，此时要由调用方决定是否用 `srv.Close()` 强制关闭连接。

对于已经被接管的 WebSocket 连接、单独启动的消息消费者和后台任务，还得分别通知它们停止，并等待它们退出。最后再关闭这些任务仍然依赖的数据库连接池。
