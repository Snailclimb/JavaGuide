<template>
  <div class="cguide-projects">
    <ul class="project-grid">
      <li v-for="project in cards" :key="project.id">
        <AutoLink
          class="project-card no-external-link-icon"
          :style="{ '--project-color': project.color }"
          :config="{
            text: project.title,
            link: local
              ? `/zhuanlan/${project.article ?? project.id}.html`
              : `https://cguide.cn/books/${project.id}/`,
          }"
        >
          <div class="project-info">
            <strong class="project-title">
              <span>{{ project.title }}</span>
              <span class="project-title-end">
                <span v-if="project.edition">{{ project.edition }}</span>
                <span class="project-arrow" aria-hidden="true">{{
                  local ? "→" : "↗"
                }}</span>
              </span>
            </strong>
            <div class="project-description">{{ project.description }}</div>
            <div class="project-topics">{{ project.topics }}</div>
          </div>
          <img
            :src="project.cover"
            width="384"
            height="524"
            alt=""
            loading="lazy"
          />
        </AutoLink>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { AutoLink } from "vuepress/client";
import { projects } from "./cguideProjectData";

// 默认直达 CGuide，专栏目录使用站内项目介绍。
const props = defineProps<{ ids?: string[]; local?: boolean }>();
const cards = computed(() =>
  props.ids
    ? props.ids
        .map((id) => projects.find((project) => project.id === id))
        .filter((project) => project !== undefined)
    : projects,
);
</script>

<style scoped lang="scss">
.cguide-projects {
  container-type: inline-size;
  margin-block: 16px 14px;
  font:
    15px/1.6 -apple-system,
    "PingFang SC",
    system-ui,
    sans-serif;
  text-align: start;
}

.project-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    container-type: inline-size;
    margin: 0;

    &:only-child {
      grid-column: 1 / -1;
    }
  }
}

.project-card {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 15px;
  padding: 13px 16px 13px 22px;
  border: 1px solid color-mix(in srgb, var(--project-color) 16%, var(--vp-c-bg));
  border-radius: 12px;
  background: linear-gradient(
    110deg,
    color-mix(in srgb, var(--project-color) 4%, var(--vp-c-bg)),
    color-mix(in srgb, var(--project-color) 12%, var(--vp-c-bg))
  );
  text-decoration: none;
  font-weight: 400;

  &:hover,
  &:focus-visible {
    border-color: var(--vp-c-accent);
    text-decoration: none;

    .project-title {
      color: var(--vp-c-accent);
    }
  }

  img {
    flex: none;
    width: 104px;
    height: auto;
    margin: 0;
  }
}

.project-info {
  flex: 1;
  min-width: 0;
}

.project-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
  color: var(--vp-c-text);
  font-size: 19px;
  font-weight: 650;
  line-height: 1.45;
}

.project-title-end {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-size: 0.82em;
  white-space: nowrap;
}

.project-arrow {
  font: 500 14px/1 system-ui;
}

.project-description {
  margin-top: 6px;
  color: var(--vp-c-text-mute);
  text-wrap: balance;
}

.project-topics {
  margin-top: 11px;
  font-size: 13px;
  font-weight: 550;
  color: color-mix(in srgb, var(--project-color) 73%, var(--vp-c-text));

  [data-theme="dark"] & {
    color: color-mix(in srgb, var(--project-color) 35%, white);
  }
}

@container (width < 576px) {
  .project-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
}

// 文章和首页的可用宽度不同，按单张卡片的宽度调整封面和文字。
@container (max-width: 420px) {
  .project-card {
    gap: 10px;
    padding: 13px 7px 13px 13px;
    font-size: 14px;
    line-height: 1.55;

    img {
      width: clamp(60px, 23cqi, 78px);
    }
  }

  .project-title {
    font-size: 16px;
  }

  .project-description {
    margin-top: 4px;
  }

  .project-topics {
    margin-top: 6px;
    font-size: 12px;
  }
}
</style>
