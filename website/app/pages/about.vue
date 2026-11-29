<script setup lang="ts">
usePageSeo({ pageId: 'about' })
</script>

<template>
  <section class="section">
    <div class="container prose">
      <p class="eyebrow">关于</p>
      <h1>关于记亿由薪</h1>
      <p>
        记亿由薪是一款面向个人、情侣与家庭的简洁记账产品。我们相信：把钱账记清楚，是共同生活里最朴素、也最必要的信任基础之一。
      </p>
      <h2>产品定位</h2>
      <p>
        我们不做夸张承诺，也不堆砌干扰阅读的宣传。这里先讲清楚产品是什么、适合谁、怎么开始；真正记账时，登录后即可使用共享账本与日常记录能力。
      </p>
      <h2>目标用户</h2>
      <ul>
        <li>希望建立稳定记账习惯的个人用户</li>
        <li>需要共同开销透明的情侣</li>
        <li>希望家庭开支有据可查的家庭成员</li>
      </ul>
      <p>
        <NuxtLink to="/features">了解功能</NuxtLink>
        ·
        <NuxtLink to="/">返回首页</NuxtLink>
      </p>
      <ConversionCta label="立即开始" />
    </div>
  </section>
</template>
