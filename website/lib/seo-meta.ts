import type { WebsiteLocale } from './i18n'

/** SEO 元信息配置（SeoMeta） */

export type RobotsPolicy = '允许' | '限制'

export interface SeoMeta {
  pageId: string
  ogTitle: string
  ogDescription: string
  robotsPolicy: RobotsPolicy
  indexable: boolean
}

export const seoMetaByPageId: Record<string, SeoMeta> = {
  home: {
    pageId: 'home',
    ogTitle: '记亿由薪｜家庭记账、情侣分账，算清该谁转',
    ogDescription:
      '共享账本按归属记账，公共开销按有效收入分摊并给出转账建议。电脑、手机浏览器和微信小程序都能用。',
    robotsPolicy: '允许',
    indexable: true,
  },
  features: {
    pageId: 'features',
    ogTitle: '记账功能说明｜共享账本、分账结算、智能补记',
    ogDescription: '了解共享账本、收支归属、概览分账、智能补记、年度回顾、账本助手与家庭资产，以及三端差别。',
    robotsPolicy: '允许',
    indexable: true,
  },
  scenarios: {
    pageId: 'scenarios',
    ogTitle: '记账场景｜个人、情侣分账、家庭账本',
    ogDescription: '记亿由薪适合个人记账、情侣共同开销、家庭共享账本和小团队费用分摊，并给出转账建议。',
    robotsPolicy: '允许',
    indexable: true,
  },
  help: {
    pageId: 'help',
    ogTitle: '记账帮助中心｜分账、智能补记与年度复盘',
    ogDescription: '怎么分账、家庭共享账本、一句话与截图补记、账本助手、预算与家庭资产、三端怎么选。',
    robotsPolicy: '允许',
    indexable: true,
  },
  about: {
    pageId: 'about',
    ogTitle: '关于记亿由薪｜多人联合记账',
    ogDescription: '记亿由薪把记账人与归属人分开，公共支出按有效收入给出转账建议，适合个人、情侣、家庭和小团队。',
    robotsPolicy: '允许',
    indexable: true,
  },
  privacy: {
    pageId: 'privacy',
    ogTitle: '隐私政策 · 记亿由薪',
    ogDescription: '了解记亿由薪如何收集、使用与保护你的个人信息与账本数据，以及智能补记如何处理文本和截图。',
    robotsPolicy: '允许',
    indexable: true,
  },
  terms: {
    pageId: 'terms',
    ogTitle: '用户协议 · 记亿由薪',
    ogDescription: '使用记亿由薪前请阅读服务条款、账号责任与智能补记相关使用规范。',
    robotsPolicy: '允许',
    indexable: true,
  },
  error: {
    pageId: 'error',
    ogTitle: '页面未找到 · 记亿由薪',
    ogDescription: '页面不存在或已下线，可返回首页继续浏览。',
    robotsPolicy: '限制',
    indexable: false,
  },
}

const seoMetaEnByPageId: Record<string, SeoMeta> = {
  home: {
    pageId: 'home',
    ogTitle: 'PayNote | Shared Ledgers & Fair Expense Splitting',
    ogDescription:
      'Track who pays and who owns each expense, split shared costs by effective income, and get clear settlement suggestions across desktop web, mobile web, and WeChat Mini Program.',
    robotsPolicy: '允许',
    indexable: true,
  },
  features: {
    pageId: 'features',
    ogTitle: 'Features | Shared Ledgers, Settlement & Smart Entry · PayNote',
    ogDescription:
      'Explore shared ledgers, expense ownership, income-based settlement, smart entry, annual review, Ledger Assistant, family assets, and client differences.',
    robotsPolicy: '允许',
    indexable: true,
  },
  scenarios: {
    pageId: 'scenarios',
    ogTitle: 'Scenarios | Personal, Couple & Family Shared Ledgers · PayNote',
    ogDescription:
      'PayNote fits personal tracking, couple expenses, family shared ledgers, and small group cost splitting with clear settlement suggestions.',
    robotsPolicy: '允许',
    indexable: true,
  },
  help: {
    pageId: 'help',
    ogTitle: 'Help Center | Settlement, Smart Entry & Annual Review · PayNote',
    ogDescription:
      'Guides on expense splitting, family shared ledgers, text and screenshot smart entry, Ledger Assistant, budgets, family assets, and choosing a client.',
    robotsPolicy: '允许',
    indexable: true,
  },
  about: {
    pageId: 'about',
    ogTitle: 'About PayNote | Shared Expense Tracking',
    ogDescription:
      'PayNote separates who records an expense from who owns it, splitting shared costs by effective income for individuals, couples, families, and small groups.',
    robotsPolicy: '允许',
    indexable: true,
  },
  privacy: {
    pageId: 'privacy',
    ogTitle: 'Privacy Policy · PayNote',
    ogDescription:
      'Learn how PayNote collects, uses, and protects your account and ledger data, including smart entry text and screenshots.',
    robotsPolicy: '允许',
    indexable: true,
  },
  terms: {
    pageId: 'terms',
    ogTitle: 'Terms of Service · PayNote',
    ogDescription:
      'Read the PayNote Terms of Service, account responsibilities, and smart entry usage guidelines.',
    robotsPolicy: '允许',
    indexable: true,
  },
  error: {
    pageId: 'error',
    ogTitle: 'Page Not Found · PayNote',
    ogDescription: 'The page does not exist or is no longer available. Return home to continue browsing.',
    robotsPolicy: '限制',
    indexable: false,
  },
}

export function getSeoMeta(pageId: string, locale: WebsiteLocale = 'zh-CN'): SeoMeta | undefined {
  return locale === 'en-US' ? seoMetaEnByPageId[pageId] : seoMetaByPageId[pageId]
}
