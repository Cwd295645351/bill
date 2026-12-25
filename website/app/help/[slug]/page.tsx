import { SiteLink as Link } from '@/components/SiteLink'
import { notFound } from 'next/navigation'
import { ConversionCta } from '@/components/ConversionCta'
import { JsonLdScript } from '@/components/JsonLdScript'
import { RelatedArticles } from '@/components/RelatedArticles'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { getPublishedArticle, getPublishedArticles, getRelatedArticles } from '@/lib/articles'
import { articleNode, pageJsonLdGraph } from '@/lib/json-ld'
import { renderMarkdown } from '@/lib/markdown'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { toAbsoluteUrl } from '@/lib/site-identity'

export const dynamicParams = false

export function generateStaticParams() {
  return getPublishedArticles().map((article) => ({ slug: article.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = getPublishedArticle(slug)
  if (!article) {
    return buildPageMetadata({ pageId: 'error', path: '/error', indexable: false })
  }
  return buildPageMetadata({
    title: article.title,
    description: article.summary,
    path: article.path,
    indexable: true,
    ogTitle: article.title,
    ogDescription: article.summary,
    ogType: 'article',
    publishedAt: article.publishedAt,
    modifiedAt: article.updatedAt || article.publishedAt,
    author: article.author || '记亿由薪',
    articleSection: article.category,
  })
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = getPublishedArticle(slug)
  if (!article) notFound()

  const { siteUrl } = getSiteConfig()
  const canonical = toAbsoluteUrl(siteUrl, article.path)
  const html = await renderMarkdown(article.body)
  const related = getRelatedArticles(article.slug).map((item) => ({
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
      author: article.author || '记亿由薪',
    }),
  ]

  return (
    <PageChrome pathname={article.path} pageTitle={article.title}>
      <JsonLdScript
        graph={pageJsonLdGraph({
          siteUrl,
          pathname: article.path,
          pageTitle: article.title,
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
            <h2 id="article-cta-title">进入产品继续实践</h2>
            <p>把文章里的方法落到账本里，从今天的一笔记录开始。</p>
            <ConversionCta label="进入产品" />
          </section>

          <RelatedArticles items={related} />

          <p className="article-back">
            <Link href="/help">← 返回帮助中心</Link>
          </p>
        </div>
      </article>
    </PageChrome>
  )
}
