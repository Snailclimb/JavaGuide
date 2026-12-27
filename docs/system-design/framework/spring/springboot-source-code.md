---
title: Spring Boot 核心源码解读
cguideBanner: false
description: 读 Spring Boot 源码从哪里开始？通过两个断点跟踪 JdbcTemplate 的创建过程，找出 Spring 注册 BeanDefinition 和调用工厂方法的位置，理解自动配置为什么会被跳过。
category: 框架
tag:
  - Spring
head:
  - - meta
    - name: keywords
      content: Spring Boot源码,SpringApplication,自动配置,BeanDefinition,JdbcTemplate,ConditionalOnMissingBean,Java必读源码系列
---

第一次读 Spring Boot 源码，你可能会从 `SpringApplication.run()` 开始，一行一行地往下跟。还没看到自己关心的 Bean 是怎么创建的，就已经跟进了好几个监听器。

我更建议大家先选一个项目里用过的 Bean。比如，平时直接注入就能用的 `JdbcTemplate`，到底是哪一行代码创建的？自己写了一个 `@Bean` 方法，**方法还没执行，Spring Boot 怎么就知道可以跳过默认配置了？**

## 在哪儿打第一个断点？

这里用 Spring Boot 3.4.0 和 Spring Framework 6.2.0。新建一个 Spring Boot 项目，引入 `spring-boot-starter-jdbc` 和 H2 数据库驱动。在 `application.properties` 里加一行 `spring.jdbc.template.query-timeout=3s`。

把启动类 `DemoApplication` 的 `main()` 方法改一下，打印容器里每个 `JdbcTemplate` 的名字和查询超时时间。

```java
var context = SpringApplication.run(DemoApplication.class, args);
context.getBeansOfType(JdbcTemplate.class).forEach((name, jdbc) ->
        System.out.println(name + " -> " + jdbc.getQueryTimeout()));
```

