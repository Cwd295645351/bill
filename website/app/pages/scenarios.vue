<script setup lang="ts">
usePageSeo({ pageId: 'scenarios' })

const scenarios = [
  {
    title: '个人记账',
    desc: '建立稳定的收支节奏，看清固定开销与弹性消费，为预算和年度复盘打底。',
  },
  {
    title: '情侣共同记账',
    desc: '共同生活的房租、餐饮、旅行等开销放进同一账本，减少反复对账。',
  },
  {
    title: '家庭共享账本',
    desc: '家庭成员协作记录日常开支，重要决策时有据可查，沟通更理性。',
  },
]
</script>

<template>
  <div>
    <section class="section">
      <div class="container">
        <p class="eyebrow">适用场景</p>
        <h1>找到适合你的记账方式</h1>
        <p class="lead">
          无论是一个人精算，还是和伴侣、家人一起管钱，记亿由薪都尽量保持简洁克制。
        </p>
      </div>
    </section>

    <section class="section section--tight" aria-labelledby="scenario-list">
      <div class="container">
        <h2 id="scenario-list" class="visually-hidden">场景列表</h2>
        <div class="grid-3">
          <article v-for="item in scenarios" :key="item.title" class="card surface">
            <h2>{{ item.title }}</h2>
            <p>{{ item.desc }}</p>
          </article>
        </div>
        <p class="links">
          想了解具体能力？前往
          <NuxtLink to="/features">功能说明</NuxtLink>
          ；需要实践方法？前往
          <NuxtLink to="/help">帮助中心</NuxtLink>。
        </p>
        <div class="cta-row">
          <ConversionCta label="立即开始" />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.card {
  padding: var(--space-5);
}

.card h2 {
  font-size: var(--text-xl);
}

.card p {
  margin: 0;
}

.links {
  margin-top: var(--space-6);
}

.cta-row {
  margin-top: var(--space-5);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>
