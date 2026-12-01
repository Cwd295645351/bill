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
    title: '记亿由薪 · 一起记账，算清该谁转',
    description:
      '记亿由薪帮助个人、情侣、家庭和小团队共享账本。支出按归属记录，公共开销按有效收入分摊，并给出转账建议。',
    path: '/',
    status: '已发布',
    updatedAt: '2026-12-01',
  },
  {
    id: 'features',
    slug: 'features',
    type: '功能',
    title: '功能说明 · 账本、分账、预算与家庭资产',
    description:
      '了解记亿由薪的账本协作、收支归属、概览分账、年度预算、计划备忘与家庭资产，以及电脑、手机浏览器和微信小程序的差别。',
    path: '/features',
    status: '已发布',
    updatedAt: '2026-12-01',
  },
  {
    id: 'scenarios',
    slug: 'scenarios',
    type: '场景',
    title: '适用场景 · 个人、情侣、家庭与小团队',
    description:
      '记亿由薪适合个人记账、情侣共同开销、家庭共享账本和小团队费用分摊。公共支出按成员分摊，并给出转账建议。',
    path: '/scenarios',
    status: '已发布',
    updatedAt: '2026-12-01',
  },
  {
    id: 'help',
    slug: 'help',
    type: '列表',
    title: '帮助中心 · 分账、共享账本与年度复盘',
    description:
      '浏览记亿由薪帮助文章：怎么分账、家庭共享账本、情侣共同记账、预算与家庭资产、三端怎么选、年度复盘。',
    path: '/help',
    status: '已发布',
    updatedAt: '2026-12-01',
  },
  {
    id: 'about',
    slug: 'about',
    type: '关于',
    title: '关于记亿由薪',
    description:
      '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品，把记账人与归属人分开，并按有效收入给出转账建议。',
    path: '/about',
    status: '已发布',
    updatedAt: '2026-12-01',
  },
  {
    id: 'privacy',
    slug: 'privacy',
    type: '合规',
    title: '隐私政策',
    description: '了解记亿由薪如何收集、使用与保护你的个人信息与账本数据。',
    path: '/privacy',
    status: '已发布',
    updatedAt: '2026-12-01',
  },
  {
    id: 'terms',
    slug: 'terms',
    type: '合规',
    title: '用户协议',
    description: '使用记亿由薪前，请阅读服务条款、账号责任与使用规范。',
    path: '/terms',
    status: '已发布',
    updatedAt: '2026-12-01',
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
