import { SiteLink as Link } from '@/components/SiteLink'
import type { WebsiteLocale } from '@/lib/i18n'

interface RelatedItem {
  title: string
  to: string
  category?: string
}

export function RelatedArticles({
  items,
  locale = 'zh-CN',
}: {
  items: RelatedItem[]
  locale?: WebsiteLocale
}) {
  if (!items.length) return null

  return (
    <aside className="related" aria-labelledby="related-title">
      <h2 id="related-title">
        {locale === 'en-US' ? 'Related Articles' : '继续阅读 / 相关主题'}
      </h2>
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
