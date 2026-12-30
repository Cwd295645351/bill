import { ConversionCta } from '@/components/ConversionCta'
import { MOBILE_ENTRY_PATH } from '@/lib/navigation'
import { FaqSection } from '@/components/home/FaqSection'
import { FeatureSummary } from '@/components/home/FeatureSummary'
import { HeroSection } from '@/components/home/HeroSection'
import { ScenarioPreview } from '@/components/home/ScenarioPreview'
import { JsonLdScript } from '@/components/JsonLdScript'
import { faqPageNode, pageJsonLdGraph, softwareApplicationNode } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'home' })

export default function HomePage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('home')
  const graph = pageJsonLdGraph({
    siteUrl,
    pathname: '/',
    pageTitle: page?.title || '记亿由薪',
    extra: [softwareApplicationNode(siteUrl), faqPageNode()],
  })

  return (
    <div>
      <JsonLdScript graph={graph} />
      <HeroSection />
      <FeatureSummary />
      <ScenarioPreview />
      <FaqSection />
      <section className="section closing" aria-labelledby="home-closing">
        <div className="container closing__panel surface">
          <h2 id="home-closing">准备好把共同开销算清楚了吗？</h2>
          <p className="lead">从建一本账、记一笔开始。需要一起记时，由账本创建者发出邀请即可。</p>
          <div className="closing__cta">
            <ConversionCta label="立即开始" variant="primary" />
            <ConversionCta label="登录" variant="secondary" />
            <ConversionCta label="手机版" href={MOBILE_ENTRY_PATH} variant="secondary" />
          </div>
        </div>
      </section>
    </div>
  )
}
