'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { SiteLink as Link } from '@/components/SiteLink'
import { localizePath, type WebsiteLocale } from '@/lib/i18n'
import { getTopNavItems } from '@/lib/navigation'
import { getSiteName } from '@/lib/site-identity'

function normalizePath(path: string): string {
  if (!path || path === '/') return '/'
  return path.replace(/\/+$/, '') || '/'
}

function isActive(pathname: string, target: string): boolean {
  const current = normalizePath(pathname)
  const dest = normalizePath(target)
  if (dest === '/' || dest === '/en') return current === dest
  return current === dest || current.startsWith(`${dest}/`)
}

interface SiteHeaderProps {
  locale?: WebsiteLocale
}

export function SiteHeader({ locale = 'zh-CN' }: SiteHeaderProps) {
  const pathname = usePathname() || localizePath('/', locale)
  const items = getTopNavItems(locale)
  const [open, setOpen] = useState(false)
  const primaryItems = items.filter((item) => !item.external)
  const actionItems = items.filter((item) => item.external)
  const brandName = getSiteName(locale)
  const homeHref = localizePath('/', locale)
  const isEn = locale === 'en-US'

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link
          className="brand"
          href={homeHref}
          aria-label={isEn ? `${brandName} Home` : `${brandName}首页`}
        >
          <img className="brand__mark" src="/brand-mark.svg" width={36} height={36} alt="" />
          <span className="brand__name">{brandName}</span>
        </Link>

        <button
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? (isEn ? 'Close' : '关闭') : isEn ? 'Menu' : '菜单'}
        </button>

        <nav
          id="site-nav"
          className={open ? 'nav nav--open' : 'nav'}
          aria-label={isEn ? 'Primary Navigation' : '主导航'}
        >
          <ul className="nav__list">
            {primaryItems.map((item) => (
              <li key={item.id}>
                <Link
                  className={
                    isActive(pathname, item.targetPath) ? 'nav__link nav__link--active' : 'nav__link'
                  }
                  href={item.targetPath}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="nav__actions">
            <LanguageSwitcher locale={locale} />
            {actionItems.map((item) => (
              <a
                key={item.id}
                className={item.primary ? 'nav__action nav__action--primary' : 'nav__action'}
                href={item.targetPath}
                rel="noopener"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
      </div>
    </header>
  )
}
