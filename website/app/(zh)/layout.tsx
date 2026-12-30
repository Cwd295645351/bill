import type { Metadata, Viewport } from 'next'
import { LocaleAutoRedirect } from '@/components/LocaleAutoRedirect'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { getSiteConfig } from '@/lib/site-config'
import { DEFAULT_DESCRIPTION, SITE_NAME } from '@/lib/site-identity'
import '@/styles/main.css'
import '@/styles/components.css'
import '@/styles/pages.css'

const { siteUrl } = getSiteConfig()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_NAME,
  description: DEFAULT_DESCRIPTION,
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/brand-mark.svg', type: 'image/svg+xml' },
    ],
    apple: '/brand-mark.svg',
  },
  other: {
    'format-detection': 'telephone=no',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1f6f5b',
}

export default function ZhRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <meta name="applicable-device" content="pc,mobile" />
        <meta name="renderer" content="webkit" />
      </head>
      <body>
        <LocaleAutoRedirect />
        <a className="skip-link" href="#main-content">
          跳到主要内容
        </a>
        <div className="shell">
          <SiteHeader locale="zh-CN" />
          <main id="main-content" className="shell__main">
            {children}
          </main>
          <SiteFooter locale="zh-CN" />
        </div>
      </body>
    </html>
  )
}
