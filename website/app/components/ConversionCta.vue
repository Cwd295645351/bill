<script setup lang="ts">
import { PC_LOGIN_PATH } from '~/utils/navigation'

const props = withDefaults(
  defineProps<{
    label?: string
    variant?: 'primary' | 'secondary' | 'ghost'
    /** 错误回流等场景：直接展示软提示（非常驻业务失败说明） */
    softHint?: boolean
  }>(),
  {
    label: '立即开始',
    variant: 'primary',
    softHint: false,
  },
)

const href = PC_LOGIN_PATH
const HINT_KEY = 'website-cta-login-attempt'
const returnedHint = ref(false)

const showHint = computed(() => props.softHint || returnedHint.value)

function markAttempt() {
  if (!import.meta.client) return
  try {
    sessionStorage.setItem(HINT_KEY, '1')
  } catch {
    // 忽略隐私模式等存储失败
  }
}

function maybeShowReturnedHint() {
  if (!import.meta.client) return
  try {
    if (sessionStorage.getItem(HINT_KEY) === '1') {
      returnedHint.value = true
      sessionStorage.removeItem(HINT_KEY)
    }
  } catch {
    // ignore
  }
}

function dismissHint() {
  returnedHint.value = false
}

onMounted(() => {
  maybeShowReturnedHint()
  window.addEventListener('pageshow', maybeShowReturnedHint)
})

onBeforeUnmount(() => {
  if (import.meta.client) {
    window.removeEventListener('pageshow', maybeShowReturnedHint)
  }
})
</script>

<template>
  <div class="cta-wrap">
    <a
      class="cta"
      :class="[`cta--${props.variant}`]"
      :href="href"
      rel="noopener"
      @click="markAttempt"
    >
      {{ props.label }}
    </a>
    <p v-if="showHint" class="cta-hint" role="status">
      若暂时打不开登录页，可稍后重试，或先继续浏览官网。
      <button
        v-if="returnedHint && !props.softHint"
        type="button"
        class="cta-hint__dismiss"
        @click="dismissHint"
      >
        知道了
      </button>
    </p>
  </div>
</template>

<style scoped>
.cta-wrap {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
}

.cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--touch-min);
  min-width: 7.5rem;
  padding: 0.75rem 1.35rem;
  border-radius: 999px;
  font-weight: 600;
  font-size: var(--text-sm);
  text-decoration: none;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.cta:hover {
  transform: translateY(-1px);
}

.cta--primary {
  background: var(--color-accent);
  color: #fff;
  border: 1px solid var(--color-accent);
}

.cta--primary:hover {
  background: var(--color-accent-dark);
  color: #fff;
}

.cta--secondary {
  background: var(--color-surface);
  color: var(--color-accent);
  border: 1px solid var(--color-line);
}

.cta--secondary:hover {
  border-color: var(--color-accent);
  color: var(--color-accent-dark);
}

.cta--ghost {
  background: transparent;
  color: var(--color-ink);
  border: 1px solid transparent;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.cta-hint {
  margin: 0;
  max-width: 20rem;
  font-size: var(--text-xs);
  color: var(--color-faint);
  line-height: var(--leading-snug);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.75rem;
}

.cta-hint__dismiss {
  border: 0;
  background: transparent;
  color: var(--color-accent);
  font: inherit;
  font-size: var(--text-xs);
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
  text-underline-offset: 0.15em;
}
</style>
