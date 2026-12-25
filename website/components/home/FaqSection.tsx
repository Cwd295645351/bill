import { SiteLink as Link } from '@/components/SiteLink'
import { homeFaqItems } from '@/lib/home-faq'

export function FaqSection() {
  return (
    <section className="section section--tight" aria-labelledby="home-faq">
      <div className="container">
        <p className="eyebrow">常见问题</p>
        <h2 id="home-faq">开始前你可能想知道</h2>
        <div className="faq">
          {homeFaqItems.map((item) => (
            <details key={item.q} className="faq__item surface">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
        <p className="more">
          更多内容见
          <Link href="/help">帮助中心</Link>
        </p>
      </div>
    </section>
  )
}
