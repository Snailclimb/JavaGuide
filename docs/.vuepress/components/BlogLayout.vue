<template>
  <Blog>
    <template v-if="page.frontmatter.blog" #articlesBefore>
      <h1 class="blog-page-title">{{ page.title }}</h1>
    </template>
  </Blog>
</template>

<script setup lang="ts">
import { usePage } from "vuepress/client";
import { Blog } from "vuepress-theme-hope/blog";

const page = usePage();
</script>

<style scoped>
.blog-page-title {
  margin: 1.25rem 0 1rem;
  font-size: 1.5rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
</style>
