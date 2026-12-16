import { getSitePage } from '~/utils/site-pages'
import { getSeoMeta } from '~/utils/seo-meta'
import {
  DEFAULT_DESCRIPTION,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_TYPE,
  OG_IMAGE_WIDTH,
  SITE_NAME,
  normalizeSiteUrl,
  toAbsoluteUrl,
  withBrandTitle,
} from '~/utils/site-identity'
import {
  articleNode,
  breadcrumbListNode,
  breadcrumbsForPath,
  organizationNode,
  websiteNode,
  type JsonLdNode,
} from '~/utils/json-ld'

export interface PageSeoInput {
  /** site-pages 中的页面 id；文章页可自定义 */
  pageId?: string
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
  jsonLd?: JsonLdNode[]
}

/**
 * 统一注入页面 SEO：title / description / canonical / og / robots / JSON-LD / 面包屑
 */
export function usePageSeo(input: PageSeoInput = {}) {
  const config = useRuntimeConfig()
  const route = useRoute()

  const page = input.pageId ? getSitePage(input.pageId) : undefined
  const meta = input.pageId ? getSeoMeta(input.pageId) : undefined

  const rawTitle = input.title ?? page?.title ?? SITE_NAME
  const title = withBrandTitle(rawTitle)
  const description = input.description ?? page?.description ?? DEFAULT_DESCRIPTION
  const path = input.path ?? page?.path ?? route.path
  const siteUrl = normalizeSiteUrl(String(config.public.siteUrl || ''))
  const canonical = toAbsoluteUrl(siteUrl, path)
  const indexable = input.indexable ?? page?.indexable ?? meta?.indexable ?? true
  const ogTitle = withBrandTitle(input.ogTitle ?? meta?.ogTitle ?? title)
  const ogDescription = input.ogDescription ?? meta?.ogDescription ?? description
  const ogType = input.ogType ?? (input.publishedAt ? 'article' : 'website')
  const robots = indexable
    ? 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
    : 'noindex, nofollow'
  const ogImage = toAbsoluteUrl(siteUrl, OG_IMAGE_PATH)
  const crumbs = breadcrumbsForPath(path, rawTitle)

  const graph: JsonLdNode[] = [organizationNode(siteUrl), websiteNode(siteUrl)]
  const crumbsLd = breadcrumbListNode(siteUrl, crumbs)
  if (crumbsLd) graph.push(crumbsLd)
  if (ogType === 'article') {
    graph.push(
      articleNode({
        siteUrl,
        title: rawTitle,
        description,
        canonical,
        publishedAt: input.publishedAt,
        modifiedAt: input.modifiedAt,
        author: input.author,
      }),
    )
  }
  if (input.jsonLd?.length) graph.push(...input.jsonLd)

  useSeoMeta({
    title,
    description,
    ogTitle,
    ogDescription,
    ogType,
    ogUrl: canonical,
    ogSiteName: SITE_NAME,
    ogLocale: 'zh_CN',
    ogImage,
    ogImageSecureUrl: ogImage.startsWith('https:') ? ogImage : undefined,
    ogImageWidth: OG_IMAGE_WIDTH,
    ogImageHeight: OG_IMAGE_HEIGHT,
    ogImageAlt: OG_IMAGE_ALT,
    ogImageType: OG_IMAGE_TYPE,
    twitterCard: 'summary_large_image',
    twitterTitle: ogTitle,
    twitterDescription: ogDescription,
    twitterImage: ogImage,
    twitterImageAlt: OG_IMAGE_ALT,
    articlePublishedTime: input.publishedAt,
    articleModifiedTime: input.modifiedAt || input.publishedAt,
    articleAuthor: input.author,
    articleSection: input.articleSection,
    robots,
  })

  useHead({
    htmlAttrs: { lang: 'zh-CN' },
    link: [{ rel: 'canonical', href: canonical }],
    meta: [{ name: 'format-detection', content: 'telephone=no' }],
    script: [
      {
        key: 'ld-json',
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': graph,
        }),
      },
    ],
  })

  return {
    title,
    description,
    canonical,
    indexable,
    breadcrumbs: crumbs,
  }
}
