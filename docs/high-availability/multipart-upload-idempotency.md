---
title: 多文件上传怎么区分超时重试和再次提交？
description: 用 Spring MVC 相册上传和 PostgreSQL 双会话实验，讲解幂等键、文件清单、唯一约束，以及并发重试时如何取回首次提交的结果。
category: 高可用
icon: mdi:cloud-upload-outline
tag:
  - 接口幂等
  - Spring MVC
  - PostgreSQL
head:
  - - meta
    - name: keywords
      content: 多文件上传,接口幂等,超时重试,MultipartFile,幂等键,唯一约束,PostgreSQL,ON CONFLICT
---

用户选了两张照片，点“创建相册”。服务器已经保存成功，手机却在收到响应前断网了。网络恢复后，客户端又发了一遍请求。这时应该打开刚才的相册。

第二天，用户想给另一个社团建一个相册，又选了同样的两张照片。这时应该新建一个。

如果把文件内容的摘要直接当成[幂等键](./idempotency.md)，服务器怎么区分这两次操作？

## 一次提交需要记住什么？

用户确认创建时，客户端生成一个提交号（例如随机 UUID），把它和本次请求一起保存，在[超时重试](./timeout-and-retry.md)时沿用它。用户明确发起另一次创建时，再生成新号。连续点两次按钮也要共用第一次生成的号，等到网络层发请求时才逐次生成就晚了。

服务器用**提交号**查找上一次操作，用**输入清单**检查这次提交有没有改变。假设相册只保存照片，第一张是封面，允许重复，原文件名不展示。

假设用户 7 已经用提交号 `k1` 创建了相册 42，照片依次为 A、B。表中 A、B、C 代表三份不同的文件内容。

| 后续请求                    | 处理方式                | 原因                         |
| --------------------------- | ----------------------- | ---------------------------- |
| 用户 7，`k1`，重新上传 A、B | 返回相册 42             | 同一次操作的重试             |
| 用户 7，`k1`，上传 A、C     | 返回冲突                | 提交号相同，第二张被替换了   |
| 用户 7，`k1`，上传 B、A     | 返回冲突                | 封面变了                     |
| 用户 7，`k2`，上传 A、B     | 允许创建新相册          | 用户发起了另一次创建         |
| 用户 8，`k1`，上传 A、B     | 按用户 8 的权限独立处理 | 提交号只在各自的作用域内有效 |

在这个接口里，如果同一个提交号对应的输入变了，服务器就返回 HTTP 409。客户端收到冲突后应让用户确认修改，自动换号重试又会创建相册。

用户 ID 取自服务端认证结果。示例用一张专门的相册表，用户 ID 全局唯一。如果多个租户或操作共用一张幂等表，唯一约束还要包含租户和操作类型。每次返回已有结果前都要检查当前访问权限。

## 两个 MultipartFile 怎样才算相同？

Spring MVC 可以用 `@RequestParam("photos") List<MultipartFile> photos` 接收同名字段里的多张照片。两次请求会分别解析出文件对象。直接比较两个列表时，Java 会按位置调用元素的 `equals`，而 `MultipartFile` 接口没有规定文件内容相等时对象一定相等。

另一个容易踩的坑是对整个 HTTP 请求体求摘要。换一个 multipart 分隔符，照片没变，请求体的字节却变了。反过来，如果只取文件名和大小，把一份文件换成同名、同长度的另一份，输入清单又看不出变化。

下面用 JDK 17 和 Spring Web 为每个文件分别记录实际读到的字节数和 SHA-256 摘要。这样保留了文件边界、顺序和重复次数，两个清单就可以直接用 `equals` 比较。

