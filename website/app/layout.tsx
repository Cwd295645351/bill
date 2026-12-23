import type { Metadata, Viewport } from 'next'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { getSiteConfig } from '@/lib/site-config'
import { SITE_NAME } from '@/lib/site-identity'
import '@/styles/main.css'
import '@/styles/components.css'
import '@/styles/pages.css'

const { siteUrl } = getSiteConfig()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_NAME,
  description:
    '记亿由薪是面向个人、情侣、家庭和小团队的联合记账产品。共享账本按归属记账，公共开销按有效收入分摊并给出转账建议。电脑、手机浏览器和微信小程序都能用。',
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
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
          <SiteHeader />
          <main id="main-content" className="shell__main">
            {children}
          </main>
          <SiteFooter />
        </div>
      </body>
    </html>
  )
}
