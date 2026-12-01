<script setup lang="ts">
import { getFooterNavItems } from '~/utils/navigation'

const items = getFooterNavItems()
const year = new Date().getFullYear()
const { public: publicConfig } = useRuntimeConfig()

/** 工信部 ICP 备案号，未配置时不展示 */
const icpNumber = computed(() => publicConfig.icpNumber.trim())
/** 公安联网备案号，未配置时不展示 */
const policeNumber = computed(() => publicConfig.policeNumber.trim())
/** 从备案号中取出查询编号，用于跳转全国互联网安全管理服务平台 */
const policeCode = computed(() => policeNumber.value.match(/\d{8,}/)?.[0] ?? '')
/** 对外联系邮箱，未配置时只保留文案 */
const contactEmail = computed(() => String(publicConfig.contactEmail || '').trim())
</script>

<template>
  <footer class="site-footer">
    <div class="container site-footer__inner">
      <div class="site-footer__brand">
        <p class="site-footer__name">记亿由薪</p>
        <p class="site-footer__tagline">把每一笔收支记清楚，让共同生活更透明。</p>
        <p class="site-footer__contact">
          产品问题请通过邮箱联系<template v-if="contactEmail">：<a :href="`mailto:${contactEmail}`">{{ contactEmail }}</a></template>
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
      <p v-if="icpNumber" class="site-footer__record">
        <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
          {{ icpNumber }}
        </a>
      </p>
      <p v-if="policeNumber" class="site-footer__record">
        <a
          v-if="policeCode"
          :href="`https://beian.mps.gov.cn/#/query/webSearch?code=${policeCode}`"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img src="/police-beian.png" alt="" width="16" height="16" />
          {{ policeNumber }}
        </a>
        <span v-else>
          <img src="/police-beian.png" alt="" width="16" height="16" />
          {{ policeNumber }}
        </span>
      </p>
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

.site-footer__contact a {
  color: var(--color-accent);
  text-decoration: none;
}

.site-footer__contact a:hover {
  text-decoration: underline;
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-5);
}

.site-footer__record a,
.site-footer__record span {
  color: var(--color-muted);
  font-size: var(--text-sm);
  text-decoration: none;
  min-height: var(--touch-min);
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.site-footer__record img {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.site-footer__record a:hover {
  color: var(--color-accent);
  text-decoration: underline;
}

@media (min-width: 768px) {
  .site-footer__inner {
    grid-template-columns: 1.4fr 1fr;
    align-items: start;
  }
}
</style>
