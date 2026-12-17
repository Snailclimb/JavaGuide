<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="unlock-modal"
      aria-labelledby="unlock-title"
      aria-describedby="unlock-instructions"
      @close="emit('close')"
      @click.self="dialog?.close()"
    >
      <form @submit.prevent="submit">
        <button
          type="button"
          class="close-btn"
          aria-label="关闭"
          @click="dialog?.close()"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="m4 4 10 10M14 4 4 14"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
            />
          </svg>
        </button>
        <h2 id="unlock-title" tabindex="-1" autofocus>解锁阅读全文</h2>
        <p id="unlock-instructions">
          微信扫码或搜索公众号 <strong>JavaGuide</strong><br />
          关注后回复<strong>「验证码」</strong>即可获取
        </p>
        <img
          class="qr-image"
          :src="config.qrCodeUrl"
          alt="JavaGuide 微信公众号二维码"
          width="176"
          height="176"
        />
        <div class="input-wrapper">
          <input
            ref="input"
            v-model.trim="code"
            class="unlock-input"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="4"
            aria-label="4 位验证码"
            placeholder="输入 4 位验证码"
            :aria-invalid="!!error"
            :aria-describedby="error ? 'unlock-error' : undefined"
            @input="error = ''"
          />
          <button class="unlock-btn" type="submit">立即解锁</button>
        </div>
        <p v-if="error" id="unlock-error" role="alert">{{ error }}</p>
        <p class="unlock-note">验证一次，即可在当前浏览器畅读全站</p>
      </form>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { unlockConfig as config } from "../../features/unlock/config";

const emit = defineEmits<{ close: []; unlock: [] }>();
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const code = ref("");
const error = ref("");

function submit() {
  if (code.value === config.code) {
    emit("unlock");
    return;
  }
  error.value =
    code.value.length < 4
      ? "请输入完整的 4 位验证码"
      : "验证码有误，请重新输入";
  input.value?.focus();
  input.value?.select();
}

onMounted(() => {
  dialog.value?.showModal();
  // 手机先展示二维码，避免打开时软键盘挡住说明。
  if (window.matchMedia("(pointer: fine) and (min-width: 768px)").matches)
    input.value?.focus();
});
onBeforeUnmount(() => dialog.value?.close());
</script>

<style lang="scss" scoped>
:global(html:has(.unlock-modal[open])) {
  overflow: hidden;
  scrollbar-gutter: stable;
}

.unlock-modal {
  box-sizing: border-box;
  width: min(400px, 100% - 24px);
  max-width: none;
  max-height: calc(100vh - 24px);
  max-height: calc(100dvh - 24px);
  margin: auto;
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--vp-c-divider);
  border-radius: 18px;
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text);
  box-shadow: 0 16px 60px rgb(0 0 0 / 22%);
  font:
    400 15px/1.65 system-ui,
    sans-serif;
  text-align: center;

  &::backdrop {
    background: rgb(12 23 38 / 50%);
    backdrop-filter: blur(3px);
  }

  form {
    display: grid;
    align-items: center;
    gap: 12px;
    padding: 26px clamp(16px, 5vw, 32px) 22px;
  }

  h2,
  p {
    margin: 0;
    padding: 0;
    border: none;
    font-family: inherit;
  }

  h2 {
    font-size: 21px;
    line-height: 1.4;
    outline: none;
  }

  strong {
    color: var(--vp-c-accent);
    white-space: nowrap;
  }

  button {
    border: none;
    cursor: pointer;
    font: inherit;
  }

  button:focus-visible,
  input:focus {
    outline: 2px solid var(--vp-c-accent);
    outline-offset: 2px;
  }
}

.close-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: transparent;
  color: var(--vp-c-text-mute);

  &:hover {
    background: var(--vp-c-control-hover);
    color: var(--vp-c-text);
  }
}

.qr-image {
  justify-self: center;
  margin: 4px 0 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: #fff;
}

.input-wrapper {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}

.unlock-input,
.unlock-btn {
  box-sizing: border-box;
  min-width: 0;
  min-height: 44px;
  border-radius: 9px;
}

.unlock-input {
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg);
  color: var(--vp-c-text);
  font: inherit;
  font-size: 16px;
  text-align: center;

  &::placeholder {
    color: var(--vp-c-text-mute);
    font-size: 14px;
  }
}

.unlock-modal .unlock-btn {
  padding: 0 18px;
  background: #17679f;
  color: #fff;
  font-weight: 600;

  &:hover {
    background: #125584;
  }

  &:active {
    background: #10456b;
  }
}

.unlock-note,
#unlock-error {
  color: var(--vp-c-text-mute);
  font-size: 13px;
}

#unlock-error {
  color: #c82c36;
  [data-theme="dark"] & {
    color: #ff9595;
  }
}

@media (min-width: 560px) and (max-height: 520px) {
  .unlock-modal {
    width: min(576px, 100% - 24px);

    form {
      grid-template-columns: auto minmax(0, 1fr);
      column-gap: 24px;
      padding: 20px 24px;
    }
  }

  .qr-image {
    grid-column: 1;
    grid-row: 1 / span 5;
    margin: 0;
  }
}

@media (max-width: 359px) {
  .unlock-modal {
    font-size: 14px;
  }

  .unlock-modal .unlock-btn {
    padding: 0 12px;
  }
}
</style>
