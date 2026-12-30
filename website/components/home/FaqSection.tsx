import { SiteLink as Link } from '@/components/SiteLink'
import { getHomeFaqItems } from '@/lib/home-faq'
import { localizePath, type WebsiteLocale } from '@/lib/i18n'

export function FaqSection({ locale = 'zh-CN' }: { locale?: WebsiteLocale }) {
  const isEn = locale === 'en-US'
  const faqItems = getHomeFaqItems(locale)

  return (
    <section className="section section--tight" aria-labelledby="home-faq">
      <div className="container">
        <p className="eyebrow">{isEn ? 'FAQ' : '常见问题'}</p>
        <h2 id="home-faq">{isEn ? 'Before You Get Started' : '开始前你可能想知道'}</h2>
        <div className="faq">
          {faqItems.map((item) => (
            <details key={item.q} className="faq__item surface">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
        <p className="more">
          {isEn ? 'Read more in the ' : '更多内容见'}
          <Link href={localizePath('/help', locale)}>
            {isEn ? 'Help Center' : '帮助中心'}
          </Link>
        </p>
      </div>
    </section>
  )
}
