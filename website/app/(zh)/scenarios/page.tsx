import { SiteLink as Link } from '@/components/SiteLink'
import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { scenarioItems } from '@/lib/scenarios-data'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'scenarios' })

export default function ScenariosPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('scenarios')
  const pageTitle = page?.title || '场景'

  return (
    <PageChrome pathname="/scenarios" pageTitle={pageTitle}>
      <JsonLdScript graph={pageJsonLdGraph({ siteUrl, pathname: '/scenarios', pageTitle })} />
      <section className="section">
        <div className="container">
          <p className="eyebrow">适用场景</p>
          <h1>个人记账、情侣分账与家庭共享账本</h1>
          <p className="lead">
            无论是一个人记账，还是和伴侣、家人、同伴分摊开销，都用同一套规则：谁付的、算谁的、公共部分按有效收入分。
          </p>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="scenario-list">
        <div className="container">
          <h2 id="scenario-list" className="visually-hidden">
            场景列表
          </h2>
          <div className="grid-2">
            {scenarioItems.map((item) => (
              <article key={item.title} className="scenario-card surface">
                <h2>{item.title}</h2>
                <p>{item.desc}</p>
                <ul>
                  {item.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                <p className="scenario-card__more">
                  <Link href={item.help.to}>{item.help.label}</Link>
                </p>
              </article>
            ))}
          </div>
          <p className="links">
            想了解具体能力？前往
            <Link href="/features">功能说明</Link>
            ；需要实践方法？前往
            <Link href="/help">帮助中心</Link>。
          </p>
          <div className="cta-row">
            <ConversionCta label="立即开始" />
          </div>
        </div>
      </section>
    </PageChrome>
  )
}
