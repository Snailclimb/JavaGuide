<template>
  <Teleport v-if="anchor" :to="anchor">
    <div class="read-more-anchor">
      <button
        class="read-more-btn"
        type="button"
        aria-haspopup="dialog"
        @click="openDialog()"
      >
        阅读全文
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="m3 6 5 5 5-5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>
  </Teleport>
  <UnlockDialog v-if="showDialog" @close="closeDialog" @unlock="unlock" />
</template>

<script setup lang="ts">
import { tryDecodeURIComponent } from "@vuepress/helper/shared";
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { onContentUpdated, usePageData, useRouter } from "vuepress/client";
import { unlockConfig as config } from "../../features/unlock/config";
import { findPreviewEnd, previewHeight } from "../../features/unlock/preview";
import UnlockDialog from "./UnlockDialog.vue";

const page = usePageData();
const router = useRouter();
const storageKey = `javaguide_site_unlocked_${config.unlockVersion ?? "v1"}`;
const anchor = shallowRef<HTMLElement | null>(null);
const showDialog = ref(false);
let pendingHeading: HTMLElement | null = null;
let unlockedInMemory = false;
let content: HTMLElement | null = null;
let boundary: Element | null = null;
let observer: ResizeObserver | undefined;
let frame = 0;

function isUnlocked() {
  if (config.forceLock) return false;
  if (unlockedInMemory) return true;
  try {
    return localStorage.getItem(storageKey) === "true";
  } catch {
    return false;
  }
}

function openDialog(heading: HTMLElement | null = null) {
  pendingHeading = heading;
  showDialog.value = true;
}

function closeDialog() {
  showDialog.value = false;
  pendingHeading = null;
}

function findHiddenHeading(hash: string) {
  if (!boundary || !hash) return null;
  const heading = document.getElementById(tryDecodeURIComponent(hash.slice(1)));
  if (!heading || !content?.contains(heading)) return null;
  const position = boundary.compareDocumentPosition(heading);
  return position & Node.DOCUMENT_POSITION_FOLLOWING ? heading : null;
}

function handleTocClick(event: MouseEvent) {
  if (
    !boundary ||
    !(event.target instanceof Element) ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  )
    return;

  const link = event.target.closest<HTMLAnchorElement>(
    '#toc .vp-toc-link[href^="#"]',
  );
  if (!link || link.target === "_blank") return;

  const heading = findHiddenHeading(link.hash);
  if (!heading) return;

  // 让主题继续收起移动端目录，等验证通过后再执行锚点跳转。
  event.preventDefault();
  openDialog(heading);
}

function clearPreview() {
  boundary?.removeAttribute("data-preview-end");
  boundary = null;
  content?.style.removeProperty("--preview-height");
  anchor.value = null;
  closeDialog();
}

function detach() {
  cancelAnimationFrame(frame);
  observer?.disconnect();
  document.removeEventListener("click", handleTocClick, true);
  clearPreview();
  content = null;
}

async function reveal() {
  // 从摘要直接进入预览区之后的章节时，阅读全文后继续定位到原锚点。
  const heading =
    pendingHeading ?? findHiddenHeading(router.currentRoute.value.hash);
  detach();
  if (!heading) return;

  await nextTick();
  if (!heading.isConnected) return;
  const { path, query, hash } = router.currentRoute.value;
  const target = `#${heading.id}`;
  if (hash === target) heading.scrollIntoView();
  else await router.push({ path, query, hash: target });
}

function unlock() {
  try {
    localStorage.setItem(storageKey, "true");
  } catch {
    // 浏览器禁用持久存储时，当前标签页仍可继续阅读和切换文章。
    unlockedInMemory = true;
  }
  void reveal();
}

function syncUnlock(event: StorageEvent) {
  if (
    !config.forceLock &&
    event.key === storageKey &&
    event.newValue === "true"
  )
    void reveal();
}

function measure() {
  const target = previewHeight(page.value.path);
  if (!content || !target) return;
  const end = findPreviewEnd(content, target);
  if (!end) return clearPreview();

  const height = Math.ceil(
    end.getBoundingClientRect().bottom - content.getBoundingClientRect().top,
  );
  if (boundary !== end) {
    boundary?.removeAttribute("data-preview-end");
    end.setAttribute("data-preview-end", "");
    boundary = end;
  }
  content.style.setProperty("--preview-height", `${height}px`);
  anchor.value = content.parentElement;
}

function scheduleMeasure() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(measure);
}

function attach() {
  const article = document.getElementById("markdown-content");
  if (article && article === content) return scheduleMeasure();
  detach();
  if (!article || !previewHeight(page.value.path) || isUnlocked()) return;

  content = article;
  measure();
  document.addEventListener("click", handleTocClick, true);
  // 正文被限高后，图片、字体或图表加载仍可能改变内部各块的高度。
  observer = new ResizeObserver(scheduleMeasure);
  observer.observe(article);
  for (const block of article.children) observer.observe(block);
}

onContentUpdated((reason) => {
  if (reason === "beforeUnmount") detach();
  else attach();
});
onMounted(() => {
  attach();
  window.addEventListener("storage", syncUnlock);
});
onBeforeUnmount(() => {
  detach();
  window.removeEventListener("storage", syncUnlock);
});
</script>

<style lang="scss">
#markdown-content:has(> [data-preview-end]) {
  max-height: var(--preview-height);
  overflow: clip;

  // 保留布局供主题目录和重排测量使用，隐藏部分不参与键盘导航。
  > [data-preview-end] ~ * {
    visibility: hidden;
  }
}

.read-more-anchor {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
  padding: 1.75rem 0 1rem;

  &::before,
  &::after {
    content: "";
    flex: 1;
    max-width: 12rem;
    height: 1px;
    background: linear-gradient(to right, transparent, var(--vp-c-border));
  }

  &::after {
    transform: scaleX(-1);
  }
}

.read-more-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0 1.5rem;
  border: 1px solid color-mix(in srgb, var(--vp-c-accent) 30%, transparent);
  border-radius: 2rem;
  background: var(--vp-c-accent-soft);
  color: var(--vp-c-accent);
  font:
    600 1rem/1.4 system-ui,
    sans-serif;
  cursor: pointer;

  &:hover {
    background: color-mix(in srgb, var(--vp-c-accent) 19%, transparent);
  }

  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: no-preference) {
    svg {
      transition: transform 0.16s ease;
    }

    &:hover svg {
      transform: translateY(2px);
    }
  }
}
</style>
