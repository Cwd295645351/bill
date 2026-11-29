import { defineContentConfig, defineCollection, z } from '@nuxt/content'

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
        status: z.enum(['草稿', '已发布']),
        author: z.string().optional(),
      }),
    }),
  },
})
