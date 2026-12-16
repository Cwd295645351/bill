<script setup lang="ts">
import { faqPageNode, softwareApplicationNode } from '~/utils/json-ld'

const siteUrl = String(useRuntimeConfig().public.siteUrl || '')

usePageSeo({
  pageId: 'home',
  jsonLd: [softwareApplicationNode(siteUrl), faqPageNode()],
})
</script>

<template>
  <div>
    <HomeHeroSection />

    <HomeFeatureSummary />

    <HomeScenarioPreview />

    <HomeFaqSection />

    <section class="section closing" aria-labelledby="home-closing">
      <div class="container closing__panel surface">
        <h2 id="home-closing">准备好把共同开销算清楚了吗？</h2>
        <p class="lead">
          从建一本账、记一笔开始。需要一起记时，由账本创建者发出邀请即可。
        </p>
        <div class="closing__cta">
          <ConversionCta label="立即开始" variant="primary" />
          <ConversionCta label="登录" variant="secondary" />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.closing__panel {
  padding: var(--space-7);
  box-shadow: var(--shadow-soft);
  text-align: left;
}

.closing__cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-5);
}
</style>
