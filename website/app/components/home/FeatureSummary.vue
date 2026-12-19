<template>
  <section class="section section--tight" aria-labelledby="home-features">
    <div class="container">
      <p class="eyebrow">核心能力</p>
      <h2 id="home-features">把日常钱账理顺</h2>
      <p class="lead">从记一笔到月末结算，看清钱花在哪、算在谁头上、该谁转账。</p>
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
    desc: '一个账号可以有多本账，也可以加入别人的账。创建者发出邀请，大家一起记。',
  },
  {
    title: '记账与归属',
    desc: '谁录入、这笔钱算谁的，分开记录。共同开销选「全部」，只有部分人参与就勾选这几个人。',
  },
  {
    title: '概览与分账',
    desc: '按时间看总支出、总消费和总收入。公共支出按有效收入比例分摊，并写出转账建议。电脑上还能按记账归属对照各支出类型。',
  },
  {
    title: '智能补记',
    desc: '一句话、账单截图或多行文本先解析成草稿，核对后再保存。手机也能预填，不会直接入账。',
  },
  {
    title: '年度预算',
    desc: '按支出类型设当年预算，用进度条看节奏。超支只提醒，不会拦住继续记账。',
  },
  {
    title: '计划备忘',
    desc: '想买的、待办的按高、中、低优先级记下。计划不会自动变成一笔支出。',
  },
  {
    title: '家庭资产',
    desc: '登记存款、理财、房产和负债，看净资产。资产和日常收支分开，不参与分账。',
  },
  {
    title: '年度回顾与助手',
    desc: '电脑上按自然年看结构与洞察，也可以用自然语言只读查询账本里的花销和预算。',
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
