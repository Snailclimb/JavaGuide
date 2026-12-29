---
title: Java NIO 核心知识总结
description: Java NIO核心知识全面总结：详解Channel通道、Buffer缓冲区、Selector选择器三大核心组件、非阻塞IO实现、零拷贝技术、与传统IO性能对比。
category: Java
tag:
  - Java IO
  - Java基础
head:
  - - meta
    - name: keywords
      content: Java NIO,Channel,Buffer,Selector,非阻塞IO,多路复用,零拷贝,NIO核心组件
---

在学习 NIO 之前，需要先了解一下计算机 I/O 模型的基础理论知识。还不了解的话，可以参考我写的这篇文章：[Java IO 模型详解](https://javaguide.cn/java/io/io-model.html)。

## NIO 简介

在传统的 Java I/O 模型（BIO）中，I/O 操作是以阻塞的方式进行的。也就是说，当一个线程执行一个 I/O 操作时，它会被阻塞直到操作完成。这种阻塞模型在处理多个并发连接时可能会导致性能瓶颈，因为需要为每个连接创建一个线程，而线程的创建和切换都是有开销的。

为了解决这个问题，在 Java1.4 版本引入了一种新的 I/O 模型 — **NIO**（New IO，也称为 Non-blocking IO）。NIO 弥补了同步阻塞 I/O 的不足，它在标准 Java 代码中提供了非阻塞、面向缓冲、基于通道的 I/O，可以使用少量的线程来处理多个连接，大大提高了 I/O 效率和并发。

下图是 BIO、NIO 和 AIO 处理客户端请求的简单对比图（关于 AIO 的介绍，可以看我写的这篇文章：[Java IO 模型详解](https://javaguide.cn/java/io/io-model.html)，不是重点，了解即可）。

![BIO、NIO 和 AIO 对比](https://oss.javaguide.cn/github/javaguide/java/nio/bio-aio-nio.png)

⚠️需要注意：使用 NIO 并不一定意味着高性能，它的性能优势主要体现在高并发和高延迟的网络环境下。当连接数较少、并发程度较低或者网络传输速度较快时，NIO 的性能并不一定优于传统的 BIO。

## NIO 核心组件

NIO 主要包括以下三个核心组件：

- **Buffer（缓冲区）**：NIO 读写数据都是通过缓冲区进行操作的。读操作的时候将 Channel 中的数据填充到 Buffer 中，而写操作时将 Buffer 中的数据写入到 Channel 中。
- **Channel（通道）**：Channel 表示到文件、套接字等实体的开放连接，根据具体接口的不同，可以支持读取、写入或两者同时支持。
- **Selector（选择器）**：允许一个线程监控多个可选择通道（`SelectableChannel`）的就绪事件，实现 I/O 多路复用。Selector 负责报告事件是否就绪，不负责分配处理线程。

三者的关系如下图所示（暂时不理解没关系，后文会详细介绍）：

![Buffer、Channel和Selector三者之间的关系](https://oss.javaguide.cn/github/javaguide/java/nio/channel-buffer-selector.png)

下面详细介绍一下这三个组件。

### Buffer（缓冲区）

在传统的 BIO 中，数据的读写是面向流的， 分为字节流和字符流。

在 Java 1.4 的 NIO 库中，所有数据都是用缓冲区处理的，这是新库和之前的 BIO 的一个重要区别，有点类似于 BIO 中的缓冲流。NIO 在读取数据时，它是直接读到缓冲区中的。在写入数据时，写入到缓冲区中。 使用 NIO 在读写数据时，都是通过缓冲区进行操作。

`Buffer` 的子类如下图所示。其中，最常用的是 `ByteBuffer`，它可以用来存储和操作字节数据。

![Buffer 的子类](https://oss.javaguide.cn/github/javaguide/java/nio/buffer-subclasses.png)

你可以将 Buffer 理解为一段线性的、有限的同类型数据序列。部分 Buffer 由数组支持，但直接缓冲区等实现不一定具有可访问的底层数组。

为了更清晰地认识缓冲区，我们来简单看看 `Buffer` 类中定义的四个成员变量：

```java
public abstract class Buffer {
    // Invariants: mark <= position <= limit <= capacity
    private int mark = -1;
    private int position = 0;
    private int limit;
    private int capacity;
}
```

这四个成员变量的具体含义如下：

1. 容量（`capacity`）：`Buffer` 可以存储的最大数据量，`Buffer` 创建时设置且不可改变；
2. 界限（`limit`）表示第一个不能读写的位置。调用 `flip()` 后，它等于调用前的 `position`。
3. 位置（`position`）表示下一次相对读写的起点。每读写一个元素，位置就向后移动一格。
4. 标记（`mark`）：`Buffer` 允许将位置直接定位到该标记处，这是一个可选属性；

当 `mark` 已定义时，上述变量满足如下关系：**0 <= mark <= position <= limit <= capacity**。当 `mark` 未定义时，调用 `reset()` 会抛出 `InvalidMarkException`。

对相对读写操作来说，下一次 `get()` 或 `put()` 从 `position` 开始，不能越过 `limit`。可操作的区间是 `[position, limit)`，剩余元素数为 `limit - position`。通常把向缓冲区填入数据的阶段叫作写模式，把取出数据的阶段叫作读模式。

![Buffer 从写模式切换到读模式时 position 和 limit 的位置变化](https://oss.javaguide.cn/github/javaguide/java/nio/JavaNIOBuffer.png)

看下图时，重点看箭头的位置。写模式下，`position` 到 `limit` 之间是可写空间。读模式下，这段区间是尚未读出的数据，`limit` 之后的空间不能再读。

![写模式与读模式下 position、limit 和 capacity 的相对位置](https://oss.javaguide.cn/github/javaguide/java/nio/NIOBufferClassAttributes.png)

`Buffer` 对象不能通过 `new` 调用构造方法创建对象，只能通过静态方法实例化 `Buffer`。

这里以 `ByteBuffer` 为例进行介绍：

```java
// 分配堆内存
public static ByteBuffer allocate(int capacity);
// 分配直接内存
public static ByteBuffer allocateDirect(int capacity);
```

Buffer 最核心的两个方法：

1. `get` : 读取缓冲区的数据
2. `put`：向缓冲区写入数据

除上述两个方法之外，其他的重要方法：

- `flip`：将缓冲区从写模式切换到读模式，它会将 `limit` 的值设置为当前 `position` 的值，将 `position` 的值设置为 0。
- `clear`：把 `position` 设为 0，`limit` 设为 `capacity`，准备从头写入。原来的数据仍在，后续写入会覆盖它。
- `compact`：如果还有数据没读完，可以把未读部分移到缓冲区开头，把 `position` 设为未读元素的个数，接着写入。

以容量为 8 的 `CharBuffer` 为例。写入 `abc` 后，`position` 为 3。调用 `flip()` 时，这个 3 成了读取的上界。读完 3 个字符后，`position` 和 `limit` 相等，`hasRemaining()` 返回 `false`。

下面的代码会打印缓冲区在创建、写入、调用 `flip()`、读完和调用 `clear()` 后的状态。

```java
import java.nio.*;

public class CharBufferDemo {
    public static void main(String[] args) {
        // 分配一个容量为8的CharBuffer
        CharBuffer buffer = CharBuffer.allocate(8);
        System.out.println("初始状态：");
        printState(buffer);

        // 向buffer写入3个字符
        buffer.put('a').put('b').put('c');
        System.out.println("写入3个字符后的状态：");
        printState(buffer);

        // 准备读取刚写入的 3 个字符
        buffer.flip();
        System.out.println("调用flip()方法后的状态：");
        printState(buffer);

        System.out.print("读取到的数据：");
        while (buffer.hasRemaining()) {
            System.out.print(buffer.get());
        }
        System.out.println();
        printState(buffer);

        // 重置读写范围，准备从头写入
        buffer.clear();
        System.out.println("调用clear()方法后的状态：");
        printState(buffer);

    }

    // 打印 buffer 的 capacity、limit、position
    private static void printState(CharBuffer buffer) {
        System.out.print("capacity: " + buffer.capacity());
        System.out.print(", limit: " + buffer.limit());
        System.out.print(", position: " + buffer.position());
        System.out.println("\n");
    }
}
```

输出:

```bash
初始状态：
capacity: 8, limit: 8, position: 0

写入3个字符后的状态：
capacity: 8, limit: 8, position: 3

调用flip()方法后的状态：
capacity: 8, limit: 3, position: 0

读取到的数据：abc
capacity: 8, limit: 3, position: 3

调用clear()方法后的状态：
capacity: 8, limit: 8, position: 0
```

下图省略了读完 `abc` 的一步。对照输出看，调用 `clear()` 后，`position` 回到 0，`limit` 恢复为 8，原来的三个字符仍在缓冲区里。

![写入 abc、调用 flip 和 clear 后缓冲区的游标变化](https://oss.javaguide.cn/github/javaguide/java/nio/NIOBufferClassAttributesDataChanges.png)

### Channel（通道）

Channel 是一个通道，它建立了与数据源（如文件、网络套接字等）之间的连接。我们可以利用它来读取和写入数据，就像打开了一条自来水管，让数据在 Channel 中自由流动。

BIO 中的流是单向的，分为各种 `InputStream`（输入流）和 `OutputStream`（输出流），数据只是在一个方向上传输。不同类型的通道可以用于读、写或者同时用于读写，例如 `FileChannel` 的读写能力取决于打开方式，`SocketChannel` 支持读写。

Channel 与前面介绍的 Buffer 打交道，读操作的时候将 Channel 中的数据填充到 Buffer 中，而写操作时将 Buffer 中的数据写入到 Channel 中。

![Channel 和 Buffer之间的关系](https://oss.javaguide.cn/github/javaguide/java/nio/channel-buffer.png)

另外，部分 Channel（例如 `SocketChannel`）同时支持读写，可以更直接地映射底层操作系统的双向通信能力。

`Channel` 的子类如下图所示。

![Channel 的子类](https://oss.javaguide.cn/github/javaguide/java/nio/channel-subclasses.png)

其中，最常用的是以下几种类型的通道：

- `FileChannel`：文件访问通道；
- `SocketChannel`、`ServerSocketChannel`：TCP 通信通道；
- `DatagramChannel`：UDP 通信通道；

![Channel继承关系图](https://oss.javaguide.cn/github/javaguide/java/nio/channel-inheritance-relationship.png)

Channel 最核心的两个方法：

1. `read`：读取数据并写入到 Buffer 中。
2. `write`：将 Buffer 中的数据写入到 Channel 中。

这里我们以 `FileChannel` 为例演示一下是读取文件数据的。

```java
RandomAccessFile reader = new RandomAccessFile("/Users/guide/Documents/test_read.in", "r");
FileChannel channel = reader.getChannel();
ByteBuffer buffer = ByteBuffer.allocate(1024);
channel.read(buffer);
```

### Selector（选择器）

`Selector`（选择器）让一个线程可以同时监控多个通道。把通道和关心的事件注册到选择器后，调用 `select()` 等待事件就绪。比如有新连接可接收时，选择器会把对应的 `SelectionKey` 加入已选择键集合。遍历集合时，可以通过 `key.channel()` 取得通道，再处理就绪事件。

![Selector 选择器工作示意图](https://oss.javaguide.cn/github/javaguide/java/nio/selector-channel-selectionkey.png)

一个多路复用器 Selector 可以同时监控多个 Channel。Selector 的底层实现由平台的 `SelectorProvider` 决定，例如 Linux 上可以使用 epoll，但其他平台会使用各自的实现。可接入的连接数量仍然受文件描述符、内存和系统配置等资源限制。

Selector 可以监听以下四种事件类型：

1. `SelectionKey.OP_ACCEPT`：表示通道接受连接的事件，这通常用于 `ServerSocketChannel`。
2. `SelectionKey.OP_CONNECT`：表示通道完成连接的事件，这通常用于 `SocketChannel`。
3. `SelectionKey.OP_READ`：表示通道准备好进行读取的事件，即有数据可读。
4. `SelectionKey.OP_WRITE`：表示通道准备好进行写入的事件，即可以写入数据。

`Selector` 是抽象类，可以通过调用此类的 `open()` 静态方法来创建 Selector 实例。Selector 可以同时监控多个 `SelectableChannel` 的 `IO` 状况，是非阻塞 `IO` 的核心。

一个 Selector 实例有三个 `SelectionKey` 集合：

1. **已注册键集合**（`keys()`）包含所有仍注册在该选择器上的通道对应的键。
2. **已选择键集合**（`selectedKeys()`）保存选择操作选中的键。处理完一个键后，通常用迭代器的 `remove()` 把它移出这个集合。
3. **待取消集合**保存已经失效、尚未完成注销的键。选择操作会处理这些键，应用程序不能直接访问这个集合。

下面的代码演示如何遍历已选择键集合并处理就绪事件。

```java
Set<SelectionKey> selectedKeys = selector.selectedKeys();
Iterator<SelectionKey> keyIterator = selectedKeys.iterator();
while (keyIterator.hasNext()) {
    SelectionKey key = keyIterator.next();
    if (key != null) {
        if (key.isAcceptable()) {
            // ServerSocketChannel 接收了一个新连接
        } else if (key.isConnectable()) {
            // 表示一个新连接建立
        } else if (key.isReadable()) {
            // Channel 有准备好的数据，可以读取
        } else if (key.isWritable()) {
            // Channel 已就绪，可以尝试写入数据
        }
    }
    keyIterator.remove();
}
```

跟踪同一个 `SelectionKey`。先执行上面的 `keyIterator.remove()`，再调用 `key.cancel()`，这个键还在哪些集合里？

![迭代器移除已选键后注册仍有效，cancel 让键立即失效，下一次选择操作才清理注册](./images/nio-basis/selector-key-lifecycle.svg)

`remove()` 只把键从已选择键集合中移除，通道仍然注册在选择器上。`cancel()` 会让键立即失效，下一次选择操作（如 `selectNow()`）再清理注册关系。

Selector 还提供了一系列和 `select()` 相关的方法：

- `int select()`：监控所有注册的 `Channel`，当它们中间有需要处理的 `IO` 操作时，该方法返回，并将对应的 `SelectionKey` 加入被选择的 `SelectionKey` 集合中。返回值是本次操作中就绪集合被更新的 key 数量。
- `int select(long timeout)`：可以设置超时时长的 `select()` 操作。
- `int selectNow()`：执行一个立即返回的 `select()` 操作，相对于无参数的 `select()` 方法而言，该方法不会阻塞线程。
- `Selector wakeup()`：使一个还未返回的 `select()` 方法立刻返回。
- ……

使用 Selector 实现网络读写的简单示例：

```java
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.channels.SelectionKey;
import java.nio.channels.Selector;
import java.nio.channels.ServerSocketChannel;
import java.nio.channels.SocketChannel;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Set;

public class NioSelectorExample {

  private static class ClientState {
    final ByteBuffer input = ByteBuffer.allocate(1024);
    // 对 UTF-8 而言，每个输入字节至多对应一个 UTF-16 代码单元
    final CharBuffer text = CharBuffer.allocate(input.capacity());
    final ByteBuffer reply = StandardCharsets.UTF_8.encode("Hello, Client!");
    final CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
        .onMalformedInput(CodingErrorAction.REPLACE);

    void printReceived(boolean endOfInput) {
      input.flip();
      text.clear();
      decoder.decode(input, text, endOfInput);
      if (endOfInput) {
        decoder.flush(text);
      }
      input.compact();
      text.flip();
      if (text.hasRemaining()) {
        System.out.println("收到数据：" + text);
      }
    }
  }

  public static void main(String[] args) {
    try {
      ServerSocketChannel serverSocketChannel = ServerSocketChannel.open();
      serverSocketChannel.configureBlocking(false);
      serverSocketChannel.socket().bind(new InetSocketAddress(8080));

      Selector selector = Selector.open();
      // 将 ServerSocketChannel 注册到 Selector 并监听 OP_ACCEPT 事件
      serverSocketChannel.register(selector, SelectionKey.OP_ACCEPT);

      while (true) {
        int readyChannels = selector.select();

        if (readyChannels == 0) {
          continue;
        }

        Set<SelectionKey> selectedKeys = selector.selectedKeys();
        Iterator<SelectionKey> keyIterator = selectedKeys.iterator();

        while (keyIterator.hasNext()) {
          SelectionKey key = keyIterator.next();

          if (key.isAcceptable()) {
            // 处理连接事件
            ServerSocketChannel server = (ServerSocketChannel) key.channel();
            SocketChannel client = server.accept();
            client.configureBlocking(false);

            // 将客户端通道注册到 Selector 并监听 OP_READ 事件
            client.register(selector, SelectionKey.OP_READ, new ClientState());
          } else if (key.isReadable()) {
            // 处理读事件
            SocketChannel client = (SocketChannel) key.channel();
            ClientState state = (ClientState) key.attachment();
            int bytesRead = client.read(state.input);

            if (bytesRead > 0) {
              state.printReceived(false);
              state.reply.rewind();
              key.interestOps(SelectionKey.OP_WRITE);
            } else if (bytesRead < 0) {
              state.printReceived(true);
              client.close();
            }
          } else if (key.isWritable()) {
            // 处理写事件
            SocketChannel client = (SocketChannel) key.channel();
            ByteBuffer buffer = ((ClientState) key.attachment()).reply;
            client.write(buffer);

            // 非阻塞 write 可能只写入部分数据，全部写完后再切换回 OP_READ
            if (!buffer.hasRemaining()) {
              key.interestOps(SelectionKey.OP_READ);
            }
          }

          keyIterator.remove();
        }
      }
    } catch (IOException e) {
      e.printStackTrace();
    }
  }
}
```

服务器监听 8080 端口。每次 `read()` 读到数据，就打印能解码的文本，并向客户端回复一次 `Hello, Client!`。回复次数取决于读到数据的次数，和客户端调用 `write()` 的次数不一定相同。

为什么要把 `ClientState` 绑定到每个连接的 `SelectionKey` 上？假设客户端发送 UTF-8 编码的“中”（`E4 B8 AD`），第一次只读到 `E4`。解码器暂时不消费这个字节。`compact()` 把它保留在缓冲区开头，并将 `position` 设为 1。等同一个连接读到 `B8 AD`，三个字节就能一起解码成“中”。如果此时另一个连接先发来数据，两个连接的字节也不会混在一起。

## NIO 零拷贝

零拷贝是提升 IO 操作性能的一个常用手段，像 ActiveMQ、Kafka、RocketMQ、QMQ、Netty 等顶级开源项目都用到了零拷贝。

零拷贝的目标是减少数据传输时 CPU 对有效载荷的复制。以 Linux 上把文件内容发送到网络为例，传统的 `read + write` 先把数据从内核复制到用户缓冲区，再复制回内核。`sendfile` 让数据留在内核中，省去了这趟往返。

下面按一次传输的简化路径统计，假设文件数据尚未进入页缓存，忽略缺页等额外开销。最后一列只统计系统调用引起的用户态与内核态切换。

| 传输方式           | CPU 拷贝 | DMA 拷贝 | 系统调用     | 进入或退出内核态 |
| ------------------ | -------- | -------- | ------------ | ---------------- |
| 传统读写           | 2        | 2        | read + write | 4 次             |
| mmap + write       | 1        | 2        | mmap + write | 4 次             |
| sendfile 无 SG-DMA | 1        | 2        | sendfile     | 2 次             |
| sendfile + SG-DMA  | 0        | 2        | sendfile     | 2 次             |

网卡支持分散/聚集 DMA（SG-DMA）时，内核可以把页缓存中数据的位置和长度交给网卡，省去从页缓存复制到 Socket 缓冲区的那一次 CPU 拷贝。如果文件已命中页缓存，图中从磁盘读取数据的步骤也可以省略。

![sendfile 配合 SG-DMA，网卡根据描述信息直接读取页缓存中的文件数据](https://oss.javaguide.cn/github/javaguide/cs-basics/operating-system/zero-copy-sendfile-sg-dma.png)

Java 对零拷贝的支持：

- `MappedByteBuffer` 是 Java NIO 提供的内存映射文件实现，可以将文件的一部分映射到内存。底层机制取决于操作系统，例如 Linux 上通常基于 `mmap`。
- `FileChannel` 的 `transferTo()/transferFrom()` 可以直接在通道之间传输字节，许多操作系统能够优化这种传输，例如 Linux 上可能使用 `sendfile`。具体实现取决于 JDK 和操作系统。关于 `FileChannel` 的用法可以看看这篇文章：[Java NIO 文件通道 FileChannel 用法](https://www.cnblogs.com/robothy/p/14235598.html)。

代码示例：

```java
private void loadFileIntoMemory(File xmlFile) throws IOException {
  FileInputStream fis = new FileInputStream(xmlFile);
  // 创建 FileChannel 对象
  FileChannel fc = fis.getChannel();
  // FileChannel.map() 将文件映射到直接内存并返回 MappedByteBuffer 对象
  MappedByteBuffer mmb = fc.map(FileChannel.MapMode.READ_ONLY, 0, fc.size());
  xmlFileBuffer = new byte[(int)fc.size()];
  mmb.get(xmlFileBuffer);
  fis.close();
}
```

## 总结

这篇文章我们主要介绍了 NIO 的核心知识点，包括 NIO 的核心组件和零拷贝。

如果我们需要使用 NIO 构建网络程序的话，不建议直接使用原生 NIO，编程复杂且功能性太弱，推荐使用一些成熟的基于 NIO 的网络编程框架比如 Netty。Netty 在 NIO 的基础上进行了一些优化和扩展比如支持多种协议、支持 SSL/TLS 等等。

## 参考

- Java NIO 浅析：<https://tech.meituan.com/2016/11/04/nio.html>

- 面试官：Java NIO 了解？<https://mp.weixin.qq.com/s/mZobf-U8OSYQfHfYBEB6KA>

- Java NIO：Buffer、Channel 和 Selector：<https://www.javadoop.com/post/java-nio>

<!-- @include: @article-footer.snippet.md -->
