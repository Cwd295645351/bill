import type { MetadataRoute } from 'next'
import { getPublishedArticles } from '@/lib/articles'
import { getAlternatePaths } from '@/lib/i18n'
import { getSiteConfig } from '@/lib/site-config'
import { toAbsoluteUrl } from '@/lib/site-identity'
import { assertSitePageUniqueness, getPublishedIndexablePages } from '@/lib/site-pages'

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

function buildLanguageAlternates(siteUrl: string, path: string) {
  const { zhPath, enPath } = getAlternatePaths(path)
  const zhUrl = toAbsoluteUrl(siteUrl, zhPath)
  const enUrl = toAbsoluteUrl(siteUrl, enPath)
  return {
    languages: {
      'zh-CN': zhUrl,
      en: enUrl,
      'x-default': zhUrl,
    },
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  assertSitePageUniqueness()
  const { siteUrl } = getSiteConfig()

  const zhPages = getPublishedIndexablePages('zh-CN').map((page) => ({
    url: toAbsoluteUrl(siteUrl, page.path),
    lastModified: page.updatedAt,
    changeFrequency: 'weekly' as const,
    priority: PRIORITY[page.id] ?? 0.7,
    alternates: buildLanguageAlternates(siteUrl, page.path),
  }))

  const enPages = getPublishedIndexablePages('en-US').map((page) => ({
    url: toAbsoluteUrl(siteUrl, page.path),
    lastModified: page.updatedAt,
    changeFrequency: 'weekly' as const,
    priority: PRIORITY[page.id] ?? 0.7,
    alternates: buildLanguageAlternates(siteUrl, page.path),
  }))

  const zhArticles = getPublishedArticles('zh-CN').map((article) => ({
    url: toAbsoluteUrl(siteUrl, article.path),
    lastModified: article.updatedAt || article.publishedAt,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
    alternates: buildLanguageAlternates(siteUrl, article.path),
  }))

  const enArticles = getPublishedArticles('en-US').map((article) => ({
    url: toAbsoluteUrl(siteUrl, article.path),
    lastModified: article.updatedAt || article.publishedAt,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
    alternates: buildLanguageAlternates(siteUrl, article.path),
  }))

  return [...zhPages, ...zhArticles, ...enPages, ...enArticles]
}
