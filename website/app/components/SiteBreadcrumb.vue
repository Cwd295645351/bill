<script setup lang="ts">
import { breadcrumbsForPath, type BreadcrumbItem } from '~/utils/json-ld'

const route = useRoute()
const slug = computed(() => String(route.params.slug || ''))

const { data: articleTitle } = await useAsyncData(
  () => `seo-breadcrumb-title-${route.path}`,
  async () => {
    if (!route.path.startsWith('/help/') || route.path === '/help') return ''
    const found = await queryCollection('help')
      .path(`/help/${slug.value}`)
      .where('status', '=', '已发布')
      .select('title')
      .first()
    return found?.title || ''
  },
  { watch: [() => route.path] },
)

const crumbs = computed<BreadcrumbItem[]>(() =>
  breadcrumbsForPath(route.path, articleTitle.value || ''),
)
</script>

<template>
  <nav v-if="crumbs.length > 1" class="breadcrumb" aria-label="面包屑">
    <ol>
      <li v-for="(item, index) in crumbs" :key="`${item.label}-${index}`">
        <NuxtLink v-if="item.to && index < crumbs.length - 1" :to="item.to">
          {{ item.label }}
        </NuxtLink>
        <span v-else aria-current="page">{{ item.label }}</span>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.breadcrumb {
  padding-top: var(--space-4);
}

.breadcrumb ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: var(--text-xs);
  color: var(--color-faint);
}

.breadcrumb li {
  display: inline-flex;
  align-items: center;
}

.breadcrumb li:not(:last-child)::after {
  content: '/';
  margin: 0 0.5rem;
  color: var(--color-line);
}

.breadcrumb a {
  color: var(--color-muted);
  text-decoration: none;
}

.breadcrumb a:hover {
  color: var(--color-accent);
}

.breadcrumb [aria-current='page'] {
  color: var(--color-ink);
}
</style>
