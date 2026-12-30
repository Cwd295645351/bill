import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { SiteLink as Link } from '@/components/SiteLink'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'privacy', locale: 'en-US' })

export default function EnPrivacyPage() {
  const { siteUrl, contactEmail } = getSiteConfig()
  const page = getSitePage('privacy', 'en-US')
  const pageTitle = page?.title || 'Privacy Policy'

  return (
    <PageChrome pathname="/en/privacy" pageTitle={pageTitle} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({ siteUrl, pathname: '/en/privacy', pageTitle, locale: 'en-US' })}
      />
      <section className="section">
        <div className="container prose">
          <p className="eyebrow">Legal</p>
          <h1>Privacy Policy</h1>
          <p>Last updated: 2026-12-16</p>
          <p>
            PayNote values the security of your personal information and ledger data. This policy
            explains how we collect, use, and protect your information. Browsing the public website
            does not require logging in.
          </p>
          <h2>Information We Collect</h2>
          <p>
            When you register and use expense tracking features, we process account details
            (username, nickname, avatar), ledgers and members, income/expense records and optional
            receipt photos, budgets, plans, family assets, Ledger Assistant conversations and
            preferences, login security verification data, and text or bill screenshots you actively
            submit for smart entry. Bill list screenshots used for recognition are not stored as
            receipt attachments by default. Browsing the website alone typically generates only
            standard technical access logs.
          </p>
          <h2>How We Use Information</h2>
          <p>
            We use this information solely to provide expense tracking services, maintain system
            security, improve product experience, and fulfill applicable legal obligations.
          </p>
          <p>
            When you use Smart Entry, Annual Narrative generation, or Ledger Assistant, submitted
            text or bill screenshots may be sent to third-party OCR and large language model
            providers to generate drafts or answers. Model outputs are for reference only and are
            never written to your ledger without your confirmation. Please avoid uploading sensitive
            information unrelated to bookkeeping.
          </p>
          <h2>Your Choices</h2>
          <p>
            To access, correct, or delete your information, please contact us via email
            {contactEmail ? (
              <>
                : <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
              </>
            ) : null}
            .
          </p>
          <p>
            <Link href="/en/terms">View Terms of Service</Link>
            {' · '}
            <Link href="/en/">Back to Home</Link>
          </p>
        </div>
      </section>
    </PageChrome>
  )
}
