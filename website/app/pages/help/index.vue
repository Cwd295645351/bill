<script setup lang="ts">
usePageSeo({ pageId: 'help' })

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
</script>

<template>
  <section class="section">
    <div class="container">
      <p class="eyebrow">帮助中心</p>
      <h1>记账方法与实践</h1>
      <p class="lead">
        这些文章按产品里的真实规则来写：账本怎么一起记、公共开销怎么分、预算和家庭资产各管什么，以及电脑和手机该用哪一端。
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
