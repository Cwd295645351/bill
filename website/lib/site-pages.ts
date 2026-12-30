import { localizePath, type WebsiteLocale } from './i18n'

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
  /** 相对路径；绝对 canonical 由 page-metadata 用站点根 URL 拼接 */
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
    title: '记亿由薪｜家庭记账、情侣分账，算清该谁转',
    description:
      '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品。共享账本按归属记账，公共开销按有效收入分摊并给出转账建议。电脑、手机浏览器和微信小程序都能用。',
    path: '/',
    status: '已发布',
    updatedAt: '2026-12-16',
  },
  {
    id: 'features',
    slug: 'features',
    type: '功能',
    title: '记账功能说明｜共享账本、分账结算、智能补记与年度回顾',
    description:
      '了解记亿由薪的共享账本、收支归属、概览分账、智能补记、年度预算、年度回顾、账本助手与家庭资产，以及电脑、手机浏览器和微信小程序的差别。',
    path: '/features',
    status: '已发布',
    updatedAt: '2026-12-16',
  },
  {
    id: 'scenarios',
    slug: 'scenarios',
    type: '场景',
    title: '记账场景｜个人记账、情侣分账、家庭共享账本',
    description:
      '记亿由薪适合个人记账、情侣共同开销、家庭共享账本和小团队费用分摊。公共支出按有效收入分摊，并给出转账建议。',
    path: '/scenarios',
    status: '已发布',
    updatedAt: '2026-12-16',
  },
  {
    id: 'help',
    slug: 'help',
    type: '列表',
    title: '记账帮助中心｜分账、家庭账本、智能补记与年度复盘',
    description:
      '浏览记亿由薪帮助文章：家庭怎么一起记账、公共开销怎么分、一句话与截图怎么补记、账本助手怎么问、预算与家庭资产、三端怎么选。',
    path: '/help',
    status: '已发布',
    updatedAt: '2026-12-16',
  },
  {
    id: 'about',
    slug: 'about',
    type: '关于',
    title: '关于记亿由薪｜多人联合记账与家庭账本',
    description:
      '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品，把记账人与归属人分开，公共支出按有效收入给出转账建议。',
    path: '/about',
    status: '已发布',
    updatedAt: '2026-12-16',
  },
  {
    id: 'privacy',
    slug: 'privacy',
    type: '合规',
    title: '隐私政策',
    description: '了解记亿由薪如何收集、使用与保护你的个人信息与账本数据，以及智能补记如何处理文本和截图。',
    path: '/privacy',
    status: '已发布',
    updatedAt: '2026-12-16',
  },
  {
    id: 'terms',
    slug: 'terms',
    type: '合规',
    title: '用户协议',
    description: '使用记亿由薪前，请阅读服务条款、账号责任，以及智能补记草稿须核对后入账的使用规范。',
    path: '/terms',
    status: '已发布',
    updatedAt: '2026-12-16',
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

const sitePagesEn: Record<string, { title: string; description: string }> = {
  home: {
    title: 'PayNote | Shared Ledgers & Fair Expense Splitting for Couples and Families',
    description:
      'PayNote is a shared expense tracking app for individuals, couples, families, and small groups. Track who pays and who owns each expense, split shared costs by effective income, and get clear settlement suggestions across desktop web, mobile web, and WeChat Mini Program.',
  },
  features: {
    title: 'Features | Shared Ledgers, Settlement, Smart Entry & Annual Review',
    description:
      'Explore PayNote features: shared ledgers, expense ownership, income-based settlement, smart entry, annual budgets, annual review, Ledger Assistant, family assets, and client differences.',
  },
  scenarios: {
    title: 'Scenarios | Personal Tracking, Couple Splitting & Family Shared Ledgers',
    description:
      'See how PayNote works for personal tracking, couple expenses, family shared ledgers, and small group cost splitting with income-based settlement suggestions.',
  },
  help: {
    title: 'Help Center | Settlement, Family Ledgers, Smart Entry & Annual Review',
    description:
      'Browse PayNote guides: setting up a family ledger, reading settlement suggestions, using smart text and screenshot entry, asking Ledger Assistant, managing budgets and family assets, and choosing a client.',
  },
  about: {
    title: 'About PayNote | Multi-Member Shared Expense Tracking',
    description:
      'PayNote separates who records an expense from who owns it, splitting shared costs by effective income with clear settlement suggestions for individuals, couples, families, and small groups.',
  },
  privacy: {
    title: 'Privacy Policy',
    description:
      'Learn how PayNote collects, uses, and protects your account and ledger data, including how smart entry processes submitted text and screenshots.',
  },
  terms: {
    title: 'Terms of Service',
    description:
      'Read the PayNote Terms of Service, account responsibilities, and guidelines for reviewing smart entry drafts before saving.',
  },
  error: {
    title: 'Page Not Found',
    description:
      'The page you are looking for does not exist or is no longer available. Return to the home page or browse other sections.',
  },
}

export function getSitePages(locale: WebsiteLocale = 'zh-CN'): SitePage[] {
  if (locale === 'zh-CN') return sitePages
  return sitePages.map((page) => {
    const en = sitePagesEn[page.id]
    return {
      ...page,
      title: en?.title ?? page.title,
      description: en?.description ?? page.description,
      path: localizePath(page.path, locale),
    }
  })
}

export function getSitePage(id: string, locale: WebsiteLocale = 'zh-CN'): SitePage | undefined {
  return getSitePages(locale).find((page) => page.id === id)
}

export function getPublishedIndexablePages(locale: WebsiteLocale = 'zh-CN'): SitePage[] {
  return getSitePages(locale).filter(
    (page) => page.status === '已发布' && page.indexable !== false,
  )
}

export function assertSitePageUniqueness(): void {
  const seen = new Set<string>()
  for (const page of sitePages) {
    if (seen.has(page.path)) {
      throw new Error(`Duplicate site page path: ${page.path}`)
    }
    seen.add(page.path)
  }
}
