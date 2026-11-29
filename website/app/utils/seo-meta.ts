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
    ogTitle: '记亿由薪 · 把每一笔收支记清楚',
    ogDescription: '面向个人、情侣与家庭的简洁记账产品。共享账本，清晰收支，可信复盘。',
    robotsPolicy: '允许',
    indexable: true,
  },
  features: {
    pageId: 'features',
    ogTitle: '功能说明 · 记亿由薪',
    ogDescription: '共享账本、收支记录、报表趋势与资产视角，把钱账理顺。',
    robotsPolicy: '允许',
    indexable: true,
  },
  scenarios: {
    pageId: 'scenarios',
    ogTitle: '适用场景 · 记亿由薪',
    ogDescription: '个人精算、情侣共同开销与家庭共享账本，找到适合你的记账方式。',
    robotsPolicy: '允许',
    indexable: true,
  },
  help: {
    pageId: 'help',
    ogTitle: '帮助中心 · 记亿由薪',
    ogDescription: '家庭共享账本、情侣共同记账、年度收支复盘等实用主题文章。',
    robotsPolicy: '允许',
    indexable: true,
  },
  about: {
    pageId: 'about',
    ogTitle: '关于记亿由薪',
    ogDescription: '简洁记账，清晰账本，可信数据。了解产品定位与目标用户。',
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
