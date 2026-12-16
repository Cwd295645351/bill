<script setup lang="ts">
import { collectionPageNode } from '~/utils/json-ld'
import { toAbsoluteUrl } from '~/utils/site-identity'

const siteUrl = String(useRuntimeConfig().public.siteUrl || '')

const { data: articles } = await useAsyncData('help-published-list', async () => {
  const list = await queryCollection('help')
    .where('status', '=', '已发布')
    .select('title', 'summary', 'category', 'publishedAt', 'path', 'status')
    .order('publishedAt', 'DESC')
    .all()
  return list.map((item) => ({
    title: item.title,
    summary: item.summary,
    category: item.category,
    publishedAt: item.publishedAt,
    path: item.path,
  }))
})

usePageSeo({
  pageId: 'help',
  jsonLd: articles.value?.length
    ? [
        collectionPageNode({
          name: '记账帮助中心',
          description:
            '家庭怎么一起记账、公共开销怎么分、一句话与截图怎么补记、账本助手怎么问。',
          canonical: toAbsoluteUrl(siteUrl, '/help'),
          items: articles.value.map((item) => ({
            name: item.title,
            url: toAbsoluteUrl(siteUrl, item.path || '/help'),
          })),
        }),
      ]
    : [],
})
</script>

<template>
  <section class="section">
    <div class="container">
      <p class="eyebrow">帮助中心</p>
      <h1>记账帮助：分账、智能补记与年度复盘</h1>
      <p class="lead">
        这些文章按产品里的真实规则来写：账本怎么一起记、公共开销怎么分、一句话和截图怎么补记、预算和家庭资产各管什么，以及电脑和手机该用哪一端。
      </p>

      <div v-if="articles?.length" class="grid-2 list">
        <ArticleCard
          v-for="article in articles"
          :key="article.path"
          :title="article.title"
          :summary="article.summary"
          :category="article.category"
          :published-at="article.publishedAt"
          :to="article.path"
        />
      </div>
      <p v-else class="muted">暂无已发布文章。</p>
    </div>
  </section>
</template>

<style scoped>
.list {
  margin-top: var(--space-6);
}
</style>
