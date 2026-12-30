export type Locale = 'zh-CN' | 'en-US'

export const LOCALE_STORAGE_KEY = 'bill_locale'
export const DEFAULT_LOCALE: Locale = 'zh-CN'

export function parseLocale(raw: unknown): Locale | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase()
  if (!v) return null
  if (v === 'zh' || v === 'zh-cn' || v === 'zh-hans' || v === 'zh_cn') return 'zh-CN'
  if (v === 'en' || v === 'en-us' || v === 'en_us') return 'en-US'
  return null
}

export function readStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null
  try {
    return parseLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY))
  } catch {
    return null
  }
}

export function writeStoredLocale(locale: Locale): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    /* ignore storage quota / privacy mode errors */
  }
}

export function detectBrowserLocale(): Locale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE
  const primary = (navigator.languages && navigator.languages[0]) || navigator.language || ''
  const trimmed = primary.trim().toLowerCase()
  if (!trimmed) return DEFAULT_LOCALE
  return trimmed.startsWith('zh') ? 'zh-CN' : 'en-US'
}

export function readQueryLocale(): Locale | null {
  if (typeof window === 'undefined') return null
  try {
    const url = new URL(window.location.href)
    const raw = url.searchParams.get('lang')
    const parsed = parseLocale(raw)
    if (parsed) {
      writeStoredLocale(parsed)
      url.searchParams.delete('lang')
      const next = url.pathname + (url.search ? url.search : '') + url.hash
      window.history.replaceState(null, '', next)
      return parsed
    }
  } catch {
    /* ignore URL parsing errors */
  }
  return null
}

export function resolveInitialLocale(): Locale {
  return readQueryLocale() ?? readStoredLocale() ?? detectBrowserLocale()
}

export function numberLocaleOf(locale: Locale): string {
  return locale === 'en-US' ? 'en-US' : 'zh-CN'
}
