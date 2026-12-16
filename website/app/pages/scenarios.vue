<script setup lang="ts">
usePageSeo({ pageId: 'scenarios' })

const scenarios = [
  {
    title: '个人记账',
    desc: '一个人用，也是同一套账本。把收入和分类支出记下来，年底才有材料可看。',
    points: [
      '支出归属自己，收入选自己。默认分类里已有餐饮、交通、住房、工资等，不够再在电脑上追加。',
      '按年给常花的类型设预算，用进度条看这个月是否偏快。年底在电脑上打开「年度回顾」，看结构和同比，不必自己翻全年明细。',
      '存款、理财和负债记在资产页，和日常流水分开，用来看净资产。',
    ],
    help: { to: '/help/yearly-review', label: '怎么做年度复盘' },
  },
  {
    title: '情侣共同记账',
    desc: '房租、餐饮、旅行放进同一本账。减少「谁付了、算不算共同」的反复对账。',
    points: [
      '谁付款，谁记账。一起吃饭，归属人选「全部」。',
      '一方给另一方买东西：记账人是付款的人，归属人选实际受益的人。这笔在结算里算受益人的支出。',
      '月末打开概览，按结算建议转账。收入差不多、又没配规则时，公共开支就是均分。',
    ],
    help: { to: '/help/couple-budget', label: '看一对具体例子' },
  },
  {
    title: '家庭共享账本',
    desc: '家人各自补记，讨论开销时有据可查。公共部分按大家的有效收入分，而不是只看谁刷的卡。',
    points: [
      '由一人创建账本，在电脑上按家里的习惯调整类型。需要时再配分账规则，例如把社保从收入里扣掉，或按共同出行天数扣减。',
      '创建者把邀请发给家人。对方登录后加入，就能记账。',
      '没有登录账号的长辈，可以在资产页另外加一个名字，用来登记他名下的存款或房产。',
    ],
    help: { to: '/help/family-shared-ledger', label: '家庭账本的约定' },
  },
  {
    title: '小团队费用分摊',
    desc: '合租、同行、临时小组把共同费用放进一本账。只让参与的人承担。',
    points: [
      '三个人的账里只有两个人吃饭，归属人勾选这两个人，第三个人不承担。',
      '全体一起的开销选「全部」。结算按当前成员计算，并逐行写出谁转给谁。',
      '适合小范围分摊。报销进度、类型配置、导出、批量解析和账单截图在电脑上操作；路上补记可用手机一句话或截图预填。',
    ],
    help: { to: '/help/how-settlement-works', label: '多人时结算怎么读' },
  },
]
</script>

<template>
  <div>
    <section class="section">
      <div class="container">
        <p class="eyebrow">适用场景</p>
        <h1>个人记账、情侣分账与家庭共享账本</h1>
        <p class="lead">
          无论是一个人记账，还是和伴侣、家人、同伴分摊开销，都用同一套规则：谁付的、算谁的、公共部分按有效收入分。
        </p>
      </div>
    </section>

    <section class="section section--tight" aria-labelledby="scenario-list">
      <div class="container">
        <h2 id="scenario-list" class="visually-hidden">场景列表</h2>
        <div class="grid-2">
          <article v-for="item in scenarios" :key="item.title" class="card surface">
            <h2>{{ item.title }}</h2>
            <p>{{ item.desc }}</p>
            <ul>
              <li v-for="point in item.points" :key="point">{{ point }}</li>
            </ul>
            <p class="card__more">
              <NuxtLink :to="item.help.to">{{ item.help.label }}</NuxtLink>
            </p>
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

.card ul {
  margin: 0;
  padding-left: 1.15rem;
  color: var(--color-muted);
}

.card li + li {
  margin-top: var(--space-2);
}

.card__more {
  margin: var(--space-4) 0 0;
  font-size: var(--text-sm);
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
