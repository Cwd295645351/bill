<template>
  <section class="section" aria-labelledby="home-scenarios">
    <div class="container">
      <p class="eyebrow">适用场景</p>
      <h2 id="home-scenarios">个人、情侣、家庭都适用</h2>
      <div class="grid-3">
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
    desc: '管好自己的日常开销与预算节奏，建立可持续的记账习惯。',
  },
  {
    title: '情侣',
    desc: '共同开销透明可见，减少「谁付了什么」的反复沟通。',
  },
  {
    title: '家庭',
    desc: '家庭账本共享协作，让生活开支有据可查、有账可回。',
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
