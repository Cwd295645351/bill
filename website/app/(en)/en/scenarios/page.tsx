import { SiteLink as Link } from '@/components/SiteLink'
import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getScenarioItems } from '@/lib/scenarios-data'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'scenarios', locale: 'en-US' })

export default function EnScenariosPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('scenarios', 'en-US')
  const pageTitle = page?.title || 'Scenarios'
  const scenarioItems = getScenarioItems('en-US')

  return (
    <PageChrome pathname="/en/scenarios" pageTitle={pageTitle} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({ siteUrl, pathname: '/en/scenarios', pageTitle, locale: 'en-US' })}
      />
      <section className="section">
        <div className="container">
          <p className="eyebrow">Scenarios</p>
          <h1>Personal Tracking, Couple Splitting &amp; Family Ledgers</h1>
          <p className="lead">
            Whether tracking solo or sharing expenses with a partner, family, or roommates, PayNote
            uses one consistent rule: separate who paid from who owns it, and split shared costs by
            effective income.
          </p>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="scenario-list">
        <div className="container">
          <h2 id="scenario-list" className="visually-hidden">
            Scenario List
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
            Want to see every capability? Visit <Link href="/en/features">Features</Link>. Looking
            for practical guides? Visit the <Link href="/en/help">Help Center</Link>.
          </p>
          <div className="cta-row">
            <ConversionCta label="Get Started" locale="en-US" />
          </div>
        </div>
      </section>
    </PageChrome>
  )
}
