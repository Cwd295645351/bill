'use client'

import { usePathname } from 'next/navigation'
import { toStaticHref } from '@/components/SiteLink'
import { localizePath, writeStoredLocale, type WebsiteLocale } from '@/lib/i18n'

interface LanguageSwitcherProps {
  locale: WebsiteLocale
}

export function LanguageSwitcher({ locale }: LanguageSwitcherProps) {
  const pathname = usePathname() || (locale === 'en-US' ? '/en/' : '/')
  const targetLocale: WebsiteLocale = locale === 'en-US' ? 'zh-CN' : 'en-US'
  const targetHref = toStaticHref(localizePath(pathname, targetLocale))

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    writeStoredLocale(targetLocale)
    if (typeof window !== 'undefined' && (window.location.search || window.location.hash)) {
      event.preventDefault()
      window.location.assign(`${targetHref}${window.location.search}${window.location.hash}`)
    }
  }

  return (
    <a
      className="lang-switch"
      href={targetHref}
      hrefLang={targetLocale === 'en-US' ? 'en' : 'zh-CN'}
      aria-label={targetLocale === 'en-US' ? 'Switch to English' : '切换到简体中文'}
      onClick={handleClick}
    >
      {targetLocale === 'en-US' ? 'EN' : '中文'}
    </a>
  )
}
