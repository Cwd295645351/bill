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
    a: '不需要。介绍和帮助文章可以直接看。要建账本、记账，再登录或注册。',
  },
  {
    q: '电脑、手机和微信小程序都能用吗？',
    a: '可以，三端账号规则相同。电脑网页功能最全，包括类型与分账规则、近五年趋势、导出 Excel 和 AI 批量解析。手机浏览器和微信小程序适合日常记账、看收支概览、管当年预算和计划、登记家庭资产。',
  },
  {
    q: '共同开支是按人头对半吗？',
    a: '按全体成员的有效收入比例分。收入相同、又没有扣减规则时，就是均分。只有其中几个人参与时，勾选这几个人，其他人不用承担。概览会写出转账建议，例如「乙 → 甲 转 100.00 元」。',
  },
  {
    q: '家庭资产和日常记账记在一起吗？',
    a: '两边分开记。资产记的是存款、理财、房产和负债现在值多少；记账记的是日常收支。资产不会自动写入收支，也不参加分账。',
  },
  {
    q: '预算超了还能记吗？计划里的东西会自动入账吗？',
    a: '预算只做提醒，超支后仍可记账。计划只是备忘，实际花钱要再到记账页记一笔。',
  },
  {
    q: '「立即开始」会跳到哪里？',
    a: '进入电脑端登录页。已有账号可以直接登录，也可以在同一页注册。手机浏览器请打开 /mobile/，微信里使用小程序。',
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
