<template>
  <section class="section section--tight" aria-labelledby="home-features">
    <div class="container">
      <p class="eyebrow">核心能力</p>
      <h2 id="home-features">把日常钱账理顺</h2>
      <p class="lead">从记账到复盘，几步看清钱花在哪里，和谁一起花。</p>
      <div class="grid-3">
        <article v-for="item in items" :key="item.title" class="card surface">
          <h3>{{ item.title }}</h3>
          <p>{{ item.desc }}</p>
        </article>
      </div>
      <p class="more">
        <NuxtLink to="/features">查看完整功能说明</NuxtLink>
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
const items = [
  {
    title: '共享账本',
    desc: '一人建账、多人协作，共同开销不再靠口头对账。',
  },
  {
    title: '收支记录',
    desc: '分类清晰、录入轻量，补记历史也不会打断节奏。',
  },
  {
    title: '报表与趋势',
    desc: '月度与年度视角帮你看见结构，而不是只看余额。',
  },
]
</script>

<style scoped>
.card {
  padding: var(--space-5);
}

.card h3 {
  margin-bottom: var(--space-2);
}

.card p {
  margin: 0;
}

.more {
  margin-top: var(--space-5);
}
</style>
