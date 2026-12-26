<template>
  <div class="cguide-banner" data-docsearch-ignore>
    <RouteLink
      class="banner-link"
      :class="{ compact }"
      :to="
        project
          ? `/zhuanlan/${project.article ?? project.id}.html`
          : '/about-the-author/cguide.html'
      "
    >
      <template v-if="project">
        <strong>CGuide · {{ project.title }}</strong>
        <span>{{ project.tutorial }}</span>
      </template>
      <template v-else-if="compact">
        <strong>CGuide · Java 和 AI 实战项目</strong>
        <span>从接口设计到部署上线，边做边学。</span>
      </template>
      <template v-else>
        <strong>🚀 跟小 G 一起做 Java 和 AI 实战项目</strong>
        <span class="banner-intro">
          从 AI 模拟面试、<span>多 Agent 股票分析</span
          ><span>到 AI 全栈开发。</span>
        </span>
      </template>
      <span v-if="!compact" class="banner-art">
        <img
          v-for="project in projects"
          :key="project.id"
          :src="project.cover"
          :alt="project.title"
          width="384"
          height="524"
          decoding="async"
        />
      </span>
      <span class="banner-action">
        {{ project ? "查看项目" : "了解 CGuide" }}
        <span aria-hidden="true">→</span>
      </span>
    </RouteLink>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { RouteLink } from "vuepress/client";
import { projects } from "./cguideProjectData";

const props = defineProps<{ compact?: boolean; projectId?: string }>();
const project = computed(() =>
  projects.find(({ id }) => id === props.projectId),
);
</script>

<style scoped lang="scss">
.cguide-banner {
  container-type: inline-size;
  margin-block: 1.25rem;
}

.banner-link {
  display: grid;
  grid-template-columns: 1fr 43%;
  align-items: center;
  gap: 9px 16px;
  padding: 19px 25px;
  border: 1px solid #c8dfef;
  border-radius: 13px;
  background: linear-gradient(107deg, #f5faff, #e1f0fd);
  color: #125985;
  text-align: start;
  font:
    400 14px/1.5 -apple-system,
    "PingFang SC",
    system-ui,
    sans-serif;

  [data-theme="dark"] & {
    border-color: #394e63;
    background: linear-gradient(107deg, #202933, #23384a);
    color: #a6d6f5;
  }

  &:hover,
  &:focus-visible {
    border-color: currentColor;
    text-decoration: none;

    .banner-action {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }

  strong {
    color: var(--vp-c-text);
    font-size: clamp(18px, 3cqi, 22px);
    font-weight: 650;
    text-wrap: balance;
  }
}

.banner-intro {
  line-height: 1.65;
  color: color-mix(in srgb, var(--vp-c-text) 80%, currentColor);

  span {
    display: inline-block;
  }
}

.banner-art {
  grid-column: 2;
  grid-row: 1 / 4;
  display: flex;
  align-items: center;
  justify-content: center;

  img {
    width: 25%;
    max-width: 88px;
    height: auto;
    margin: 0;
    filter: drop-shadow(2px 4px 3px #10234818);
  }
}

.banner-action {
  font-weight: 650;

  span {
    margin-inline-start: 6px;
  }
}

@container (max-width: 660px) {
  .banner-link {
    padding: 16px 18px;
    grid-template-columns: 1fr 41%;
  }
}

@container (max-width: 540px) {
  .banner-link {
    grid-template-columns: 1fr;
    justify-items: center;
    gap: 8px;
    padding: 12px;
    text-align: center;

    strong {
      font-size: clamp(16px, 5cqi, 18px);
    }
  }

  .banner-art {
    grid-area: auto;
    width: min(100%, 232px);
  }

  .banner-action {
    font-size: 13px;
  }
}

.banner-link.compact {
  --accent: #89501c;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  padding: 16px min(31%, 240px) 16px 24px;
  border-color: #e9dabe;
  background: #fffaef url("../../images/projects/cguide/golden-book.webp")
    no-repeat right 18px bottom 12px / min(27%, 206px) auto;
  color: #614c38;
  text-align: start;
  text-wrap: pretty;

  [data-theme="dark"] & {
    --accent: #f4ce86;
    border-color: #67543a;
    background-color: #302a24;
    color: #e2d2be;
  }

  &:hover,
  &:focus-visible {
    border-color: var(--accent);
  }

  .banner-action {
    margin-top: 4px;
    color: var(--accent);
  }
}

@container (max-width: 540px) {
  .banner-link.compact {
    padding: 14px 16px;
    background-position: right 12px bottom 6px;
    background-size: auto 45px;

    .banner-action {
      margin-top: 16px;
    }
  }
}
</style>
