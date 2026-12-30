import { SiteLink as Link } from '@/components/SiteLink'
import type { WebsiteLocale } from '@/lib/i18n'
import { breadcrumbsForPath } from '@/lib/json-ld'

interface SiteBreadcrumbProps {
  pathname: string
  pageTitle: string
  locale?: WebsiteLocale
}

export function SiteBreadcrumb({ pathname, pageTitle, locale = 'zh-CN' }: SiteBreadcrumbProps) {
  const crumbs = breadcrumbsForPath(pathname, pageTitle, locale)
  if (crumbs.length < 2) return null

  return (
    <nav className="breadcrumb" aria-label={locale === 'en-US' ? 'Breadcrumb' : '面包屑'}>
      <ol>
        {crumbs.map((item, index) => (
          <li key={`${item.label}-${index}`}>
            {item.to && index < crumbs.length - 1 ? (
              <Link href={item.to}>{item.label}</Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

interface PageChromeProps {
  pathname: string
  pageTitle: string
  locale?: WebsiteLocale
  children: React.ReactNode
}

/** 主栏顶部面包屑 + 页面正文 */
export function PageChrome({ pathname, pageTitle, locale = 'zh-CN', children }: PageChromeProps) {
  return (
    <>
      <div className="container">
        <SiteBreadcrumb pathname={pathname} pageTitle={pageTitle} locale={locale} />
      </div>
      {children}
    </>
  )
}
