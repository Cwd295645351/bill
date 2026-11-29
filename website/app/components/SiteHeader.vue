<script setup lang="ts">
import { getTopNavItems } from '~/utils/navigation'

const items = getTopNavItems()
const route = useRoute()
const open = ref(false)

const primaryItems = computed(() => items.filter((i) => !i.external))
const actionItems = computed(() => items.filter((i) => i.external))

watch(
  () => route.path,
  () => {
    open.value = false
  },
)

function isActive(path: string) {
  if (path === '/') return route.path === '/'
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <header class="site-header">
    <div class="container site-header__inner">
      <NuxtLink class="brand" to="/" aria-label="记亿由薪首页">
        <img class="brand__mark" src="/brand-mark.svg" width="36" height="36" alt="" />
        <span class="brand__name">记亿由薪</span>
      </NuxtLink>

      <button
        class="menu-toggle"
        type="button"
        :aria-expanded="open"
        aria-controls="site-nav"
        @click="open = !open"
      >
        {{ open ? '关闭' : '菜单' }}
      </button>

      <nav id="site-nav" class="nav" :class="{ 'nav--open': open }" aria-label="主导航">
        <ul class="nav__list">
          <li v-for="item in primaryItems" :key="item.id">
            <NuxtLink
              class="nav__link"
              :class="{ 'nav__link--active': isActive(item.targetPath) }"
              :to="item.targetPath"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
        <div class="nav__actions">
          <a
            v-for="item in actionItems"
            :key="item.id"
            class="nav__action"
            :class="{ 'nav__action--primary': item.label === '立即开始' }"
            :href="item.targetPath"
            rel="noopener"
          >
            {{ item.label }}
          </a>
        </div>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  height: var(--header-h);
  border-bottom: 1px solid rgba(236, 234, 228, 0.9);
  background: rgba(246, 245, 242, 0.88);
  backdrop-filter: blur(12px);
}

.site-header__inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  text-decoration: none;
  color: var(--color-ink);
}

.brand__mark {
  border-radius: 10px;
  box-shadow: 0 4px 14px rgba(31, 111, 91, 0.18);
}

.brand__name {
  font-family: var(--font-display);
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.menu-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--touch-min);
  padding: 0 0.9rem;
  border: 1px solid var(--color-line);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  cursor: pointer;
}

.nav {
  display: none;
  position: absolute;
  left: 0;
  right: 0;
  top: var(--header-h);
  padding: var(--space-4);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
  flex-direction: column;
  gap: var(--space-4);
}

.nav--open {
  display: flex;
}

.nav__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nav__link {
  display: flex;
  align-items: center;
  min-height: var(--touch-min);
  padding: 0 0.75rem;
  color: var(--color-muted);
  text-decoration: none;
  border-radius: var(--radius-sm);
}

.nav__link--active,
.nav__link:hover {
  color: var(--color-ink);
  background: var(--color-accent-soft);
}

.nav__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.nav__action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--touch-min);
  padding: 0 1rem;
  border-radius: 999px;
  text-decoration: none;
  color: var(--color-ink);
  border: 1px solid var(--color-line);
  background: var(--color-surface);
  font-weight: 600;
  font-size: var(--text-sm);
}

.nav__action--primary {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: #fff;
}

@media (min-width: 960px) {
  .menu-toggle {
    display: none;
  }

  .nav {
    display: flex;
    position: static;
    flex-direction: row;
    align-items: center;
    padding: 0;
    border: 0;
    background: transparent;
    gap: var(--space-5);
  }

  .nav__list {
    flex-direction: row;
    align-items: center;
    gap: 0.15rem;
  }

  .nav__link {
    min-height: 2.25rem;
  }
}
</style>
