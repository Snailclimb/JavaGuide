<template>
  <Teleport v-if="isMounted" to="body">
    <transition name="image-preview-fade">
      <div
        v-if="previewImage"
        class="image-preview-mask"
        :class="{
          'image-preview-diagram': previewImage.diagram,
          'image-preview-figure': previewImage.figure,
        }"
        role="dialog"
        aria-modal="true"
        @click.self="closePreview"
      >
        <button
          class="image-preview-close"
          type="button"
          aria-label="关闭图片预览"
          @click="closePreview"
        >
          ×
        </button>
        <div class="image-preview-content" @click.self="closePreview">
          <img
            class="image-preview-img"
            :src="previewImage.src"
            :alt="previewImage.alt"
            @click.stop
          />
        </div>
        <span
          v-if="previewImage.diagram || previewImage.figure"
          class="image-preview-hint"
        >
          左右滑动查看全图
        </span>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";

interface PreviewImage {
  src: string;
  alt: string;
  diagram: boolean;
  figure: boolean;
}

const CONTENT_SELECTOR =
  "#markdown-content, .theme-hope-content, .vp-page-content, .vp-content";
const IMAGE_SELECTOR = "img:not([no-view])";

const isMounted = ref(false);
const previewImage = ref<PreviewImage | null>(null);

const getPreviewableImage = (
  target: EventTarget | null,
): HTMLImageElement | null => {
  if (!(target instanceof Element)) return null;

  const img = target.closest(IMAGE_SELECTOR);
  if (!(img instanceof HTMLImageElement)) return null;
  if (!img.closest(CONTENT_SELECTOR)) return null;
  if (img.closest("a")) return null;

  return img;
};

const closePreview = () => {
  previewImage.value = null;
};

const handleClick = (event: MouseEvent) => {
  const img = getPreviewableImage(event.target);
  if (!img) return;

  const src = img.currentSrc || img.src;
  if (!src) return;

  event.preventDefault();
  previewImage.value = {
    src,
    alt: img.alt || "图片预览",
    diagram: img.matches(".go-diagram, .scrollable-figure"),
    figure: img.classList.contains("article-figure"),
  };
};

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") closePreview();
};

watch(previewImage, (image) => {
  if (typeof document === "undefined") return;

  document.documentElement.classList.toggle(
    "image-preview-open",
    Boolean(image),
  );
});

onMounted(() => {
  isMounted.value = true;

  document.addEventListener("click", handleClick);
  document.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClick);
  document.removeEventListener("keydown", handleKeydown);
  document.documentElement.classList.remove("image-preview-open");
});
</script>

<style scoped lang="scss">
:global(
  #markdown-content :not(a) > img:not([no-view]),
  .theme-hope-content :not(a) > img:not([no-view]),
  .vp-page-content :not(a) > img:not([no-view]),
  .vp-content :not(a) > img:not([no-view])
) {
  cursor: zoom-in;
}

:global(.image-preview-open) {
  overflow: hidden;
}

.image-preview-mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  background: rgb(0 0 0 / 82%);
  cursor: zoom-out;
}

.image-preview-content {
  display: contents;
}

.image-preview-img {
  display: block;
  max-width: min(100%, 1280px);
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 18px 48px rgb(0 0 0 / 35%);
  cursor: default;
}

@mixin scrollable-preview {
  // 空间足够时自动居中，溢出时从图的左上角开始滚动。
  .image-preview-img {
    flex: none;
    width: clamp(720px, 100%, 1080px);
    max-width: none;
    max-height: none;
    margin: auto;
  }
}

.image-preview-diagram {
  overflow: auto;
  overscroll-behavior: contain;
  align-items: flex-start;
  justify-content: flex-start;
  @include scrollable-preview;
}

.image-preview-hint {
  display: none;
  color: #fff;
  font-size: 14px;
  text-align: center;
  pointer-events: none;
}

.image-preview-diagram .image-preview-hint {
  @media (max-width: 751px) and (min-height: 480px) {
    position: fixed;
    inset-inline: 0;
    bottom: max(24px, env(safe-area-inset-bottom));
    display: block;
  }
}

.image-preview-close {
  position: fixed;
  z-index: 1;
  top: 16px;
  right: 16px;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  color: #fff;
  background: rgb(255 255 255 / 16%);
  font-size: 30px;
  line-height: 38px;
  cursor: pointer;
}

.image-preview-close:hover {
  background: rgb(255 255 255 / 24%);
}

.image-preview-fade-enter-active,
.image-preview-fade-leave-active {
  transition: opacity 0.16s ease;
}

.image-preview-fade-enter-from,
.image-preview-fade-leave-to {
  opacity: 0;
}

@media (max-width: 719px) {
  .image-preview-mask {
    padding: 16px;
  }

  // 将按钮和提示留在图外，避免长截图滚动时遮住文字。
  .image-preview-figure {
    padding: 56px 0 0;
    @include scrollable-preview;

    .image-preview-content {
      box-sizing: border-box;
      display: flex;
      align-items: flex-start;
      width: 100%;
      height: 100%;
      padding: 0 16px 16px;
      overflow: auto;
      overscroll-behavior: contain;
    }

    .image-preview-close {
      top: 8px;
    }

    .image-preview-hint {
      position: absolute;
      top: 0;
      display: block;
      line-height: 56px;
    }
  }
}
</style>
