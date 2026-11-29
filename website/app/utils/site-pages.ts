/** 官网页面元信息配置（SitePage） */

export type SitePageType =
  | '首页'
  | '功能'
  | '场景'
  | '列表'
  | '文章'
  | '合规'
  | '关于'
  | '错误页'

export type PublishStatus = '草稿' | '已发布'

export interface SitePage {
  id: string
  slug: string
  type: SitePageType
  title: string
  description: string
  /** 相对路径；绝对 canonical 由 usePageSeo 用站点根 URL 拼接 */
  path: string
  status: PublishStatus
  updatedAt: string
  /** 错误页等默认不可索引 */
  indexable?: boolean
}

export const sitePages: SitePage[] = [
  {
    id: 'home',
    slug: 'home',
    type: '首页',
    title: '记亿由薪 · 把每一笔收支记清楚',
    description:
      '记亿由薪帮助个人、情侣与家庭共享账本、记录收支并做可信复盘。公开了解产品，立即开始记账。',
    path: '/',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'features',
    slug: 'features',
    type: '功能',
    title: '功能说明 · 共享账本与收支复盘',
    description:
      '了解记亿由薪的核心能力：共享账本、收支记录、报表趋势与资产视角，帮助你把钱账理顺。',
    path: '/features',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'scenarios',
    slug: 'scenarios',
    type: '场景',
    title: '适用场景 · 个人、情侣与家庭记账',
    description:
      '记亿由薪适配个人精算、情侣共同开销与家庭共享账本等场景，找到适合你的记账方式。',
    path: '/scenarios',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'help',
    slug: 'help',
    type: '列表',
    title: '帮助中心 · 记账方法与实践',
    description:
      '浏览记亿由薪帮助文章：家庭共享账本、情侣共同记账、年度收支复盘等实用主题。',
    path: '/help',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'about',
    slug: 'about',
    type: '关于',
    title: '关于记亿由薪',
    description:
      '记亿由薪是一款面向个人、情侣与家庭的简洁记账产品，强调清晰账本、可信数据与克制体验。',
    path: '/about',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'privacy',
    slug: 'privacy',
    type: '合规',
    title: '隐私政策',
    description: '了解记亿由薪如何收集、使用与保护你的个人信息与账本数据。',
    path: '/privacy',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'terms',
    slug: 'terms',
    type: '合规',
    title: '用户协议',
    description: '使用记亿由薪前，请阅读服务条款、账号责任与使用规范。',
    path: '/terms',
    status: '已发布',
    updatedAt: '2026-11-29',
  },
  {
    id: 'error',
    slug: 'error',
    type: '错误页',
    title: '页面未找到',
    description: '你访问的页面不存在或已下线，可返回首页或其他页面继续浏览。',
    path: '/error',
    status: '已发布',
    updatedAt: '2026-11-29',
    indexable: false,
  },
]

export function getSitePage(id: string): SitePage | undefined {
  return sitePages.find((page) => page.id === id)
}

export function getPublishedIndexablePages(): SitePage[] {
  return sitePages.filter(
    (page) => page.status === '已发布' && page.indexable !== false && page.type !== '错误页',
  )
}

/** 开发期自检：已发布页 title+description、slug 唯一 */
export function assertSitePageUniqueness(): void {
  const published = sitePages.filter((p) => p.status === '已发布')
  const titles = new Set<string>()
  const slugs = new Set<string>()
  for (const page of published) {
    const key = `${page.title}::${page.description}`
    if (titles.has(key)) {
      throw new Error(`重复的 title+description: ${page.id}`)
    }
    titles.add(key)
    if (slugs.has(page.slug)) {
      throw new Error(`重复的 slug: ${page.slug}`)
    }
    slugs.add(page.slug)
  }
}
