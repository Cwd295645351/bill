import { defineContentConfig, defineCollection, z } from '@nuxt/content'
import { defineSitemapSchema } from '@nuxtjs/sitemap/content'

export default defineContentConfig({
  collections: {
    help: defineCollection({
      type: 'page',
      source: 'help/*.md',
      schema: z.object({
        title: z.string(),
        summary: z.string(),
        category: z.string(),
        publishedAt: z.string(),
        updatedAt: z.string().optional(),
        status: z.enum(['草稿', '已发布']),
        author: z.string().optional(),
        sitemap: defineSitemapSchema({
          z,
          name: 'help',
          filter: (entry) => String(entry.status || '') === '已发布',
        }),
      }),
    }),
  },
})
