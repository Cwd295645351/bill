'use client'

import { useEffect } from 'react'
import { toStaticHref } from '@/components/SiteLink'
import {
  detectBrowserLocale,
  isCrawlerUserAgent,
  isEnglishPath,
  localizePath,
  readStoredLocale,
} from '@/lib/i18n'

/**
 * 仅挂载在中文官网根布局：
 * 当未保存 bill_locale、当前在中文路径、浏览器首选语言非中文且非搜索引擎爬虫时，
 * 自动跳转到对应 /en/... 路径（不写入 bill_locale）。
 */
export function LocaleAutoRedirect() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (readStoredLocale() !== null) return
    const { pathname, search, hash } = window.location
    if (isEnglishPath(pathname)) return
    if (isCrawlerUserAgent()) return
    if (detectBrowserLocale() !== 'en-US') return

    const target = toStaticHref(localizePath(pathname || '/', 'en-US'))
    window.location.replace(`${target}${search}${hash}`)
  }, [])

  return null
}
