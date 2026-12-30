import type { Metadata } from 'next'
import { getAlternatePaths, type WebsiteLocale } from './i18n'
import { getSiteConfig } from './site-config'
import { getSeoMeta } from './seo-meta'
import { getSitePage } from './site-pages'
import {
  getAlternateOgLocale,
  getDefaultDescription,
  getOgImageAlt,
  getOgLocale,
  getSiteName,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_TYPE,
  OG_IMAGE_WIDTH,
  toAbsoluteUrl,
  withBrandTitle,
} from './site-identity'

export interface PageSeoInput {
  /** site-pages 中的页面 id；文章页可自定义 */
  pageId?: string
  locale?: WebsiteLocale
  title?: string
  description?: string
  path?: string
  indexable?: boolean
  ogTitle?: string
  ogDescription?: string
  ogType?: 'website' | 'article'
  publishedAt?: string
  modifiedAt?: string
  author?: string
  articleSection?: string
}

/**
 * 按 pageId 或覆盖字段组装 Next.js Metadata。
 * 规范链接为绝对地址；HTML 页带尾斜杠；可索引页附带中英文 hreflang；不可索引页关闭收录。
 */
export function buildPageMetadata(input: PageSeoInput = {}): Metadata {
  const locale: WebsiteLocale = input.locale ?? 'zh-CN'
  const { siteUrl } = getSiteConfig()
  const page = input.pageId ? getSitePage(input.pageId, locale) : undefined
  const meta = input.pageId ? getSeoMeta(input.pageId, locale) : undefined

  const siteName = getSiteName(locale)
  const rawTitle = input.title ?? page?.title ?? siteName
  const title = withBrandTitle(rawTitle, locale)
  const description = input.description ?? page?.description ?? getDefaultDescription(locale)
  const path = input.path ?? page?.path ?? (locale === 'en-US' ? '/en/' : '/')
  const canonical = toAbsoluteUrl(siteUrl, path)
  const indexable = input.indexable ?? page?.indexable ?? meta?.indexable ?? true
  const ogTitle = withBrandTitle(input.ogTitle ?? meta?.ogTitle ?? title, locale)
  const ogDescription = input.ogDescription ?? meta?.ogDescription ?? description
  const ogType = input.ogType ?? (input.publishedAt ? 'article' : 'website')
  const ogImage = toAbsoluteUrl(siteUrl, OG_IMAGE_PATH)

  const { zhPath, enPath } = getAlternatePaths(path)
  const zhUrl = toAbsoluteUrl(siteUrl, zhPath)
  const enUrl = toAbsoluteUrl(siteUrl, enPath)

  return {
    title,
    description,
    alternates: indexable
      ? {
          canonical,
          languages: {
            'zh-CN': zhUrl,
            en: enUrl,
            'x-default': zhUrl,
          },
        }
      : { canonical },
    robots: indexable
      ? {
          index: true,
          follow: true,
          'max-snippet': -1,
          'max-image-preview': 'large',
          'max-video-preview': -1,
        }
      : { index: false, follow: false },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      type: ogType,
      url: canonical,
      siteName,
      locale: getOgLocale(locale),
      alternateLocale: [getAlternateOgLocale(locale)],
      images: [
        {
          url: ogImage,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          alt: getOgImageAlt(locale),
          type: OG_IMAGE_TYPE,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      images: [ogImage],
    },
    ...(input.publishedAt
      ? {
          other: {
            'article:published_time': input.publishedAt,
            'article:modified_time': input.modifiedAt || input.publishedAt,
            ...(input.author ? { 'article:author': input.author } : {}),
            ...(input.articleSection ? { 'article:section': input.articleSection } : {}),
          },
        }
      : {}),
  }
}

export function getCanonical(path: string): string {
  return toAbsoluteUrl(getSiteConfig().siteUrl, path)
}
