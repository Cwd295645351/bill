import { getCurrentLocale, type Locale } from './locale'

export interface CatalogNamed {
  name?: string | null
  nameEn?: string | null
}

/**
 * Display preset or custom catalog name (category / payment method):
 * - en-US: nameEn || name
 * - zh-CN: name
 */
export function displayCatalogName(item?: CatalogNamed | null, locale?: Locale): string {
  if (!item) return ''
  const lang = locale || getCurrentLocale()
  const zh = String(item.name || '')
  if (lang === 'en-US') {
    const en = item.nameEn ? String(item.nameEn).trim() : ''
    return en || zh
  }
  return zh
}

export function displayCatalogText(
  name?: string | null,
  nameEn?: string | null,
  locale?: Locale,
): string {
  const lang = locale || getCurrentLocale()
  const zh = String(name || '')
  if (lang === 'en-US') {
    const en = nameEn ? String(nameEn).trim() : ''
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
