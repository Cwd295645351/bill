import { SiteLink as Link } from '@/components/SiteLink'
import { localizePath, type WebsiteLocale } from '@/lib/i18n'

const itemsZh = [
  {
    title: '个人',
    desc: '记清自己的收入和分类支出，用年度预算看节奏，年底在电脑上看年度回顾，用资产页看存款、理财和负债。',
  },
  {
    title: '情侣',
    desc: '一起花的选「全部」，一方垫付给另一方的开销把归属人选对。月末按结算建议转账。',
  },
  {
    title: '家庭',
    desc: '创建者邀请家人加入同一本账。公共开支按大家的有效收入分，没有账号的家人也可以记在资产里。',
  },
  {
    title: '小团队',
    desc: '合租、同行或临时小组只把参与的人勾进归属。三人及以上会逐行写出谁转给谁。',
  },
]

const itemsEn = [
  {
    title: 'Individuals',
    desc: 'Track income and categorized spending, watch annual budgets, review your year on desktop, and monitor net worth in Family Assets.',
  },
  {
    title: 'Couples',
    desc: 'Tag shared costs as "All" and assign payments made for your partner directly to them—then follow the month-end settlement line.',
  },
  {
    title: 'Families',
    desc: 'Invite family members into one shared ledger, split shared costs by effective income, and include non-account relatives in Family Assets.',
  },
  {
    title: 'Small Groups',
    desc: 'For roommates or trips, check only the participating members. With three or more people, settlement lists each transfer line by line.',
  },
]

export function ScenarioPreview({ locale = 'zh-CN' }: { locale?: WebsiteLocale }) {
  const isEn = locale === 'en-US'
  const items = isEn ? itemsEn : itemsZh

  return (
    <section className="section" aria-labelledby="home-scenarios">
      <div className="container">
        <p className="eyebrow">{isEn ? 'Scenarios' : '适用场景'}</p>
        <h2 id="home-scenarios">
          {isEn ? 'Individuals, Couples, Families & Small Groups' : '个人、情侣、家庭和小团队'}
        </h2>
        <div className="grid-2">
          {items.map((item) => (
            <article key={item.title} className="card surface">
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </article>
          ))}
        </div>
        <p className="more">
          <Link href={localizePath('/scenarios', locale)}>
            {isEn ? 'Find the right setup for you' : '看看哪种场景更适合你'}
          </Link>
        </p>
      </div>
    </section>
  )
}
