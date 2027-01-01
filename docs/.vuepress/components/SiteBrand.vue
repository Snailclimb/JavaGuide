<template>
  <RouteLink
    class="vp-brand"
    :to="themeLocale.home ?? routeLocale"
    :aria-label="siteLocale.title"
  >
    <img
      v-if="themeLocale.logo"
      class="vp-nav-logo"
      :src="withBase(themeLocale.logo)"
      :alt="siteLocale.title"
    />
    <span class="vp-site-name hide-in-pad">{{ siteLocale.title }}</span>
  </RouteLink>
</template>

<script setup lang="ts">
import { RouteLink, withBase } from "vuepress/client";
import { useData } from "vuepress-theme-hope/client";

const { routeLocale, siteLocale, themeLocale } = useData();
</script>
