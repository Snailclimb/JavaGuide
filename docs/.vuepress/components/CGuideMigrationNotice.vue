<template>
  <aside class="migration-notice" aria-label="知识星球迁移说明">
    <template v-if="!linksOnly">
      <strong>JavaGuide 实战项目与会员服务已迁移至 CGuide</strong>
      <p>
        我会在 CGuide 继续更新 Java 和 AI
        实战项目、技术专栏，也会亲自帮大家改简历、解答问题。
        加入过知识星球的同学，即使星球已经过期，也可以领取老球友权益。
      </p>
    </template>
    <div class="actions">
      <RouteLink to="/about-the-author/cguide.html">
        <span aria-hidden="true">🚀</span> 了解 CGuide
      </RouteLink>
      <RouteLink to="/about-the-author/cguide.html#老球友如何领取权益">
        <span aria-hidden="true">🎁</span> 领取老球友权益
      </RouteLink>
    </div>
    <small v-if="!linksOnly"
      >以下为原知识星球介绍，当前服务和会员权益请以 CGuide 为准。</small
    >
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

  strong {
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
