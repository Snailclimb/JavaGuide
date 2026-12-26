<template>
  <div class="membership">
    <a
      class="member-card no-external-link-icon"
      href="https://cguide.cn/membership/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="前往 CGuide 会员中心，查看年度会员和永久会员的权益（在新标签页打开）"
    >
      <strong>CGuide 会员中心</strong>
      <span>对比年度会员和永久会员的权益。</span>
      <span class="action vp-external-link-icon">查看会员权益</span>
    </a>
  </div>
</template>

<style scoped lang="scss">
.membership {
  container-type: inline-size;
  margin-block: 20px;
}

.member-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 36px 32px 34px;
  border: 1px solid #cddfea;
  border-radius: 14px;
  background: #edf5fb url("../../images/projects/cguide/blue-mountains.webp")
    no-repeat right 20% / 54% auto;
  color: #395977;
  font:
    400 18px/1.6 -apple-system,
    "PingFang SC",
    system-ui,
    sans-serif;
  text-align: start;

  strong {
    color: #193d5f;
    font-size: 30px;
    line-height: 1.4;
    font-weight: 650;
  }

  &:hover,
  &:focus-visible {
    color: #395977;
    text-decoration: none;
    border-color: #8db2cf;

    .action {
      background: #114870;
    }
  }

  &:focus-visible {
    outline: 2px solid #1b6293;
    outline-offset: 3px;
  }
}

.action {
  --external-link-c-icon: currentColor;

  display: inline-flex;
  align-items: center;
  margin-top: 14px;
  padding: 9px 23px;
  border-radius: 9px;
  background: #1b6293;
  color: white;
  font-size: 20px;
  font-weight: 600;

  &::after {
    width: 1.25em;
    height: 1.25em;
    margin-inline-start: 6px;
  }
}

@container (max-width: 580px) {
  .member-card {
    gap: 6px;
    padding: 22px 18px;
    background-position: right center;
    background-size: 48% auto;
    font-size: 15px;

    strong {
      font-size: 22px;
    }
  }

  .action {
    padding: 9px 14px;
    font-size: 16px;
  }
}

@container (max-width: 440px) {
  .member-card {
    background-position: right bottom -10px;
    background-size: auto 105px;
  }
}
</style>
