import type { Locale } from './locale'
import { getLocale } from './index'

export interface CatalogNamed {
  name?: string | null
  nameEn?: string | null
}

/**
 * Display category / payment method name based on current locale.
 * In en-US: returns nameEn if non-empty, otherwise falls back to name.
 * In zh-CN: always returns name.
 */
export function displayCatalogName(
  item: CatalogNamed | null | undefined,
  locale?: Locale,
): string {
  if (!item) return ''
  const lang = locale ?? getLocale()
  const zh = String(item.name || '')
  if (lang === 'en-US') {
    const en = typeof item.nameEn === 'string' ? item.nameEn.trim() : ''
    return en || zh
  }
  return zh
}

export const displayCategoryName = displayCatalogName

const BELONG_EN_MAP: Record<string, string> = {
  '全部': 'All',
  '共同': 'Shared',
  '公共': 'Public',
  '未指定': 'Unspecified',
  '其他': 'Other',
}

export function displayBelongName(
  name: string | null | undefined,
  locale: 'zh-CN' | 'en-US',
): string {
  const raw = (name || '').trim()
  if (locale === 'en-US') {
    if (!raw) return 'All'
    return BELONG_EN_MAP[raw] || raw
  }
  return raw || '全部'
}