```java
import java.io.*;
import java.security.*;
import java.util.*;
import org.springframework.web.multipart.MultipartFile;

final class UploadManifest {
    record Part(long bytes, String sha256) {}

    static List<Part> of(List<MultipartFile> files)
            throws IOException, NoSuchAlgorithmException {
        var result = new ArrayList<Part>();
        for (var file : files) {
            var md = MessageDigest.getInstance("SHA-256");
            try (var in = new DigestInputStream(file.getInputStream(), md)) {
                long bytes = in.transferTo(OutputStream.nullOutputStream());
                result.add(new Part(bytes, HexFormat.of().formatHex(md.digest())));
            }
        }
        return List.copyOf(result);
    }
}
```

用单字节的 A 和 B 试一试。用 Spring Test 分别构造两个 `MockMultipartFile` 对象，文件名都叫 `p.jpg`，内容都是 A，两个清单相等。只把第二次的内容改成 B，文件名和长度都没变，清单却不同。再试一下 `[A, A]` 和 `[A]`，就能发现把列表转成集合会漏掉哪种变化。

示例只演示清单计算，读到的内容直接丢弃。实际处理大文件时，先限制文件数量、单文件大小和总大小，校验文件，写入临时存储时同步计算摘要。服务端要对自己实际读到的内容做校验。临时文件要在请求结束前妥善处理，后台任务只接收可继续访问的存储标识。

如果增加了相册标题，也要把规范化后的标题写入清单。若产品允许任意调序且没有封面，可以对每个文件的记录排序后再比较，仍然要保留重复项。

## 两个请求同时到达，谁负责创建？

先查询、再插入会留下一个时间窗口。两个请求都可能查到空结果。这个例子里，相册记录本身就能保存提交号、清单和返回给用户的相册 ID，可以直接给相册表加唯一约束。

打开两个连接到同一个 PostgreSQL 数据库的会话，分别记作甲、乙。在测试库里建一张新表，建表后先提交，让两个会话都能看到它。为了方便手输，把清单里的两条文件记录简写成字符串 A、B。

```sql
CREATE TABLE album (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id bigint NOT NULL,
    submit_key text NOT NULL,
    manifest jsonb NOT NULL,
    UNIQUE (owner_id, submit_key)
);
```

