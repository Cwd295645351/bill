<script setup lang="ts">
defineProps<{
  items: Array<{
    title: string
    to: string
    category?: string
  }>
}>()
</script>

<template>
  <aside class="related" aria-labelledby="related-title">
    <h2 id="related-title">继续阅读 / 相关主题</h2>
    <ul>
      <li v-for="item in items" :key="item.to">
        <NuxtLink :to="item.to">
          <span v-if="item.category" class="related__cat">{{ item.category }}</span>
          {{ item.title }}
        </NuxtLink>
      </li>
    </ul>
  </aside>
</template>

<style scoped>
.related {
  margin-top: var(--space-7);
  padding: var(--space-5);
  border-top: 1px solid var(--color-line);
}

.related h2 {
  font-size: var(--text-lg);
}

.related ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-3);
}

.related a {
  color: var(--color-ink);
  text-decoration: none;
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: baseline;
  min-height: var(--touch-min);
}

.related a:hover {
  color: var(--color-accent);
}

.related__cat {
  font-size: var(--text-xs);
  color: var(--color-accent);
  font-weight: 600;
}
</style>
