<template>
  <a
    class="author-link"
    :class="{ dismissed }"
    href="https://me.javaguide.cn/"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="作者小 G，探索我的宇宙（在新标签页打开）"
    @mouseenter="dismissed = false"
    @focus="dismissed = false"
  >
    <span class="author-label">
      <!-- 与个人站导航共用 Lucide Snail 图标 -->
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M2 13a6 6 0 1 0 12 0 4 4 0 1 0-8 0 2 2 0 0 0 4 0" />
        <circle cx="10" cy="13" r="8" />
        <path
          d="M2 21h12c4.4 0 8-3.6 8-8V7a2 2 0 1 0-4 0v6M18 3l1.1 2.2M22 3l-1.1 2.2"
        />
      </svg>
      作者小 G
      <span aria-hidden="true">↗</span>
    </span>
    <span class="author-card" aria-hidden="true">
      <strong>你好，我是小 G<b>。</b></strong>
      <small>JavaGuide 作者 · 独立开发者</small>
      <span>探索我的宇宙 ↗</span>
    </span>
  </a>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";

const dismissed = ref(false);
const dismissOnEscape = (event: KeyboardEvent) => {
  if (event.key === "Escape") dismissed.value = true;
};

onMounted(() => document.addEventListener("keydown", dismissOnEscape));
onUnmounted(() => document.removeEventListener("keydown", dismissOnEscape));
</script>

<style scoped lang="scss">
.author-link {
  position: relative;
  display: flex;
  align-items: center;
  height: 44px;
  border-radius: 10px;
  font:
    550 13px/1.2 system-ui,
    sans-serif;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--vp-c-accent);
    outline-offset: 2px;
  }
}

.author-label {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border-radius: 16px;
  background: #edf4fa;
  color: #263e56;

  [data-theme="dark"] & {
    background: #283b50;
    color: #e1efff;
  }

  @media (min-width: 720px) and (max-width: 799px), (max-width: 359px) {
    gap: 4px;
    padding-inline: 6px;

    span {
      display: none;
    }
  }
}

.author-card {
  display: none;
  position: absolute;
  inset: 100% auto auto 0;
  padding-top: 10px;

  // 透明间隙也属于链接，鼠标移进卡片时不会关闭。
  &::before {
    content: "";
    position: absolute;
    inset: 10px 0 0;
    z-index: -1;
    border-radius: 14px;
    background:
      linear-gradient(90deg, #0b192eef, #0e223cc2 34%, transparent 65%),
      #14253a url("https://me.javaguide.cn/art/moon.webp") center 69% / cover;
    box-shadow:
      0 9px 30px #0b213c30,
      0 1px 3px #07192e26;
  }

  strong {
    font-size: 21px;
    color: white;
  }

  b {
    color: #ffd468;
  }

  small {
    margin: 8px 0 21px;
    color: #ecf3fc;
    font-size: 11.5px;
    font-weight: 400;
  }
}

@media (hover: hover) and (min-width: 720px) {
  .author-link:not(.dismissed):is(:hover, :focus-visible) {
    .author-label {
      background: #172b43;
      color: white;
    }

    svg {
      color: #ffd468;
      @media (prefers-reduced-motion: no-preference) {
        transform: translateX(2px);
      }
    }

    .author-card {
      display: flex;
      flex-direction: column;
      justify-content: center;
      isolation: isolate;
      width: 300px;
      height: 154px;
      padding-inline: 18px;
      color: #ffda7b;
      font-size: 12px;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .author-label {
      transition:
        background-color 0.18s,
        color 0.18s;
    }

    svg {
      transition: transform 0.3s;
    }

    .author-card {
      animation: reveal 0.16s ease-out 0.18s backwards;
    }
  }
}

@keyframes reveal {
  from {
    visibility: hidden;
    opacity: 0;
    transform: translateY(-5px);
  }
}
</style>
