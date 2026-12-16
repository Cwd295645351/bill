<template>
  <section class="section section--tight" aria-labelledby="home-faq">
    <div class="container">
      <p class="eyebrow">常见问题</p>
      <h2 id="home-faq">开始前你可能想知道</h2>
      <div class="faq">
        <details v-for="item in items" :key="item.q" class="faq__item surface">
          <summary>{{ item.q }}</summary>
          <p>{{ item.a }}</p>
        </details>
      </div>
      <p class="more">
        更多内容见
        <NuxtLink to="/help">帮助中心</NuxtLink>
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { homeFaqItems } from '~/utils/home-faq'

const items = homeFaqItems
</script>

<style scoped>
.faq {
  display: grid;
  gap: var(--space-3);
  max-width: 46rem;
}

.faq__item {
  padding: var(--space-4) var(--space-5);
}

.faq__item summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--color-ink);
  list-style: none;
}

.faq__item summary::-webkit-details-marker {
  display: none;
}

.faq__item p {
  margin: var(--space-3) 0 0;
}

.more {
  margin-top: var(--space-5);
}
</style>
