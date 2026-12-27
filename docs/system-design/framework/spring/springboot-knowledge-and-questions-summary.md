---
title: Spring Boot 常见面试题
cguideBanner: false
description: Spring Boot 面试一般会问什么？以订单和报表共用数据源为例，讲解 Starter 和自动配置的区别、自定义 Bean 对注入结果的影响，以及如何排查配置没生效的问题。
category: 框架
tag:
  - Spring
head:
  - - meta
    - name: keywords
      content: Spring Boot面试题,自动配置,Starter,ConditionalOnMissingBean,JdbcTemplate,配置文件,Actuator,Java面试指北
---

面试官问你，Spring Boot 的自动配置是怎么实现的？你从 `@SpringBootApplication` 讲到 `@EnableAutoConfiguration`，又介绍了几个常用的条件注解。

面试官接着问，**项目里原来用的是 Spring Boot 自动配置的 `JdbcTemplate`。现在给报表模块单独定义一个 `JdbcTemplate`，订单模块还能用原来那个吗？**

要答好这道题，得看 Spring Boot 在什么条件下才会帮我们创建这个 Bean。

## Spring Boot 面试一般会问哪些问题？

如果你的简历上写了用 Spring Boot 开发商城项目，可以先拿自己写过的功能来练习。

- **项目启动**。启动类为什么一般放在项目的根包下？新写了一个 `Service`，启动时却提示找不到对应的 Bean，怎么排查？
- **自动配置**。引入一个 Starter 后，哪些 Bean 可以直接注入？如果项目里有两个数据源，Spring Boot 怎么知道该用哪一个？
- **配置文件**。`application.properties` 和 `application-prod.properties` 里都配了同一个参数，线上用的是哪个值？启动时又传了命令行参数呢？

## 引入一个 Starter，Spring Boot 就会帮我们创建 Bean 吗？

以 Spring Boot 3.4.0 为例。在一个新项目里引入 `spring-boot-starter-jdbc` 和 H2 数据库驱动，即使一行配置都不写，也可以直接注入 `JdbcTemplate` 访问内存数据库。

**Starter 帮我们引入依赖。** 打开 Maven 的依赖树，你会发现 JDBC Starter 把 Spring JDBC 和 HikariCP 连接池都引进来了。换成 MySQL，还得引入对应的驱动，配置数据库连接信息。

**自动配置决定哪些 Bean 要由 Spring Boot 提供。** 启动类上的 `@SpringBootApplication` 通过 `@EnableAutoConfiguration` 开启自动配置。Spring Boot 从类路径下的 `AutoConfiguration.imports` 文件中读取候选配置类，再按条件筛选。

比如，[JdbcTemplateAutoConfiguration](https://github.com/spring-projects/spring-boot/blob/v3.4.0/spring-boot-project/spring-boot-autoconfigure/src/main/java/org/springframework/boot/autoconfigure/jdbc/JdbcTemplateAutoConfiguration.java) 会检查类路径下有没有 `JdbcTemplate` 等类，还要看能不能确定一个用于注入的数据源。

假设订单库和报表库各有一个数据源，两个都没标 `@Primary`，其他条件也一样。Spring Boot 没法替你选，就会跳过这项自动配置。给其中一个数据源标上 `@Primary`，这个条件就能满足了。

## 给报表模块加一个 Bean，为什么订单查询也受影响了？

回到开头的问题。假设订单和报表共用一个数据源，订单查询原来通过 `spring.jdbc.template.query-timeout=3s` 设置了 3 秒超时。报表查询比较慢，单独给它配了 30 秒。

```java
@Bean
JdbcTemplate reportJdbc(DataSource dataSource) {
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    jdbc.setQueryTimeout(30);
    return jdbc;
}
```

订单模块一直按类型注入 `JdbcTemplate`，一行代码都没改。重新启动后，订单查询的超时时间也变成了 30 秒。

![新增报表模板后，订单查询按类型注入的模板从 jdbcTemplate 变为 reportJdbc，超时从 3 秒变为 30 秒](https://oss.javaguide.cn/github/javaguide/system-design/framework/spring/jdbc-template-backoff.webp)

打开 [JdbcTemplateConfiguration](https://github.com/spring-projects/spring-boot/blob/v3.4.0/spring-boot-project/spring-boot-autoconfigure/src/main/java/org/springframework/boot/autoconfigure/jdbc/JdbcTemplateConfiguration.java)，就能看到决定结果的这行注解。

```java
@ConditionalOnMissingBean(JdbcOperations.class)
```

`JdbcTemplate` 实现了 `JdbcOperations` 接口。Spring Boot 发现已经有一个符合条件的 `reportJdbc`，就跳过了默认模板的配置。容器里只剩这一个模板，订单模块自然也用上了它。

**把 `reportJdbc` 换个名字有用吗？** 没用，这里检查的是类型。

那我启动时加上 `--spring.jdbc.template.query-timeout=3s` 呢？命令行参数的优先级确实比配置文件高，可原来会读取这个配置的工厂方法压根没执行。现在用的模板是我们自己创建的，代码里写的就是 30 秒。

想让两个模块各用各的模板，可以再声明一个超时时间为 3 秒的订单模板，标上 `@Primary`。报表模块在注入时用 `@Qualifier("reportJdbc")` 指定自己的模板。

## 怎么准备自动配置相关的追问？

我建议大家选一个项目里用过的 Starter，试着自己加一个 Bean，对比两次启动的结果。本地启动时带上 `--debug`，在日志里搜 `CONDITIONS EVALUATION REPORT`。

拿上面的例子来说，加了 `reportJdbc` 之后，你会发现 `JdbcTemplateAutoConfiguration` 仍然出现在 `Positive matches` 里。再去 `Negative matches` 里搜它导入的 `JdbcTemplateConfiguration`，就能看到是哪个 Bean 让条件不再成立。

已经接入 Actuator 的 Web 应用，如果开放了 [`/actuator/conditions`](https://docs.spring.io/spring-boot/3.4/reference/actuator/endpoints.html) 端点，也可以在有访问权限的情况下直接查看条件匹配结果。

如果还想知道 Spring 在哪一步做了这个判断，可以跟着 [Spring Boot 核心源码解读](./springboot-source-code.md)打两个断点。

## 更多 Spring Boot 面试题

我把更多 Spring Boot 面试题整理在了[《Java 面试指北》](../../../zhuanlan/java-mian-shi-zhi-bei.md)的「技术面试题篇」里。

![Spring Boot 面试题](https://oss.javaguide.cn/javamianshizhibei/springboot-questions.png)

复习时，可以搭配「技术面试题自测篇」一起看。先遮住提示，给自己一分钟讲讲项目里哪个 Bean 是 Spring Boot 帮你配置的，什么情况下它会失效。再对照回答思路，看看自己是漏了生效条件，还是说不清怎么验证。临近面试时，还可以从「面经篇」挑一篇目标岗位的面经，顺着面试官的追问再练一遍。

<!-- @include: @original-column.snippet.md -->

<!-- @include: @article-footer.snippet.md#support -->
