import { SiteLink as Link } from '@/components/SiteLink'
import { breadcrumbsForPath } from '@/lib/json-ld'

interface SiteBreadcrumbProps {
  pathname: string
  pageTitle: string
}

export function SiteBreadcrumb({ pathname, pageTitle }: SiteBreadcrumbProps) {
  const crumbs = breadcrumbsForPath(pathname, pageTitle)
  if (crumbs.length < 2) return null

  return (
    <nav className="breadcrumb" aria-label="面包屑">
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
  children: React.ReactNode
}

/** 主栏顶部面包屑 + 页面正文 */
export function PageChrome({ pathname, pageTitle, children }: PageChromeProps) {
  return (
    <>
      <div className="container">
        <SiteBreadcrumb pathname={pathname} pageTitle={pageTitle} />
      </div>
      {children}
    </>
  )
}
