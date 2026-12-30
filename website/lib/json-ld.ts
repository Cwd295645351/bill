/** JSON-LD 节点构造，供页面注入 schema.org 结构化数据 */

import { getHomeFaqItems } from './home-faq'
import { localizePath, stripLocalePrefix, type WebsiteLocale } from './i18n'
import {
  getDefaultDescription,
  getHtmlLang,
  getSiteName,
  LOGO_PATH,
  OG_IMAGE_PATH,
  toAbsoluteUrl,
} from './site-identity'

export type JsonLdNode = Record<string, unknown>

export interface BreadcrumbItem {
  label: string
  to?: string
}

export function organizationNode(siteUrl: string, locale: WebsiteLocale = 'zh-CN'): JsonLdNode {
  const rootOrigin = toAbsoluteUrl(siteUrl, '/')
  const homeUrl = toAbsoluteUrl(siteUrl, locale === 'en-US' ? '/en/' : '/')
  return {
    '@type': 'Organization',
    '@id': `${rootOrigin}#organization`,
    name: getSiteName(locale),
    url: homeUrl,
    logo: {
      '@type': 'ImageObject',
      url: toAbsoluteUrl(siteUrl, LOGO_PATH),
    },
    description: getDefaultDescription(locale),
  }
}

export function websiteNode(siteUrl: string, locale: WebsiteLocale = 'zh-CN'): JsonLdNode {
  const rootOrigin = toAbsoluteUrl(siteUrl, '/')
  const homeUrl = toAbsoluteUrl(siteUrl, locale === 'en-US' ? '/en/' : '/')
  return {
    '@type': 'WebSite',
    '@id': `${homeUrl}#website`,
    name: getSiteName(locale),
    url: homeUrl,
    inLanguage: getHtmlLang(locale),
    description: getDefaultDescription(locale),
    publisher: { '@id': `${rootOrigin}#organization` },
  }
}

export function softwareApplicationNode(
  siteUrl: string,
  locale: WebsiteLocale = 'zh-CN',
): JsonLdNode {
  const rootOrigin = toAbsoluteUrl(siteUrl, '/')
  const homeUrl = toAbsoluteUrl(siteUrl, locale === 'en-US' ? '/en/' : '/')
  return {
    '@type': 'SoftwareApplication',
    name: getSiteName(locale),
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    url: homeUrl,
    description: getDefaultDescription(locale),
    inLanguage: getHtmlLang(locale),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: locale === 'en-US' ? 'USD' : 'CNY',
    },
    publisher: { '@id': `${rootOrigin}#organization` },
  }
}

export function faqPageNode(locale: WebsiteLocale = 'zh-CN'): JsonLdNode {
  return {
    '@type': 'FAQPage',
    inLanguage: getHtmlLang(locale),
    mainEntity: getHomeFaqItems(locale).map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  }
}

export function breadcrumbListNode(siteUrl: string, items: BreadcrumbItem[]): JsonLdNode | null {
  if (items.length < 2) return null
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      ...(item.to ? { item: toAbsoluteUrl(siteUrl, item.to) } : {}),
    })),
  }
}

export function articleNode(input: {
  siteUrl: string
  title: string
  description: string
  canonical: string
  publishedAt?: string
  modifiedAt?: string
  author?: string
  locale?: WebsiteLocale
}): JsonLdNode {
  const locale = input.locale ?? 'zh-CN'
  const rootOrigin = toAbsoluteUrl(input.siteUrl, '/')
  return {
    '@type': 'Article',
    headline: input.title,
    description: input.description,
    inLanguage: getHtmlLang(locale),
    mainEntityOfPage: input.canonical,
    datePublished: input.publishedAt,
    dateModified: input.modifiedAt || input.publishedAt,
    author: {
      '@type': 'Organization',
      name: input.author || getSiteName(locale),
    },
    publisher: { '@id': `${rootOrigin}#organization` },
    image: toAbsoluteUrl(input.siteUrl, OG_IMAGE_PATH),
  }
}

export function collectionPageNode(input: {
  name: string
  description: string
  canonical: string
  items: Array<{ name: string; url: string }>
  locale?: WebsiteLocale
}): JsonLdNode {
  const locale = input.locale ?? 'zh-CN'
  return {
    '@type': 'CollectionPage',
    name: input.name,
    description: input.description,
    url: input.canonical,
    inLanguage: getHtmlLang(locale),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: input.items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        url: item.url,
      })),
    },
  }
}

/** 去掉尾斜杠，避免 /terms/ 与 /terms 对不上导航标签 */
function normalizePath(path: string): string {
  if (!path || path === '/') return '/'
  return path.replace(/\/+$/, '') || '/'
}

/** 根据路径生成面包屑；首页不展示 */
export function breadcrumbsForPath(
  path: string,
  pageTitle: string,
  locale: WebsiteLocale = 'zh-CN',
): BreadcrumbItem[] {
  const basePath = normalizePath(stripLocalePrefix(path))
  if (basePath === '/') return []

  const home: BreadcrumbItem = {
    label: locale === 'en-US' ? 'Home' : '首页',
    to: localizePath('/', locale),
  }
  const labelsZh: Record<string, string> = {
    '/features': '功能',
    '/scenarios': '场景',
    '/help': '帮助中心',
    '/about': '关于',
    '/privacy': '隐私政策',
    '/terms': '用户协议',
  }
  const labelsEn: Record<string, string> = {
    '/features': 'Features',
    '/scenarios': 'Scenarios',
    '/help': 'Help Center',
    '/about': 'About',
    '/privacy': 'Privacy Policy',
    '/terms': 'Terms of Service',
  }
  const labels = locale === 'en-US' ? labelsEn : labelsZh

  if (basePath.startsWith('/help/') && basePath !== '/help') {
    return [
      home,
      { label: labels['/help'], to: localizePath('/help', locale) },
      { label: pageTitle },
    ]
  }
  return [home, { label: labels[basePath] || pageTitle }]
}

/** 组装全站 Organization + WebSite + 面包屑，以及页面附加节点 */
export function pageJsonLdGraph(input: {
  siteUrl: string
  pathname: string
  pageTitle: string
  locale?: WebsiteLocale
  extra?: JsonLdNode[]
}): JsonLdNode[] {
  const locale = input.locale ?? 'zh-CN'
  const graph: JsonLdNode[] = [
    organizationNode(input.siteUrl, locale),
    websiteNode(input.siteUrl, locale),
  ]
  const crumbs = breadcrumbsForPath(input.pathname, input.pageTitle, locale)
  const crumbsLd = breadcrumbListNode(input.siteUrl, crumbs)
  if (crumbsLd) graph.push(crumbsLd)
  if (input.extra?.length) graph.push(...input.extra)
  return graph
}
