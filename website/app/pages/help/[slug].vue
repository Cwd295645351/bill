<script setup lang="ts">
const route = useRoute()
const slug = computed(() => String(route.params.slug || ''))

const { data: article } = await useAsyncData(
  () => `help-${slug.value}`,
  async () => {
    const found = await queryCollection('help')
      .path(`/help/${slug.value}`)
      .where('status', '=', '已发布')
      .first()
    return found
  },
  { watch: [slug] },
)

if (!article.value) {
  throw createError({
    statusCode: 404,
    message: '文章不存在或暂时无法访问',
  })
}

usePageSeo({
  title: article.value.title,
  description: article.value.summary,
  path: article.value.path,
  indexable: true,
  ogTitle: article.value.title,
  ogDescription: article.value.summary,
  ogType: 'article',
  publishedAt: article.value.publishedAt,
  modifiedAt: article.value.updatedAt || article.value.publishedAt,
  author: article.value.author || '记亿由薪',
  articleSection: article.value.category,
})

const { data: related } = await useAsyncData(
  () => `help-related-${slug.value}`,
  async () => {
    const list = await queryCollection('help')
      .where('status', '=', '已发布')
      .where('path', '<>', `/help/${slug.value}`)
      .order('publishedAt', 'DESC')
      .all()
    return list.slice(0, 3).map((item) => ({
      title: item.title,
      to: item.path,
      category: item.category,
    }))
  },
  { watch: [slug] },
)
</script>

<template>
  <article v-if="article" class="section">
    <div class="container">
      <header class="article-head prose">
        <p class="eyebrow">{{ article.category }}</p>
        <h1>{{ article.title }}</h1>
        <p class="lead">{{ article.summary }}</p>
        <p class="meta">
          <time :datetime="article.publishedAt">{{ article.publishedAt }}</time>
          <span v-if="article.author"> · {{ article.author }}</span>
        </p>
      </header>

      <div class="prose article-body">
        <ContentRenderer :value="article" />
      </div>

      <section class="article-cta surface" aria-labelledby="article-cta-title">
        <h2 id="article-cta-title">进入产品继续实践</h2>
        <p>把文章里的方法落到账本里，从今天的一笔记录开始。</p>
        <ConversionCta label="进入产品" />
      </section>

      <RelatedArticles v-if="related?.length" :items="related" />

      <p class="back">
        <NuxtLink to="/help">← 返回帮助中心</NuxtLink>
      </p>
    </div>
  </article>
</template>

<style scoped>
.article-head {
  margin-bottom: var(--space-6);
}

.meta {
  font-size: var(--text-sm);
  color: var(--color-faint);
}

.article-body {
  margin-bottom: var(--space-7);
}

.article-cta {
  padding: var(--space-5);
  margin-top: var(--space-6);
}

.article-cta h2 {
  font-size: var(--text-lg);
}

.back {
  margin-top: var(--space-6);
}
</style>
