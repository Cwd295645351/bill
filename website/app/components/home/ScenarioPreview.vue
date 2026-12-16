<template>
  <section class="section" aria-labelledby="home-scenarios">
    <div class="container">
      <p class="eyebrow">适用场景</p>
      <h2 id="home-scenarios">个人、情侣、家庭和小团队</h2>
      <div class="grid-2">
        <article v-for="item in items" :key="item.title" class="card surface">
          <h3>{{ item.title }}</h3>
          <p>{{ item.desc }}</p>
        </article>
      </div>
      <p class="more">
        <NuxtLink to="/scenarios">看看哪种场景更适合你</NuxtLink>
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
const items = [
  {
    title: '个人',
    desc: '记清自己的收入和分类支出，用年度预算看节奏，年底在电脑上看年度回顾，用资产页看存款、理财和负债。',
  },
  {
    title: '情侣',
    desc: '一起花的选「全部」，一方垫付给另一方的开销把归属人选对。月末按结算建议转账。',
  },
  {
    title: '家庭',
    desc: '创建者邀请家人加入同一本账。公共开支按大家的有效收入分，没有账号的家人也可以记在资产里。',
  },
  {
    title: '小团队',
    desc: '合租、同行或临时小组只把参与的人勾进归属。三人及以上会逐行写出谁转给谁。',
  },
]
</script>

<style scoped>
.card {
  padding: var(--space-5);
}

.card p {
  margin: 0;
}

.more {
  margin-top: var(--space-5);
}
</style>
