import { SiteLink as Link } from '@/components/SiteLink'
import type { WebsiteLocale } from '@/lib/i18n'
import { getFooterNavItems } from '@/lib/navigation'
import { getSiteConfig } from '@/lib/site-config'
import { getSiteName } from '@/lib/site-identity'

interface SiteFooterProps {
  locale?: WebsiteLocale
}

export function SiteFooter({ locale = 'zh-CN' }: SiteFooterProps) {
  const items = getFooterNavItems(locale)
  const year = new Date().getFullYear()
  const { icpNumber, policeNumber, contactEmail } = getSiteConfig()
  const policeCode = policeNumber.match(/\d{8,}/)?.[0] ?? ''
  const isEn = locale === 'en-US'
  const brandName = getSiteName(locale)

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <p className="site-footer__name">{brandName}</p>
          <p className="site-footer__tagline">
            {isEn
              ? 'Keep every expense clear and make shared life transparent.'
              : '把每一笔收支记清楚，让共同生活更透明。'}
          </p>
          <p className="site-footer__contact">
            {isEn ? 'Questions? Contact us via email' : '产品问题请通过邮箱联系'}
            {contactEmail ? (
              <>
                {isEn ? ': ' : '：'}
                <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
              </>
            ) : null}
          </p>
        </div>

        <nav className="site-footer__nav" aria-label={isEn ? 'Footer Navigation' : '页脚导航'}>
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                {item.external ? (
                  <a href={item.targetPath} rel="noopener">
                    {item.label}
                  </a>
                ) : (
                  <Link href={item.targetPath}>{item.label}</Link>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="container site-footer__copy">
        <p>
          {isEn
            ? `© ${year} ${brandName}. All rights reserved.`
            : `© ${year} ${brandName}. 保留所有权利。`}
        </p>
        {icpNumber ? (
          <p className="site-footer__record">
            <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
              {icpNumber}
            </a>
          </p>
        ) : null}
        {policeNumber ? (
          <p className="site-footer__record">
            {policeCode ? (
              <a
                href={`https://beian.mps.gov.cn/#/query/webSearch?code=${policeCode}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img src="/police-beian.png" alt="" width={16} height={16} />
                {policeNumber}
              </a>
            ) : (
              <span>
                <img src="/police-beian.png" alt="" width={16} height={16} />
                {policeNumber}
              </span>
            )}
          </p>
        ) : null}
      </div>
    </footer>
  )
}