第一次启动会打印 `jdbcTemplate -> 3`。有了 Bean 名，直接在 Spring Boot 的源码里搜 `JdbcTemplate jdbcTemplate(`，就能找到 [JdbcTemplateConfiguration](https://github.com/spring-projects/spring-boot/blob/v3.4.0/spring-boot-project/spring-boot-autoconfigure/src/main/java/org/springframework/boot/autoconfigure/jdbc/JdbcTemplateConfiguration.java) 里的工厂方法。

第一个断点就打在这个方法里创建 `JdbcTemplate` 的那一行。调试启动，等程序停下来，看看传进来的两个参数。一个是数据源 `DataSource`，另一个是 `JdbcProperties`。展开后者的 `template` 属性，就能看到我们配置的 3 秒。

再往下走几行，工厂方法会把超时时间换算成秒，调用 `setQueryTimeout()`。开头打印的 3 就是这么来的。

## Spring 怎么知道要调用这个方法？

在刚才的断点处往上看调用栈，可以找到 `ConstructorResolver.instantiateUsingFactoryMethod()`。Spring 已经知道要调用哪个类的哪个方法了。这些信息又是什么时候记下来的？

回到 [SpringApplication.run()](https://github.com/spring-projects/spring-boot/blob/v3.4.0/spring-boot-project/spring-boot/src/main/java/org/springframework/boot/SpringApplication.java)，找到 `refreshContext(context)`。一路跟到 Spring Framework 的 [refresh()](https://github.com/spring-projects/spring-framework/blob/v6.2.0/spring-context/src/main/java/org/springframework/context/support/AbstractApplicationContext.java)，先关注两处调用。

- `invokeBeanFactoryPostProcessors()`。这里会调用配置类后置处理器，解析启动类引入的配置，给符合条件的 `@Bean` 方法注册 Bean 定义。
- `finishBeanFactoryInitialization()`。这里会创建剩下的非懒加载单例。这个例子中，往下跟就能看到 Spring 调用刚才的工厂方法创建模板。

想看清第一步，可以在 [ConfigurationClassBeanDefinitionReader](https://github.com/spring-projects/spring-framework/blob/v6.2.0/spring-context/src/main/java/org/springframework/context/annotation/ConfigurationClassBeanDefinitionReader.java) 的 `loadBeanDefinitionsForBeanMethod()` 末尾，找到调用 `registerBeanDefinition()` 的那一行，打上第二个断点。

一个项目里可能有几百个 Bean。给这个断点加个条件 `"jdbcTemplate".equals(beanName)`，就能让程序只在注册我们关心的模板时停下来。

重新启动，这次会先停在注册语句上。展开 `beanDefToRegister`，可以看到 `factoryBeanName` 指向声明方法的配置类 Bean，`factoryMethodName` 的值是 `jdbcTemplate`。

单步执行完注册语句，在调试器里看看能不能从容器里查到这份 Bean 定义。

```java
this.registry.containsBeanDefinition("jdbcTemplate")
```

结果已经是 `true` 了。可创建 `JdbcTemplate` 的那个断点呢？继续运行才会停在那里。**注册 Bean 定义时，Spring 已经记下了怎么创建这个对象，单例对象本身还没创建。**

## 为什么自己写的工厂方法还没执行，默认配置就被跳过了？

在启动类里加上一个给报表用的模板。

```java
@Bean
JdbcTemplate reportJdbc(DataSource dataSource) {
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    jdbc.setQueryTimeout(30);
    return jdbc;
}
```

把注册断点的条件改成 `"reportJdbc".equals(beanName)`，再把第一个断点移到 `reportJdbc()` 的方法体里。重新启动，程序先停在 `reportJdbc` 的注册语句上。此时方法体里的代码一行都没执行，光看方法声明，Spring 就知道返回类型是 `JdbcTemplate`。

再看默认配置类上的 `@ConditionalOnMissingBean(JdbcOperations.class)`。`JdbcTemplate` 实现了 `JdbcOperations` 接口，刚刚注册的 Bean 定义已经能匹配这个类型，所以默认配置被跳过了。继续执行，只会进入我们写的工厂方法，最终打印 `reportJdbc -> 30`。

把两次启动放在一起看。沿着第二行读到“跳过”时，Spring 手里已经有了 `reportJdbc` 的定义，还不用调用它的工厂方法。

![检查 JdbcOperations 时，已有 reportJdbc 定义就跳过默认模板的注册，工厂方法在之后才执行](./images/springboot-source-code/jdbc-template-registration.svg)

如果订单查询还得保留原来的 3 秒超时，可以参考 [Spring Boot 常见面试题](./springboot-knowledge-and-questions-summary.md)里给订单和报表分别配置模板的做法。

## 读不同版本的 Spring Boot 源码，入口变了怎么办？

沿着刚才的例子，还可以往前追一步。项目里没有手动导入 JDBC 自动配置类，Spring Boot 从哪里找到它的？

我在[《Java 必读源码系列》](../../../zhuanlan/source-code-reading.md)里整理的 Spring Boot 源码笔记用的是 **2.1**。在[这个版本](https://docs.spring.io/spring-boot/docs/2.1.18.RELEASE/reference/html/boot-features-developing-auto-configuration.html)里，可以对照[这篇自动装配原理详解](./spring-boot-auto-assembly-principles.md)，从 `META-INF/spring.factories` 的 `EnableAutoConfiguration` 键下找到候选配置类。换到本文的 **3.4.0**，就要去看 [AutoConfiguration.imports](https://github.com/spring-projects/spring-boot/blob/v3.4.0/spring-boot-project/spring-boot-autoconfigure/src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports) 了。

![Spring Boot 核心源码解读](https://oss.javaguide.cn/xingqiu/springboot-source-code.png)

读专栏时，可以先在两个版本的文件里搜同一个类名 `JdbcTemplateAutoConfiguration`，再对照笔记找加载它的代码。这样即使文件换了位置，也知道该从哪里接着往下读。

专栏里还有 Dubbo 2.6.x 和 Netty 4.x 的源码笔记。读 Dubbo 时可以跟一次远程调用，看客户端在哪一步选出了服务提供者。读 Netty 时可以故意把一条消息分两次送进解码器，看看业务处理器什么时候才能收到它。

<!-- @include: @original-column.snippet.md -->

<!-- @include: @article-footer.snippet.md#support -->
