<template>
  <aside
    v-if="book && secondary"
    class="cguide-book-card"
    :style="{ '--book-color': book.color }"
    :aria-label="`《${book.title}》配套资料`"
    data-docsearch-ignore
  >
    <div class="book-panel">
      <img :src="book.cover" width="384" height="524" alt="" no-view />
      <div class="book-info">
        <strong v-if="summary"
          ><span class="book-brand">CGuide</span> {{ book.title }}</strong
        >
        <strong v-else>{{
          isColumn ? "CGuide 后端面试专栏" : "CGuide 配套实战教程"
        }}</strong>
        <div class="book-summary">{{ summary || book.tutorial }}</div>
      </div>
      <div class="book-actions">
        <a
          class="book-toc no-external-link-icon"
          :href="`https://cguide.cn/books/${book.id}/#book-toc`"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ isColumn ? "查看专栏目录" : "查看教程目录" }}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 19 18 6M6 6h12v12" />
          </svg>
        </a>
        <a
          class="book-more no-external-link-icon"
          :href="secondary.link"
          :target="secondary.link.startsWith('https://') ? '_blank' : undefined"
          rel="noopener noreferrer"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              v-if="isColumn || trialSlug"
              d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"
            />
            <path v-else d="m6 6-5 6 5 6m12-12 5 6-5 6M15 3 9 21" />
          </svg>
          {{ secondary.text }}
        </a>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { books } from "./cguideProjectData";

const props = defineProps<{
  bookId: string;
  summary?: string;
  trialSlug?: string;
}>();
const book = computed(() => books.find(({ id }) => id === props.bookId));
const isColumn = computed(() => props.bookId === "backend-system-design");
const secondary = computed(() =>
  props.trialSlug
    ? {
        text: "免费试读",
        link: `https://cguide.cn/articles/${props.trialSlug}/`,
      }
    : book.value?.secondary,
);
</script>

<style scoped lang="scss">
.cguide-book-card {
  container-type: inline-size;
  margin-block: 1.25rem 1.5rem;
  text-align: start;
  font:
    15px/1.6 -apple-system,
    "PingFang SC",
    system-ui,
    sans-serif;
}

.book-panel {
  display: grid;
  grid-template-columns: 94px 1fr;
  gap: 14px 24px;
  padding: 17px 22px 17px 18px;
  border: 1px solid color-mix(in srgb, var(--book-color) 23%, var(--vp-c-bg));
  border-radius: 14px;
  background: linear-gradient(
    108deg,
    color-mix(in srgb, var(--book-color) 13%, var(--vp-c-bg)),
    color-mix(in srgb, var(--book-color) 4%, var(--vp-c-bg)) 85%
  );

  img {
    grid-row: 1 / 3;
    align-self: center;
    width: 100%;
    height: auto;
    margin: 0;
    box-shadow: none;
  }
}

.book-info {
  align-self: end;
  color: var(--vp-c-text);

  strong {
    display: block;
    font-size: 19px;
    line-height: 1.4;
    font-weight: 660;
  }
}

.book-brand::after {
  content: " ·";
}

.book-summary {
  margin-top: 5px;
  color: color-mix(in srgb, var(--vp-c-text) 80%, var(--book-color));
}

.book-actions {
  display: flex;
  flex-wrap: wrap;
  align-self: start;
  align-items: center;
  gap: 8px 22px;

  a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 580;
    line-height: 1.3;
    white-space: nowrap;

    &:focus-visible {
      outline: 2px solid var(--vp-c-text);
      outline-offset: 3px;
    }
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .book-toc {
    padding: 9px 15px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--book-color) 90%, #081b19);
    color: white;

    &:hover {
      text-decoration: none;
      background: color-mix(in srgb, var(--book-color) 76%, black);
    }
  }

  .book-more {
    padding-block: 7px;
    color: color-mix(in srgb, var(--book-color) 74%, var(--vp-c-text));

    [data-theme="dark"] & {
      color: color-mix(in srgb, var(--book-color) 32%, white);
    }
  }
}

@container (max-width: 480px) {
  .book-panel {
    grid-template-columns: min(20cqi, 70px) 1fr;
    gap: 11px 10px;
    padding: 15px 12px;
  }

  .book-info {
    font-size: 13px;
    line-height: 1.55;

    strong {
      font-size: 16px;
    }
  }

  .book-actions {
    column-gap: 10px;

    a {
      gap: 4px;
      font-size: 12.5px;
    }

    .book-toc {
      padding: 8px 9px;
    }
  }
}

@container (max-width: 324px) {
  .book-panel img {
    grid-row: 1;
  }

  .book-info {
    align-self: center;
  }

  .book-brand {
    display: block;
    margin-bottom: 2px;
    font-size: 12px;
    color: var(--vp-c-text-mute);

    &::after {
      content: none;
    }
  }

  .book-actions {
    grid-column: 1 / -1;
    justify-content: center;
  }
}
</style>
