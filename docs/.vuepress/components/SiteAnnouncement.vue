<template>
  <div class="site-announcement" role="region" aria-label="站点公告">
    <strong><span aria-hidden="true">🎉</span>{{ announcement.label }}</strong>
    <template v-for="(item, index) in announcement.links" :key="item.link">
      <span v-if="index" class="separator" aria-hidden="true">·</span>
      <AutoLink class="no-external-link-icon" :config="item">
        <span class="full-label">{{ item.text }}</span>
        <span class="short-label">{{ item.shortText }}</span>
      </AutoLink>
    </template>
    <button type="button" aria-label="关闭公告" @click="dismiss">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="m4 4 8 8m0-8-8 8"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { AutoLink } from "vuepress/client";
import { announcement, dismissalKey } from "../announcement.js";

let timer: number | undefined;

function hide() {
  document.documentElement.classList.remove("has-site-announcement");
  window.clearTimeout(timer);
}

function dismiss() {
  hide();
  try {
    localStorage.setItem(dismissalKey, announcement.id);
  } catch {
    // 浏览器禁用存储时，当前页面仍然可以关闭公告。
  }
}

function checkExpiry() {
  const remaining = announcement.expiresAt - Date.now();
  if (remaining <= 0) return hide();
  timer = window.setTimeout(checkExpiry, Math.min(remaining, 86_400_000));
}

function syncDismissal(event: StorageEvent) {
  if (event.key === dismissalKey && event.newValue === announcement.id) hide();
}

onMounted(() => {
  if (!document.documentElement.classList.contains("has-site-announcement"))
    return;
  checkExpiry();
  window.addEventListener("storage", syncDismissal);
});

onUnmounted(() => {
  window.clearTimeout(timer);
  window.removeEventListener("storage", syncDismissal);
});
</script>

<style lang="scss">
// 让正文、侧栏和锚点沿用主题的导航高度，保留第一行原有的行高。
#app {
  --nav-row-height: var(--navbar-height);
}

@media screen {
  html.has-site-announcement:not(.layout-hidden)
    .theme-container:not(.no-navbar) {
    --announcement-height: 36px;
    --navbar-height: calc(var(--nav-row-height) + var(--announcement-height));
    --header-offset: var(--navbar-height);

    // 首次打开锚点时，正文顶部须立即为公告留出空间，避免定位后标题继续下移。
    .vp-page {
      transition-property: transform, opacity, margin, padding-inline, width;
    }

    .vp-navbar {
      --navbar-line-height: calc(
        var(--nav-row-height) - 2 * var(--navbar-padding-y)
      );
      padding-bottom: calc(
        var(--navbar-padding-y) + var(--announcement-height)
      );
    }

    .site-announcement {
      display: flex;
    }
  }
}

.vp-navbar .site-announcement {
  position: absolute;
  inset: auto 0 0;
  z-index: -1;
  display: none;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: var(--announcement-height);
  margin: 0 !important;
  background: #edf6ff;
  color: #175e97;
  font:
    500 14px/1.4 system-ui,
    sans-serif;

  [data-theme="dark"] & {
    background: #1b3045;
    color: #a9d6ff;
  }

  strong {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding-inline-end: 12px;
    border-inline-end: 1px solid
      color-mix(in srgb, currentColor 25%, transparent);
    font-weight: 650;
  }

  a.auto-link {
    display: inline-flex;
    align-items: center;
    height: 100%;
    padding-inline: 0;
    color: inherit;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }

  .separator {
    font-weight: 700;
    opacity: 0.65;
  }

  @media (min-width: 480px) {
    a:last-of-type::after {
      content: "↗";
      margin-inline-start: 4px;
    }
  }

  button {
    position: absolute;
    inset-inline-end: var(--navbar-padding-x);
    display: grid;
    place-items: center;
    width: 36px;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, currentColor 9%, transparent);
    }
  }

  :is(a, button):focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -2px;
  }

  .short-label {
    display: none;
  }

  @media (max-width: 479px) {
    gap: 7px;
    font-size: 13px;

    strong {
      padding-inline-end: 8px;
    }

    .full-label {
      display: none;
    }

    .short-label {
      display: inline;
    }

    button {
      inset-inline-end: 2px;
    }
  }

  @media (max-width: 349px) {
    padding-inline-end: 32px;
  }
}
</style>