**第一步，在甲中执行下面这段 SQL，暂时不要提交。** 新表上会返回 ID 1。

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;
INSERT INTO album (owner_id, submit_key, manifest)
VALUES (7, 'k1', '["A","B"]')
ON CONFLICT (owner_id, submit_key) DO NOTHING
RETURNING id;
```

**第二步，在乙中执行相同的整段 SQL。** 乙会等在 `INSERT` 上。此时回到甲执行 `COMMIT;`。乙恢复执行，`RETURNING` 却没有返回任何行。

这是正常结果。甲已经创建了相册，乙触发了唯一约束，按 `DO NOTHING` 的约定跳过了插入。`RETURNING` 只会返回本条语句实际插入或更新的行。

**第三步，在乙中另发一条查询。**

```sql
SELECT id, manifest = '["A","B"]'::jsonb AS same_input
FROM album
WHERE owner_id = 7 AND submit_key = 'k1';
COMMIT;
```

乙会读到 `1 | t`，也就是相册 1 已存在，清单一致，接口可以返回相册 1。把 `SELECT` 中参与比较的清单改成 `["A","C"]` 再查，结果变成 `1 | f`。这时就该报告冲突。

如果第二步让甲执行 `ROLLBACK;` 呢？在空表上重做实验，乙会直接插入成功，拿到自己的 ID。此时由乙写入相册照片的关联记录并提交。两条路径都要等自己的事务提交成功后，再向客户端报告成功。

## 能不能用一条 SQL 取回 ID？

很容易想到把插入和查询合在一起。插入成功就从 `added` 拿 ID，遇到冲突就从相册表里拿。这段 SQL 只用来观察 ID 的可见性，先省去清单比较。

```sql
WITH added AS (
    INSERT INTO album (owner_id, submit_key, manifest)
    VALUES (7, 'k1', '["A","B"]')
    ON CONFLICT (owner_id, submit_key) DO NOTHING
    RETURNING id
)
SELECT id FROM added
UNION ALL
SELECT id FROM album WHERE owner_id = 7 AND submit_key = 'k1';
```

在新表上让甲重复第一步，保持未提交。乙执行 `BEGIN ISOLATION LEVEL READ COMMITTED;` 后，改为运行上面这条语句。等乙阻塞后，在甲执行 `COMMIT;`。**两个分支都返回空结果**，尽管此时表里已经有一行了。接着在乙执行第三步的查询并提交，仍能读到甲刚创建的相册。

原因要从乙开始执行语句的时刻看起。

1. 乙取得语句快照时，甲还没有提交。普通的 `SELECT` 看不到甲的相册。
2. 乙尝试插入时，唯一性检查需要等待甲结束。甲提交后，乙放弃插入，`added` 也就没有行。
3. 同一条语句里的查询仍然使用原来的快照。在 `READ COMMITTED` 下，另发一条查询才能取得新的语句快照，读到甲刚刚提交的相册。

在 PostgreSQL 16.2 上，用两个连接分别重复了下面四种情况。每组做了 5 次，都先通过 `pg_blocking_pids` 确认乙在等待甲，再让甲结束事务。

| 甲的操作 | 乙的写法                   | 乙的第一条写入语句返回什么 | 乙随后单独查询 | 表中行数 |
| -------- | -------------------------- | -------------------------- | -------------- | -------- |
| 提交     | 只执行插入                 | 空                         | 甲的 ID        | 1        |
| 回滚     | 只执行插入                 | 乙的 ID                    | 乙的 ID        | 1        |
| 提交     | 插入和查询写在同一条语句里 | 空                         | 甲的 ID        | 1        |
| 回滚     | 插入和查询写在同一条语句里 | 乙的 ID                    | 乙的 ID        | 1        |

这也是并发测试里值得多写的一个断言。只检查“表里只有一个相册”，四种情况都通过。再检查“重试的客户端拿到了哪个相册 ID”，才能发现响应丢失的问题。

## 真正上线还要处理哪些边界？

- **重试窗口内删除相册。** 如果物理删除同时清掉了提交号，一次迟到的重试可能重新创建相册。可以独立保存提交记录，在约定的重试期内保留删除状态。如果插入时遇到冲突，回查却找不到记录，要检查删除状态，不能直接用新号再建一次。
- **等待超时。** 示例假设两个事务都能在超时前结束。生产环境要限制等待时间。发生锁超时或事务失败时，先回滚，再根据错误类型决定是否用原提交号有限重试。更高的隔离级别还可能需要重试整个事务。
- **文件和数据库分开存放。** 在数据库事务外完成耗时上传，在短事务内写入相册及其引用的文件标识。只有提交成功的引用才生效。清理重复请求产生的临时文件时，要确认文件没有被已提交的记录引用。数据库唯一约束无法替对象存储清理文件。

回到开头的问题。如果手机断网，重试应该带上原提交号，拿回已经创建的相册。如果用户明天再建一个相册，就给这次操作分配新号。文件清单负责发现同一个提交号下悄悄发生的变化。

## 参考资料

- [Spring MVC 对多文件字段的绑定](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/multipart-forms.html)和 [MultipartFile 的生命周期](https://docs.spring.io/spring-framework/docs/6.2.14/javadoc-api/org/springframework/web/multipart/MultipartFile.html)
- [RFC 7578 第 5.2 节，表单字段的顺序和重名字段](https://www.rfc-editor.org/rfc/rfc7578.html#section-5.2)
- [JDK 17 对 List.equals 的定义](<https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/List.html#equals(java.lang.Object)>)
- PostgreSQL 16 的 [INSERT](https://www.postgresql.org/docs/16/sql-insert.html)、[事务隔离](https://www.postgresql.org/docs/16/transaction-iso.html)和[数据修改语句与 WITH](https://www.postgresql.org/docs/16/queries-with.html#QUERIES-WITH-MODIFYING)
