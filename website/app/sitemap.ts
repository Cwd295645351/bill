import type { MetadataRoute } from 'next'
import { getPublishedArticles } from '@/lib/articles'
import { getSiteConfig } from '@/lib/site-config'
import { getPublishedIndexablePages, assertSitePageUniqueness } from '@/lib/site-pages'
import { toAbsoluteUrl } from '@/lib/site-identity'

export const dynamic = 'force-static'

const PRIORITY: Record<string, number> = {
  home: 1,
  features: 0.9,
  scenarios: 0.8,
  help: 0.8,
  about: 0.5,
  privacy: 0.3,
  terms: 0.3,
}

export default function sitemap(): MetadataRoute.Sitemap {
  assertSitePageUniqueness()
  const { siteUrl } = getSiteConfig()
  const pages = getPublishedIndexablePages().map((page) => ({
    url: toAbsoluteUrl(siteUrl, page.path),
    lastModified: page.updatedAt,
    changeFrequency: 'weekly' as const,
    priority: PRIORITY[page.id] ?? 0.7,
  }))
  const articles = getPublishedArticles().map((article) => ({
    url: toAbsoluteUrl(siteUrl, article.path),
    lastModified: article.updatedAt || article.publishedAt,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))
  return [...pages, ...articles]
}
