import { notFound } from 'next/navigation'
import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { RelatedArticles } from '@/components/RelatedArticles'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { SiteLink as Link } from '@/components/SiteLink'
import { getPublishedArticle, getPublishedArticles, getRelatedArticles } from '@/lib/articles'
import { articleNode, pageJsonLdGraph } from '@/lib/json-ld'
import { renderMarkdown } from '@/lib/markdown'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { toAbsoluteUrl } from '@/lib/site-identity'

export const dynamicParams = false

export function generateStaticParams() {
  return getPublishedArticles('en-US').map((article) => ({ slug: article.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = getPublishedArticle(slug, 'en-US')
  if (!article) {
    return buildPageMetadata({
      pageId: 'error',
      locale: 'en-US',
      path: '/en/error',
      indexable: false,
    })
  }
  return buildPageMetadata({
    locale: 'en-US',
    title: article.title,
    description: article.summary,
    path: article.path,
    indexable: true,
    ogTitle: article.title,
    ogDescription: article.summary,
    ogType: 'article',
    publishedAt: article.publishedAt,
    modifiedAt: article.updatedAt || article.publishedAt,
    author: article.author || 'PayNote',
    articleSection: article.category,
  })
}

export default async function EnHelpArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const article = getPublishedArticle(slug, 'en-US')
  if (!article) notFound()

  const { siteUrl } = getSiteConfig()
  const canonical = toAbsoluteUrl(siteUrl, article.path)
  const html = await renderMarkdown(article.body, 'en-US')
  const related = getRelatedArticles(article.slug, 3, 'en-US').map((item) => ({
    title: item.title,
    to: item.path,
    category: item.category,
  }))
  const extra = [
    articleNode({
      siteUrl,
      title: article.title,
      description: article.summary,
      canonical,
      publishedAt: article.publishedAt,
      modifiedAt: article.updatedAt || article.publishedAt,
      author: article.author || 'PayNote',
      locale: 'en-US',
    }),
  ]

  return (
    <PageChrome pathname={article.path} pageTitle={article.title} locale="en-US">
      <JsonLdScript
        graph={pageJsonLdGraph({
          siteUrl,
          pathname: article.path,
          pageTitle: article.title,
          locale: 'en-US',
          extra,
        })}
      />
      <article className="section">
        <div className="container">
          <header className="article-head prose">
            <p className="eyebrow">{article.category}</p>
            <h1>{article.title}</h1>
            <p className="lead">{article.summary}</p>
            <p className="article-meta">
              <time dateTime={article.publishedAt}>{article.publishedAt}</time>
              {article.author ? ` · ${article.author}` : null}
            </p>
          </header>

          <div className="prose article-body" dangerouslySetInnerHTML={{ __html: html }} />

          <section className="article-cta surface" aria-labelledby="article-cta-title">
            <h2 id="article-cta-title">Put It into Practice</h2>
            <p>Apply what you just read in your own ledger—start with a single record today.</p>
            <ConversionCta label="Open PayNote" locale="en-US" />
          </section>

          <RelatedArticles items={related} locale="en-US" />

          <p className="article-back">
            <Link href="/en/help">← Back to Help Center</Link>
          </p>
        </div>
      </article>
    </PageChrome>
  )
}
