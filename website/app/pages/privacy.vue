<script setup lang="ts">
usePageSeo({ pageId: 'privacy' })

const contactEmail = computed(() => String(useRuntimeConfig().public.contactEmail || '').trim())
</script>

<template>
  <section class="section">
    <div class="container prose">
      <p class="eyebrow">合规</p>
      <h1>隐私政策</h1>
      <p>更新日期：2026-12-01</p>
      <p>
        记亿由薪重视你的个人信息与账本数据安全。本政策说明我们如何收集、使用与保护相关信息。浏览官网介绍内容时，无需登录。
      </p>
      <h2>我们收集的信息</h2>
      <p>
        当你注册并使用记账功能时，可能涉及账号信息（用户名、昵称、头像）、账本与成员、收支明细及可选票据照片、预算、计划、家庭资产，以及登录时的安全验证信息。仅浏览官网时，通常只会留下必要的访问日志类技术信息。
      </p>
      <h2>信息如何使用</h2>
      <p>
        我们仅将信息用于提供记账服务、保障系统安全、改进产品体验，以及履行法律法规要求的义务。
      </p>
      <h2>你的选择</h2>
      <p>
        如需访问、更正或删除相关信息，请通过邮箱联系<template v-if="contactEmail">：<a :href="`mailto:${contactEmail}`">{{ contactEmail }}</a></template>。
      </p>
      <p>
        <NuxtLink to="/terms">查看用户协议</NuxtLink>
        ·
        <NuxtLink to="/">返回首页</NuxtLink>
      </p>
    </div>
  </section>
</template>
