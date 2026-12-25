'use client'

import { useEffect, useState } from 'react'
import { SiteLink as Link } from '@/components/SiteLink'
import { usePathname } from 'next/navigation'
import { getTopNavItems } from '@/lib/navigation'

function normalizePath(path: string): string {
  if (!path || path === '/') return '/'
  return path.replace(/\/+$/, '') || '/'
}

function isActive(pathname: string, target: string): boolean {
  const current = normalizePath(pathname)
  const dest = normalizePath(target)
  if (dest === '/') return current === '/'
  return current === dest || current.startsWith(`${dest}/`)
}

export function SiteHeader() {
  const pathname = usePathname() || '/'
  const items = getTopNavItems()
  const [open, setOpen] = useState(false)
  const primaryItems = items.filter((item) => !item.external)
  const actionItems = items.filter((item) => item.external)

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand" href="/" aria-label="记亿由薪首页">
          <img className="brand__mark" src="/brand-mark.svg" width={36} height={36} alt="" />
          <span className="brand__name">记亿由薪</span>
        </Link>

        <button
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? '关闭' : '菜单'}
        </button>

        <nav id="site-nav" className={open ? 'nav nav--open' : 'nav'} aria-label="主导航">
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
            {actionItems.map((item) => (
              <a
                key={item.id}
                className={item.label === '立即开始' ? 'nav__action nav__action--primary' : 'nav__action'}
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
