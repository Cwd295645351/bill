<script setup lang="ts">
usePageSeo({ pageId: 'features' })

const features = [
  {
    id: 'shared-ledger',
    title: '共享账本',
    desc: '创建家庭或情侣账本，邀请成员共同记账。权限清晰，协作不混乱。',
  },
  {
    id: 'records',
    title: '收支记录',
    desc: '分类明确、录入轻量，支持日常补记与历史回顾，让记录成为习惯而非负担。',
  },
  {
    id: 'reports',
    title: '报表趋势',
    desc: '用月度与更长时间视角看清收入支出结构，发现真正影响结余的项目。',
  },
  {
    id: 'assets',
    title: '资产视角',
    desc: '把资产概况与日常收支放在一起看，更清楚钱从哪来、落到哪里。',
  },
]
</script>

<template>
  <div>
    <section class="section">
      <div class="container">
        <p class="eyebrow">功能说明</p>
        <h1>把记账做成可持续的日常</h1>
        <p class="lead">
          记亿由薪聚焦「记清楚、看明白、一起用」，用下面几项能力把日常钱账理顺。
        </p>
        <nav class="anchors" aria-label="功能锚点">
          <a v-for="item in features" :key="item.id" :href="`#${item.id}`">{{ item.title }}</a>
        </nav>
      </div>
    </section>

    <section
      v-for="item in features"
      :id="item.id"
      :key="item.id"
      class="section section--tight feature"
      :aria-labelledby="`${item.id}-title`"
    >
      <div class="container feature__panel surface">
        <h2 :id="`${item.id}-title`">{{ item.title }}</h2>
        <p>{{ item.desc }}</p>
        <p class="feature__links">
          <NuxtLink to="/scenarios">查看适用场景</NuxtLink>
          ·
          <NuxtLink to="/help">阅读帮助文章</NuxtLink>
          ·
          <NuxtLink to="/">返回首页</NuxtLink>
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <ConversionCta label="立即开始" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.anchors {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3) var(--space-4);
  margin-top: var(--space-5);
}

.anchors a {
  color: var(--color-ink);
}

.feature__panel {
  padding: var(--space-6);
}

.feature__links {
  margin-top: var(--space-4);
  margin-bottom: 0;
  font-size: var(--text-sm);
}
</style>
