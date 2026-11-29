<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

usePageSeo({
  pageId: 'error',
  title: props.error?.statusCode === 404 ? '页面未找到' : '出错了',
  description: '你访问的页面不存在或暂时不可用，可返回首页或其他页面继续浏览。',
  path: '/error',
  indexable: false,
})

const links = [
  { label: '返回首页', to: '/' },
  { label: '功能说明', to: '/features' },
  { label: '适用场景', to: '/scenarios' },
  { label: '帮助中心', to: '/help' },
  { label: '关于产品', to: '/about' },
]

function handleClear() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="error-page">
    <div class="container error-page__panel surface">
      <p class="eyebrow">{{ error?.statusCode || 500 }}</p>
      <h1>{{ error?.statusCode === 404 ? '页面未找到' : '出了点问题' }}</h1>
      <p class="lead">
        {{ error?.statusMessage || '你访问的内容不存在、已下线，或暂时无法打开。' }}
        可以从下面回到首页或其他页面继续浏览。
      </p>
      <div class="error-page__actions">
        <button class="back-home" type="button" @click="handleClear">返回首页</button>
        <ConversionCta label="登录" variant="secondary" soft-hint />
      </div>
      <nav class="error-page__links" aria-label="回流链接">
        <NuxtLink v-for="link in links" :key="link.to" :to="link.to">
          {{ link.label }}
        </NuxtLink>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.error-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: var(--space-7) 0;
}

.error-page__panel {
  padding: var(--space-7);
  box-shadow: var(--shadow-soft);
  max-width: 40rem;
}

.error-page__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: flex-start;
  margin: var(--space-5) 0;
}

.back-home {
  min-height: var(--touch-min);
  padding: 0 1.25rem;
  border-radius: 999px;
  border: 0;
  background: var(--color-accent);
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.error-page__links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-4);
}

.error-page__links a {
  color: var(--color-ink);
}
</style>
