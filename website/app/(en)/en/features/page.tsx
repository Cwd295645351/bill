import { SiteLink as Link } from '@/components/SiteLink'
import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { getClientMatrix, getFeatureItems, getStartSteps } from '@/lib/features-data'
import { pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'features', locale: 'en-US' })

export default function EnFeaturesPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('features', 'en-US')
  const pageTitle = page?.title || 'Features'
  const featureItems = getFeatureItems('en-US')
  const clientMatrix = getClientMatrix('en-US')
  const startSteps = getStartSteps('en-US')

  return (
    <PageChrome pathname="/en/features" pageTitle={pageTitle} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({ siteUrl, pathname: '/en/features', pageTitle, locale: 'en-US' })}
      />
      <section className="section">
        <div className="container">
          <p className="eyebrow">Features</p>
          <h1>Shared Ledgers, Settlement &amp; Smart Entry</h1>
          <p className="lead">
            PayNote is a shared expense tracker for individuals and groups. Everyday recording,
            current-year budgets, plans, and family assets work across desktop web, mobile web, and
            the WeChat Mini Program. Mobile supports one-sentence and bill screenshot pre-fill; both
            desktop and mobile web support Ledger Assistant (not yet in the Mini Program). Use
            desktop for category setup, 5-year trends, ownership breakdown, Annual Review, Excel
            export, and batch parsing.
          </p>
          <nav className="anchors" aria-label="Feature sections">
            {featureItems.map((item) => (
              <a key={item.id} href={`#${item.id}`}>
                {item.title}
              </a>
            ))}
            <a href="#clients">Client Comparison</a>
          </nav>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="start-title">
        <div className="container">
          <h2 id="start-title">Get Started in Four Steps</h2>
          <ol className="steps">
            {startSteps.map((step, index) => (
              <li key={step.title} className="surface">
                <strong>
                  {index + 1}. {step.title}
                </strong>
                <span>{step.desc}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--tight" aria-labelledby="feature-list">
        <div className="container">
          <h2 id="feature-list" className="visually-hidden">
            Feature List
          </h2>
          <div className="stack">
            {featureItems.map((item) => (
              <article
                key={item.id}
                id={item.id}
                className="feature surface"
                aria-labelledby={`${item.id}-title`}
              >
                <h2 id={`${item.id}-title`}>{item.title}</h2>
                <p>{item.lead}</p>
                <ul className="points">
                  {item.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                <p className="feature__links">
                  <Link href={item.help.to}>{item.help.label}</Link>
                  {' · '}
                  <Link href="/en/scenarios">Scenarios</Link>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="clients" className="section section--tight" aria-labelledby="clients-title">
        <div className="container">
          <h2 id="clients-title">Desktop Web, Mobile Web &amp; WeChat Mini Program</h2>
          <p className="lead">
            All three clients share the same registration rules. The WeChat Mini Program binds your
            WeChat account for silent login afterwards; mobile web uses username and password
            without WeChat binding.
          </p>
          <div className="table-scroll surface">
            <table className="matrix">
              <caption className="visually-hidden">Client Capability Comparison</caption>
              <thead>
                <tr>
                  <th scope="col">Capability</th>
                  <th scope="col">Desktop Web</th>
                  <th scope="col">Mobile Web</th>
                  <th scope="col">WeChat Mini Program</th>
                </tr>
              </thead>
              <tbody>
                {clientMatrix.map((row) => (
                  <tr key={row.ability}>
                    <th scope="row">{row.ability}</th>
                    <td>{row.pc}</td>
                    <td>{row.h5}</td>
                    <td>{row.mini}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="feature__links">
            <Link href="/en/help/which-client">How to Choose a Client</Link>
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <ConversionCta label="Get Started" locale="en-US" />
        </div>
      </section>
    </PageChrome>
  )
}
