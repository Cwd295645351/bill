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
const items = [
  {
    q: '需要登录才能浏览官网吗？',
    a: '不需要。官网内容可直接阅读；若要开始记账，再登录或注册即可。',
  },
  {
    q: '「立即开始」会跳到哪里？',
    a: '会进入登录页。你可以登录已有账号，或在同一页面完成注册。',
  },
  {
    q: '支持多人共用一个账本吗？',
    a: '支持。共享账本适合情侣与家庭共同记录开销，并保持各自视角清晰。',
  },
]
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
