<script setup lang="ts">
usePageSeo({ pageId: 'about' })
</script>

<template>
  <section class="section">
    <div class="container prose">
      <p class="eyebrow">关于</p>
      <h1>关于记亿由薪</h1>
      <p>
        记亿由薪是一套支持多人联合记账的系统。每个账本是一套独立的账：成员、收支类型、预算、计划、明细和家庭资产都跟这本账走，换一本账就是另一套数据。
      </p>
      <h2>产品在解决什么</h2>
      <p>
        共同生活里最容易扯不清的，是「谁付的」和「算谁的」不是同一个人。记亿由薪把记账人和归属人分开，公共支出按成员的有效收入分摊，并在概览里写出转账建议。
      </p>
      <p>
        预算用来看当年各类花费的节奏，计划用来记还没买的东西，家庭资产用来看存款、理财、房产和负债。这三块都不会自动变成一笔日常收支。
      </p>
      <h2>可以在哪里用</h2>
      <ul>
        <li>电脑网页：功能最全，包括类型与分账规则、近五年趋势、导出和 AI 批量解析。</li>
        <li>手机浏览器：注册和账号密码登录，适合日常记账、概览、当年预算、计划和家庭资产。</li>
        <li>微信小程序：可注册并绑定微信，之后静默登录；邀请可以直接发微信卡片。</li>
      </ul>
      <h2>适合谁</h2>
      <ul>
        <li>希望把收支、预算和资产记在一处的个人</li>
        <li>需要把共同开销和代付分清的情侣</li>
        <li>希望家庭开支有据可查、并能按收入分摊的家人</li>
        <li>合租、同行或临时小组里需要分摊费用的小团队</li>
      </ul>
      <p>
        <NuxtLink to="/features">了解功能</NuxtLink>
        ·
        <NuxtLink to="/scenarios">看看场景</NuxtLink>
        ·
        <NuxtLink to="/">返回首页</NuxtLink>
      </p>
      <ConversionCta label="立即开始" />
    </div>
  </section>
</template>
