import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { SiteLink as Link } from '@/components/SiteLink'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'terms', locale: 'en-US' })

export default function EnTermsPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('terms', 'en-US')
  const pageTitle = page?.title || 'Terms of Service'

  return (
    <PageChrome pathname="/en/terms" pageTitle={pageTitle} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({ siteUrl, pathname: '/en/terms', pageTitle, locale: 'en-US' })}
      />
      <section className="section">
        <div className="container prose">
          <p className="eyebrow">Legal</p>
          <h1>Terms of Service</h1>
          <p>Last updated: 2026-12-28</p>
          <p>
            Welcome to PayNote. By accessing the website or registering an account, you acknowledge
            and agree to comply with these Terms of Service and related guidelines.
          </p>
          <h2>Service Description</h2>
          <p>
            The website provides product documentation and help guides. After logging in, you can
            use ledgers, records, Overview settlement, budgets, plans, family assets, desktop Annual
            Review, and Ledger Assistant on desktop and mobile web (not yet available in the WeChat
            Mini Program). Drafts produced by Smart Entry must be reviewed by you before saving;
            model outputs are for reference only and figures inside your ledger remain authoritative.
            Feature availability across desktop web, mobile web, and WeChat Mini Program is governed
            by what is provided in each client.
          </p>
          <h2>Accounts &amp; Responsibilities</h2>
          <p>
            You are responsible for safeguarding your login credentials and all actions performed
            under your account. Do not use the service for unlawful activities or to infringe on
            others&apos; rights.
          </p>
          <h2>Updates to These Terms</h2>
          <p>
            We may update these terms from time to time. Updated terms will be posted on this page,
            and continued use of the service constitutes acceptance of the revised terms.
          </p>
          <p>
            <Link href="/en/privacy">View Privacy Policy</Link>
            {' · '}
            <Link href="/en/">Back to Home</Link>
          </p>
        </div>
      </section>
    </PageChrome>
  )
}
