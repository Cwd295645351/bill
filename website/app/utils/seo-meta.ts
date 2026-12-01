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
    ogTitle: '记亿由薪 · 一起记账，算清该谁转',
    ogDescription: '共享账本，按归属记账，公共开销按有效收入分摊并给出转账建议。',
    robotsPolicy: '允许',
    indexable: true,
  },
  features: {
    pageId: 'features',
    ogTitle: '功能说明 · 记亿由薪',
    ogDescription: '账本协作、收支归属、概览分账、年度预算、计划与家庭资产，以及三端差别。',
    robotsPolicy: '允许',
    indexable: true,
  },
  scenarios: {
    pageId: 'scenarios',
    ogTitle: '适用场景 · 记亿由薪',
    ogDescription: '个人记账、情侣共同开销、家庭共享账本与小团队费用分摊。',
    robotsPolicy: '允许',
    indexable: true,
  },
  help: {
    pageId: 'help',
    ogTitle: '帮助中心 · 记亿由薪',
    ogDescription: '分账、家庭共享账本、情侣记账、预算与家庭资产、三端选择与年度复盘。',
    robotsPolicy: '允许',
    indexable: true,
  },
  about: {
    pageId: 'about',
    ogTitle: '关于记亿由薪',
    ogDescription: '多人联合记账。记账人与归属人分开，公共支出按有效收入给出转账建议。',
    robotsPolicy: '允许',
    indexable: true,
  },
  privacy: {
    pageId: 'privacy',
    ogTitle: '隐私政策 · 记亿由薪',
    ogDescription: '了解我们如何保护你的个人信息与账本数据。',
    robotsPolicy: '允许',
    indexable: true,
  },
  terms: {
    pageId: 'terms',
    ogTitle: '用户协议 · 记亿由薪',
    ogDescription: '使用记亿由薪前请阅读服务条款与使用规范。',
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

export function getSeoMeta(pageId: string): SeoMeta | undefined {
  return seoMetaByPageId[pageId]
}
