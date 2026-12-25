import { SiteLink as Link } from '@/components/SiteLink'

interface RelatedItem {
  title: string
  to: string
  category?: string
}

export function RelatedArticles({ items }: { items: RelatedItem[] }) {
  if (!items.length) return null

  return (
    <aside className="related" aria-labelledby="related-title">
      <h2 id="related-title">继续阅读 / 相关主题</h2>
      <ul>
        {items.map((item) => (
          <li key={item.to}>
            <Link href={item.to}>
              {item.category ? <span className="related__cat">{item.category}</span> : null}
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  )
}
