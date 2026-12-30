import { ArticleCard } from '@/components/ArticleCard'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { getPublishedArticles } from '@/lib/articles'
import { collectionPageNode, pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { toAbsoluteUrl } from '@/lib/site-identity'
import { getSitePage } from '@/lib/site-pages'

export const metadata = buildPageMetadata({ pageId: 'help', locale: 'en-US' })

export default function EnHelpPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('help', 'en-US')
  const pageTitle = page?.title || 'Help Center'
  const articles = getPublishedArticles('en-US')
  const extra = articles.length
    ? [
        collectionPageNode({
          name: 'PayNote Help Center',
          description:
            'Guides on family shared ledgers, expense splitting, smart text & screenshot entry, and Ledger Assistant.',
          canonical: toAbsoluteUrl(siteUrl, '/en/help'),
          locale: 'en-US',
          items: articles.map((item) => ({
            name: item.title,
            url: toAbsoluteUrl(siteUrl, item.path),
          })),
        }),
      ]
    : []

  return (
    <PageChrome pathname="/en/help" pageTitle={pageTitle} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({
          siteUrl,
          pathname: '/en/help',
          pageTitle,
          locale: 'en-US',
          extra,
        })}
      />
      <section className="section">
        <div className="container">
          <p className="eyebrow">Help Center</p>
          <h1>Guides: Settlement, Smart Entry &amp; Annual Review</h1>
          <p className="lead">
            Based on how PayNote actually works: how to share a ledger, how shared costs split,
            how smart text and screenshot drafts work, what Budgets and Family Assets each cover,
            and which client fits each task.
          </p>
          {articles.length ? (
            <div className="grid-2 help-list">
              {articles.map((article) => (
                <ArticleCard
                  key={article.path}
                  title={article.title}
                  summary={article.summary}
                  category={article.category}
                  publishedAt={article.publishedAt}
                  to={article.path}
                  locale="en-US"
                />
              ))}
            </div>
          ) : (
            <p className="muted">No published articles yet.</p>
          )}
        </div>
      </section>
    </PageChrome>
  )
}
