<script setup lang="ts">
defineProps<{
  title: string
  summary: string
  category: string
  publishedAt: string
  to: string
}>()
</script>

<template>
  <article class="article-card surface">
    <p class="article-card__meta">
      <span>{{ category }}</span>
      <time :datetime="publishedAt">{{ publishedAt }}</time>
    </p>
    <h2>
      <NuxtLink :to="to">{{ title }}</NuxtLink>
    </h2>
    <p>{{ summary }}</p>
    <NuxtLink class="article-card__more" :to="to">阅读全文</NuxtLink>
  </article>
</template>

<style scoped>
.article-card {
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.article-card__meta {
  margin: 0;
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  font-size: var(--text-xs);
  color: var(--color-faint);
}

.article-card h2 {
  font-size: var(--text-lg);
  margin: 0;
}

.article-card h2 a {
  color: var(--color-ink);
  text-decoration: none;
}

.article-card h2 a:hover {
  color: var(--color-accent);
}

.article-card p {
  margin: 0;
}

.article-card__more {
  font-weight: 600;
  font-size: var(--text-sm);
}
</style>
