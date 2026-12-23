import { ArticleCard } from '@/components/ArticleCard'
import { JsonLdScript } from '@/components/JsonLdScript'
import { PageChrome } from '@/components/SiteBreadcrumb'
import { getPublishedArticles } from '@/lib/articles'
import { collectionPageNode, pageJsonLdGraph } from '@/lib/json-ld'
import { buildPageMetadata } from '@/lib/page-metadata'
import { getSiteConfig } from '@/lib/site-config'
import { getSitePage } from '@/lib/site-pages'
import { toAbsoluteUrl } from '@/lib/site-identity'

export const metadata = buildPageMetadata({ pageId: 'help' })

export default function HelpPage() {
  const { siteUrl } = getSiteConfig()
  const page = getSitePage('help')
  const pageTitle = page?.title || '帮助中心'
  const articles = getPublishedArticles()
  const extra = articles.length
    ? [
        collectionPageNode({
          name: '记账帮助中心',
          description:
            '家庭怎么一起记账、公共开销怎么分、一句话与截图怎么补记、账本助手怎么问。',
          canonical: toAbsoluteUrl(siteUrl, '/help'),
          items: articles.map((item) => ({
            name: item.title,
            url: toAbsoluteUrl(siteUrl, item.path),
          })),
        }),
      ]
    : []

  return (
    <PageChrome pathname="/help" pageTitle={pageTitle}>
      <JsonLdScript graph={pageJsonLdGraph({ siteUrl, pathname: '/help', pageTitle, extra })} />
      <section className="section">
        <div className="container">
          <p className="eyebrow">帮助中心</p>
          <h1>记账帮助：分账、智能补记与年度复盘</h1>
          <p className="lead">
            这些文章按产品里的真实规则来写：账本怎么一起记、公共开销怎么分、一句话和截图怎么补记、预算和家庭资产各管什么，以及电脑和手机该用哪一端。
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
                />
              ))}
            </div>
          ) : (
            <p className="muted">暂无已发布文章。</p>
          )}
        </div>
      </section>
    </PageChrome>
  )
}
