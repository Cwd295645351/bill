import { getSitePage } from '~/utils/site-pages'
import { getSeoMeta } from '~/utils/seo-meta'

export interface PageSeoInput {
  /** site-pages 中的页面 id；文章页可自定义 */
  pageId?: string
  title?: string
  description?: string
  path?: string
  indexable?: boolean
  ogTitle?: string
  ogDescription?: string
}

/**
 * 统一注入页面 SEO：title / description / canonical / og / robots
 */
export function usePageSeo(input: PageSeoInput = {}) {
  const config = useRuntimeConfig()
  const route = useRoute()

  const page = input.pageId ? getSitePage(input.pageId) : undefined
  const meta = input.pageId ? getSeoMeta(input.pageId) : undefined

  const title = input.title ?? page?.title ?? '记亿由薪'
  const description =
    input.description ??
    page?.description ??
    '记亿由薪——面向个人、情侣与家庭的简洁记账产品。'
  const path = input.path ?? page?.path ?? route.path
  const siteUrl = String(config.public.siteUrl || 'http://localhost:3000').replace(/\/$/, '')
  const canonical = `${siteUrl}${path.startsWith('/') ? path : `/${path}`}`
  const indexable = input.indexable ?? page?.indexable ?? meta?.indexable ?? true
  const ogTitle = input.ogTitle ?? meta?.ogTitle ?? title
  const ogDescription = input.ogDescription ?? meta?.ogDescription ?? description
  const robots = indexable ? 'index,follow' : 'noindex,nofollow'

  useSeoMeta({
    title,
    description,
    ogTitle,
    ogDescription,
    ogType: 'website',
    ogUrl: canonical,
    ogSiteName: '记亿由薪',
    twitterCard: 'summary_large_image',
    twitterTitle: ogTitle,
    twitterDescription: ogDescription,
    robots,
  })

  useHead({
    link: [{ rel: 'canonical', href: canonical }],
  })

  return {
    title,
    description,
    canonical,
    indexable,
  }
}
