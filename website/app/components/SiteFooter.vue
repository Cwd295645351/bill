<script setup lang="ts">
import { getFooterNavItems } from '~/utils/navigation'

const items = getFooterNavItems()
const year = new Date().getFullYear()
</script>

<template>
  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div class="site-footer__brand">
        <p class="site-footer__name">记亿由薪</p>
        <p class="site-footer__tagline">把每一笔收支记清楚，让共同生活更透明。</p>
        <p class="site-footer__contact">
          产品问题请优先通过登录后的产品内反馈渠道联系
        </p>
      </div>

      <nav class="site-footer__nav" aria-label="页脚导航">
        <ul>
          <li v-for="item in items" :key="item.id">
            <NuxtLink :to="item.targetPath">{{ item.label }}</NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
    <div class="container site-footer__copy">
      <p>© {{ year }} 记亿由薪. 保留所有权利。</p>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: auto;
  border-top: 1px solid var(--color-line);
  background: rgba(255, 252, 248, 0.72);
  padding: var(--space-7) 0 var(--space-5);
}

.site-footer__inner {
  display: grid;
  gap: var(--space-5);
}

.site-footer__name {
  margin: 0 0 var(--space-2);
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--color-ink);
}

.site-footer__tagline,
.site-footer__contact,
.site-footer__copy p {
  margin: 0;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.site-footer__contact {
  margin-top: var(--space-3);
  max-width: 22rem;
  line-height: var(--leading-snug);
}

.site-footer__nav ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-5);
}

.site-footer__nav a {
  color: var(--color-ink);
  text-decoration: none;
  min-height: var(--touch-min);
  display: inline-flex;
  align-items: center;
}

.site-footer__nav a:hover {
  color: var(--color-accent);
}

.site-footer__copy {
  margin-top: var(--space-6);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-line);
}

@media (min-width: 768px) {
  .site-footer__inner {
    grid-template-columns: 1.4fr 1fr;
    align-items: start;
  }
}
</style>
