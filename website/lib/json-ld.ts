/** JSON-LD 节点构造，供页面注入 schema.org 结构化数据 */

import { homeFaqItems } from './home-faq'
import {
  DEFAULT_DESCRIPTION,
  LOGO_PATH,
  OG_IMAGE_PATH,
  SITE_NAME,
  toAbsoluteUrl,
} from './site-identity'

export type JsonLdNode = Record<string, unknown>

export interface BreadcrumbItem {
  label: string
  to?: string
}

export function organizationNode(siteUrl: string): JsonLdNode {
  const origin = toAbsoluteUrl(siteUrl, '/')
  return {
    '@type': 'Organization',
    '@id': `${origin}#organization`,
    name: SITE_NAME,
    url: origin,
    logo: {
      '@type': 'ImageObject',
      url: toAbsoluteUrl(siteUrl, LOGO_PATH),
    },
    description: DEFAULT_DESCRIPTION,
  }
}

export function websiteNode(siteUrl: string): JsonLdNode {
  const origin = toAbsoluteUrl(siteUrl, '/')
  return {
    '@type': 'WebSite',
    '@id': `${origin}#website`,
    name: SITE_NAME,
    url: origin,
    inLanguage: 'zh-CN',
    description: DEFAULT_DESCRIPTION,
    publisher: { '@id': `${origin}#organization` },
  }
}

export function softwareApplicationNode(siteUrl: string): JsonLdNode {
  const origin = toAbsoluteUrl(siteUrl, '/')
  return {
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    url: origin,
    description: DEFAULT_DESCRIPTION,
    inLanguage: 'zh-CN',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'CNY',
    },
    publisher: { '@id': `${origin}#organization` },
  }
}

export function faqPageNode(): JsonLdNode {
  return {
    '@type': 'FAQPage',
    mainEntity: homeFaqItems.map((item) => ({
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
}): JsonLdNode {
  const origin = toAbsoluteUrl(input.siteUrl, '/')
  return {
    '@type': 'Article',
    headline: input.title,
    description: input.description,
    inLanguage: 'zh-CN',
    mainEntityOfPage: input.canonical,
    datePublished: input.publishedAt,
    dateModified: input.modifiedAt || input.publishedAt,
    author: {
      '@type': 'Organization',
      name: input.author || SITE_NAME,
    },
    publisher: { '@id': `${origin}#organization` },
    image: toAbsoluteUrl(input.siteUrl, OG_IMAGE_PATH),
  }
}

export function collectionPageNode(input: {
  name: string
  description: string
  canonical: string
  items: Array<{ name: string; url: string }>
}): JsonLdNode {
  return {
    '@type': 'CollectionPage',
    name: input.name,
    description: input.description,
    url: input.canonical,
    inLanguage: 'zh-CN',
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
export function breadcrumbsForPath(path: string, pageTitle: string): BreadcrumbItem[] {
  const normalized = normalizePath(path)
  if (normalized === '/') return []
  const home: BreadcrumbItem = { label: '首页', to: '/' }
  const labels: Record<string, string> = {
    '/features': '功能',
    '/scenarios': '场景',
    '/help': '帮助中心',
    '/about': '关于',
    '/privacy': '隐私政策',
    '/terms': '用户协议',
  }
  if (normalized.startsWith('/help/') && normalized !== '/help') {
    return [home, { label: '帮助中心', to: '/help' }, { label: pageTitle }]
  }
  return [home, { label: labels[normalized] || pageTitle }]
}

/** 组装全站 Organization + WebSite + 面包屑，以及页面附加节点 */
export function pageJsonLdGraph(input: {
  siteUrl: string
  pathname: string
  pageTitle: string
  extra?: JsonLdNode[]
}): JsonLdNode[] {
  const graph: JsonLdNode[] = [organizationNode(input.siteUrl), websiteNode(input.siteUrl)]
  const crumbs = breadcrumbsForPath(input.pathname, input.pageTitle)
  const crumbsLd = breadcrumbListNode(input.siteUrl, crumbs)
  if (crumbsLd) graph.push(crumbsLd)
  if (input.extra?.length) graph.push(...input.extra)
  return graph
}
