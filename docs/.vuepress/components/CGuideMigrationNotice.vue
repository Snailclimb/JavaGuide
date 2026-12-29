<template>
  <aside class="migration-notice" aria-label="知识星球迁移说明">
    <template v-if="!linksOnly">
      <strong>加入过 JavaGuide 知识星球？</strong>
      <p>
        星球过期了也能领，不用续费。准备开通 CGuide
        会员的同学，记得先领权益，再付款。
      </p>
    </template>
    <div class="actions">
      <a
        href="https://cguide.cn/membership/zsxq/"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span aria-hidden="true">🎁</span> 免费领取老球友权益
      </a>
      <RouteLink to="/about-the-author/cguide.html">
        <span aria-hidden="true">🚀</span> 了解 CGuide
      </RouteLink>
    </div>
    <small v-if="!linksOnly">当前服务和会员权益请以 CGuide 为准。</small>
  </aside>
</template>

<script setup lang="ts">
import { RouteLink } from "vuepress/client";

defineProps<{ linksOnly?: boolean }>();
</script>

<style scoped lang="scss">
.migration-notice {
  margin-block: 1.25rem 1.75rem;
  padding: 1rem 1.25rem;
  border-inline-start: 4px solid var(--vp-c-accent);
  border-radius: 0.5rem;
  background: var(--vp-c-accent-soft);
  line-height: 1.65;

  > strong {
    font-size: 1.08rem;
  }

  p {
    margin-block: 0.5rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
    font-weight: 600;
  }

  small {
    display: block;
    margin-top: 0.75rem;
    color: var(--vp-c-text-mute);
    font-size: 0.875rem;
  }
}
</style>
