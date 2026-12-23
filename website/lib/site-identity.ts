/** 全站品牌与 SEO 共用常量 */

export const SITE_NAME = '记亿由薪'

export const DEFAULT_DESCRIPTION =
  '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品。共享账本按归属记账，公共开销按有效收入分摊并给出转账建议。电脑、手机浏览器和微信小程序都能用。'

export const OG_IMAGE_PATH = '/og-default.svg'
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630
export const OG_IMAGE_ALT = '记亿由薪：把每一笔收支记清楚，个人、情侣与家庭共享账本'
export const OG_IMAGE_TYPE = 'image/svg+xml'

export const LOGO_PATH = '/brand-mark.svg'

/** 去掉站点根 URL 末尾斜杠，避免拼接出双斜杠 */
export function normalizeSiteUrl(raw: string): string {
  return String(raw || 'http://localhost:3000').replace(/\/$/, '')
}

const FILE_EXT = /\.[a-z0-9]+$/i

/**
 * 把站内路径拼成绝对 URL。
 * HTML 页面与 Nginx 静态目录一致，一律带尾斜杠（/terms/ 才是 200）；
 * 带扩展名的资源（.xml / .svg 等）不加斜杠。
 */
export function toAbsoluteUrl(siteUrl: string, path: string): string {
  const base = normalizeSiteUrl(siteUrl)
  if (!path || path === '/') return `${base}/`
  const withSlash = path.startsWith('/') ? path : `/${path}`
  const cleaned = withSlash.replace(/\/+$/, '')
  if (FILE_EXT.test(cleaned)) return `${base}${cleaned}`
  return `${base}${cleaned}/`
}

/** 标题未含品牌名时补上，避免搜索结果只显示文章短标题 */
export function withBrandTitle(title: string): string {
  const trimmed = String(title || '').trim()
  if (!trimmed || trimmed === SITE_NAME) return SITE_NAME
  if (trimmed.includes(SITE_NAME)) return trimmed
  return `${trimmed} · ${SITE_NAME}`
}
