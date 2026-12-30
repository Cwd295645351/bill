import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { SiteLink as Link } from '@/components/SiteLink'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import '@/styles/main.css'
import '@/styles/components.css'
import '@/styles/pages.css'

export const metadata = buildPageMetadata({
  pageId: 'error',
  title: '页面未找到',
  description: '你访问的页面不存在或已下线，可返回首页或其他页面继续浏览。',
  path: '/error',
  indexable: false,
})

const links = [
  { label: '返回首页', to: '/' },
  { label: '功能说明', to: '/features' },
  { label: '适用场景', to: '/scenarios' },
  { label: '帮助中心', to: '/help' },
  { label: '关于产品', to: '/about' },
]

export default function NotFoundPage() {
  const { siteUrl } = getSiteConfig()

  return (
    <html lang="zh-CN">
      <head>
        <meta name="applicable-device" content="pc,mobile" />
        <meta name="renderer" content="webkit" />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          跳到主要内容
        </a>
        <div className="shell">
          <SiteHeader locale="zh-CN" />
          <main id="main-content" className="shell__main">
            <div className="error-page">
              <JsonLdScript
                graph={pageJsonLdGraph({
                  siteUrl,
                  pathname: '/error',
                  pageTitle: '页面未找到',
                })}
              />
              <div className="container error-page__panel surface">
                <p className="eyebrow">404</p>
                <h1>页面未找到</h1>
                <p className="lead">
                  你访问的内容不存在、已下线，或暂时无法打开。可以从下面回到首页或其他页面继续浏览。
                </p>
                <div className="error-page__actions">
                  <Link className="back-home" href="/">
                    返回首页
                  </Link>
                  <ConversionCta label="登录" variant="secondary" softHint />
                </div>
                <nav className="error-page__links" aria-label="回流链接">
                  {links.map((link) => (
                    <Link key={link.to} href={link.to}>
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </div>
          </main>
          <SiteFooter locale="zh-CN" />
        </div>
      </body>
    </html>
  )
}
