import { SiteLink as Link } from '@/components/SiteLink'

interface ArticleCardProps {
  title: string
  summary: string
  category: string
  publishedAt: string
  to: string
}

export function ArticleCard({ title, summary, category, publishedAt, to }: ArticleCardProps) {
  return (
    <article className="article-card surface">
      <p className="article-card__meta">
        <span>{category}</span>
        <time dateTime={publishedAt}>{publishedAt}</time>
      </p>
      <h2>
        <Link href={to}>{title}</Link>
      </h2>
      <p>{summary}</p>
      <Link className="article-card__more" href={to}>
        阅读全文
      </Link>
    </article>
  )
}
