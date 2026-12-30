import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { SiteLink as Link } from '@/components/SiteLink'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'about', locale: 'en-US' })

export default function EnAboutPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('about', 'en-US')
  const pageTitle = page?.title || 'About'

  return (
    <PageChrome pathname="/en/about" pageTitle={pageTitle} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({ siteUrl, pathname: '/en/about', pageTitle, locale: 'en-US' })}
      />
      <section className="section">
        <div className="container prose">
          <p className="eyebrow">About</p>
          <h1>About PayNote</h1>
          <p>
            PayNote is a shared expense tracker for individuals and groups. Each ledger is an independent
            set of books—members, categories, budgets, plans, records, and family assets stay
            isolated per ledger.
          </p>
          <h2>What Problem It Solves</h2>
          <p>
            The most common friction in shared life is when the person who paid is not the person
            who owns the cost. PayNote separates Recorded By from Belongs To, splits shared expenses
            by effective income, and gives you clear settlement suggestions in Overview.
          </p>
          <p>
            Budgets track annual spending pace, Plans hold upcoming purchases, and Family Assets
            track savings, investments, real estate, and liabilities—none of which silently creates
            daily expense records. Desktop web adds Annual Review, and both desktop and mobile web
            include read-only Ledger Assistant.
          </p>
          <h2>Where You Can Use It</h2>
          <ul>
            <li>
              <strong>Desktop Web</strong>: Complete feature set including category &amp; settlement
              rules, 5-year trends, ownership breakdown, Annual Review, Ledger Assistant, Excel
              export, batch parsing, and bill screenshots.
            </li>
            <li>
              <strong>Mobile Web</strong>: Sign up and log in with username and password for
              everyday recording, Overview, current-year Budgets, Plans, Family Assets, Ledger
              Assistant, and one-sentence or screenshot pre-fill.
            </li>
            <li>
              <strong>WeChat Mini Program</strong>: Sign up and bind WeChat for silent login,
              one-sentence or screenshot pre-fill, and direct WeChat invite cards (Ledger Assistant
              not yet available).
            </li>
          </ul>
          <h2>Who It Is Built For</h2>
          <ul>
            <li>Individuals who want income, expenses, budgets, and assets in one place</li>
            <li>Couples who want shared expenses and payments on behalf of each other clearly separated</li>
            <li>Families seeking transparent household spending split fairly by income</li>
            <li>Roommates, travel companions, or small groups splitting shared costs</li>
          </ul>
          <p>
            <Link href="/en/features">Explore Features</Link>
            {' · '}
            <Link href="/en/scenarios">See Scenarios</Link>
            {' · '}
            <Link href="/en/">Back to Home</Link>
          </p>
          <ConversionCta label="Get Started" locale="en-US" />
        </div>
      </section>
    </PageChrome>
  )
}
