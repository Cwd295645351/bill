import type { Metadata, Viewport } from 'next'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { getSiteConfig } from '@/lib/site-config'
import { DEFAULT_DESCRIPTION_EN, SITE_NAME_EN } from '@/lib/site-identity'
import '@/styles/main.css'
import '@/styles/components.css'
import '@/styles/pages.css'

const { siteUrl } = getSiteConfig()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_NAME_EN,
  description: DEFAULT_DESCRIPTION_EN,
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

export default function EnRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="applicable-device" content="pc,mobile" />
        <meta name="renderer" content="webkit" />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <div className="shell">
          <SiteHeader locale="en-US" />
          <main id="main-content" className="shell__main">
            {children}
          </main>
          <SiteFooter locale="en-US" />
        </div>
      </body>
    </html>
  )
}
