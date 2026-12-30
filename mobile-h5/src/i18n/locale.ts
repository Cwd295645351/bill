import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/en'

export type Locale = 'zh-CN' | 'en-US'

export const LOCALE_STORAGE_KEY = 'bill_locale'

type LocaleListener = (locale: Locale) => void

const listeners = new Set<LocaleListener>()

export function normalizeLocale(raw?: string | null): Locale | null {
  if (!raw) return null
  const value = String(raw).trim().toLowerCase()
  if (value === 'zh' || value === 'zh-cn' || value.startsWith('zh-')) return 'zh-CN'
  if (value === 'en' || value === 'en-us' || value.startsWith('en-')) return 'en-US'
  return null
}

function readStoredLocale(): Locale | null {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    if (raw === 'zh-CN' || raw === 'en-US') return raw
    return null
  } catch {
    return null
  }
}

function writeStoredLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    /* ignore storage errors */
  }
}

function readQueryLocale(): Locale | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const raw = params.get('lang')
    if (!raw) return null
    const lower = raw.trim().toLowerCase()
    if (lower === 'en' || lower === 'en-us') return 'en-US'
    if (lower === 'zh' || lower === 'zh-cn') return 'zh-CN'
    return null
  } catch {
    return null
  }
}

export function detectBrowserLocale(): Locale {
  try {
    const primary =
      (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language || ''
    const lower = primary.trim().toLowerCase()
    if (!lower) return 'zh-CN'
    return lower.startsWith('zh') ? 'zh-CN' : 'en-US'
  } catch {
    return 'zh-CN'
  }
}

export function resolveInitialLocale(): Locale {
  const fromQuery = readQueryLocale()
  if (fromQuery) {
    writeStoredLocale(fromQuery)
    return fromQuery
  }
  const stored = readStoredLocale()
  if (stored) return stored
  return detectBrowserLocale()
}

let currentLocale: Locale = resolveInitialLocale()

export function applyDocumentLocale(locale: Locale): void {
  try {
    document.documentElement.lang = locale
    document.title = locale === 'en-US' ? 'PayNote' : '记亿由薪'
  } catch {
    /* ignore SSR/non-DOM */
  }
  dayjs.locale(locale === 'en-US' ? 'en' : 'zh-cn')
}

export function getCurrentLocale(): Locale {
  return currentLocale
}

export function setCurrentLocale(next: Locale, options?: { persist?: boolean }): void {
  const persist = options?.persist !== false
  if (persist) writeStoredLocale(next)
  if (next === currentLocale) {
    applyDocumentLocale(next)
    return
  }
  currentLocale = next
  applyDocumentLocale(next)
  listeners.forEach((fn) => fn(next))
}

export function subscribeLocale(listener: LocaleListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

if (typeof window !== 'undefined') {
  applyDocumentLocale(currentLocale)
  window.addEventListener('storage', (event) => {
    if (event.key !== LOCALE_STORAGE_KEY) return
    const next = event.newValue === 'en-US' ? 'en-US' : event.newValue === 'zh-CN' ? 'zh-CN' : null
    if (next && next !== currentLocale) {
      setCurrentLocale(next, { persist: false })
    }
  })
}
