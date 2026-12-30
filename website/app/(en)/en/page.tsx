import { ConversionCta } from '@/components/ConversionCta'
import { FaqSection } from '@/components/home/FaqSection'
import { FeatureSummary } from '@/components/home/FeatureSummary'
import { HeroSection } from '@/components/home/HeroSection'
import { ScenarioPreview } from '@/components/home/ScenarioPreview'
import { JsonLdScript } from '@/components/JsonLdScript'
import { faqPageNode, pageJsonLdGraph, softwareApplicationNode } from '@/lib/json-ld'
import { MOBILE_ENTRY_PATH } from '@/lib/navigation'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'home', locale: 'en-US' })

export default function EnHomePage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('home', 'en-US')
  const graph = pageJsonLdGraph({
    siteUrl,
    pathname: '/en/',
    pageTitle: page?.title || 'PayNote',
    locale: 'en-US',
    extra: [softwareApplicationNode(siteUrl, 'en-US'), faqPageNode('en-US')],
  })

  return (
    <div>
      <JsonLdScript graph={graph} />
      <HeroSection locale="en-US" />
      <FeatureSummary locale="en-US" />
      <ScenarioPreview locale="en-US" />
      <FaqSection locale="en-US" />
      <section className="section closing" aria-labelledby="home-closing">
        <div className="container closing__panel surface">
          <h2 id="home-closing">Ready to make shared expenses clear?</h2>
          <p className="lead">
            Start with one ledger and your first record. When you are ready to track together,
            the ledger owner sends an invite.
          </p>
          <div className="closing__cta">
            <ConversionCta label="Get Started" variant="primary" locale="en-US" />
            <ConversionCta label="Log In" variant="secondary" locale="en-US" />
            <ConversionCta
              label="Mobile Web"
              href={MOBILE_ENTRY_PATH}
              variant="secondary"
              locale="en-US"
            />
          </div>
        </div>
      </section>
    </div>
  )
}
