/** 官网多语言约定与路径工具 */

export type WebsiteLocale = 'zh-CN' | 'en-US'

export const DEFAULT_LOCALE: WebsiteLocale = 'zh-CN'
export const LOCALE_STORAGE_KEY = 'bill_locale'

const CRAWLER_UA_PATTERN =
  /bot|spider|crawl|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot/i

export function isValidLocale(value: unknown): value is WebsiteLocale {
  return value === 'zh-CN' || value === 'en-US'
}

export function readStoredLocale(): WebsiteLocale | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    return isValidLocale(raw) ? raw : null
  } catch {
    return null
  }
}

export function writeStoredLocale(locale: WebsiteLocale): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // 忽略隐私模式或存储不可用
  }
}

export function detectBrowserLocale(): WebsiteLocale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE
  const preferred =
    (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language || ''
  const trimmed = String(preferred).trim().toLowerCase()
  if (!trimmed) return DEFAULT_LOCALE
  return trimmed.startsWith('zh') ? 'zh-CN' : 'en-US'
}

export function isCrawlerUserAgent(userAgent?: string): boolean {
  const ua =
    userAgent !== undefined
      ? userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent || ''
        : ''
  return CRAWLER_UA_PATTERN.test(ua)
}

export function isEnglishPath(pathname: string): boolean {
  return pathname === '/en' || pathname.startsWith('/en/')
}

function splitPathAndSuffix(href: string): { path: string; suffix: string } {
  const hashAt = href.indexOf('#')
  const queryAt = href.indexOf('?')
  const splitAt = [hashAt, queryAt].filter((i) => i >= 0).sort((a, b) => a - b)[0]
  if (splitAt === undefined) return { path: href, suffix: '' }
  return { path: href.slice(0, splitAt), suffix: href.slice(splitAt) }
}

/** 去掉 /en 前缀，得到对应中文路径（不强加尾斜杠，根路径返回 /） */
export function stripLocalePrefix(href: string): string {
  if (!href || href === '/') return '/'
  const { path, suffix } = splitPathAndSuffix(href)
  if (path === '/en' || path === '/en/') return `/${suffix}`
  if (path.startsWith('/en/')) {
    const rest = path.slice(3) || '/'
    return `${rest}${suffix}`
  }
  return href
}

function isNonLocalizedHref(href: string): boolean {
  return (
    !href ||
    href.startsWith('#') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('http://') ||
    href.startsWith('https://') ||
    href.startsWith('//')
  )
}

function isAppSystemPath(path: string): boolean {
  return (
    path === '/pc' ||
    path.startsWith('/pc/') ||
    path === '/mobile' ||
    path.startsWith('/mobile/') ||
    path === '/api' ||
    path.startsWith('/api/')
  )
}

/** 按目标语言换算官网站内路径；外链、锚点、/pc/、/mobile/、/api/ 保持不变 */
export function localizePath(href: string, locale: WebsiteLocale): string {
  if (isNonLocalizedHref(href)) return href
  const { path, suffix } = splitPathAndSuffix(href)
  if (!path.startsWith('/')) return href
  if (isAppSystemPath(path)) return href

  const basePath = stripLocalePrefix(path)
  if (locale === 'zh-CN') {
    return `${basePath}${suffix}`
  }
  if (basePath === '/') {
    return `/en/${suffix}`
  }
  return `/en${basePath}${suffix}`
}

/** 获取中英文对应路径（用于 hreflang 与 sitemap） */
export function getAlternatePaths(path: string): { zhPath: string; enPath: string } {
  const zhPath = stripLocalePrefix(path)
  const enPath = localizePath(zhPath, 'en-US')
  return { zhPath, enPath }
}

/** 官网跳往电脑端登录页或手机 H5 的链接；英文版附带 ?lang=en */
export function getAppEntryHref(basePath: '/pc/login' | '/mobile/', locale: WebsiteLocale): string {
  if (locale === 'en-US') {
    return `${basePath}?lang=en`
  }
  return basePath
}
