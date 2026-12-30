import { SiteLink as Link } from '@/components/SiteLink'
import { localizePath, type WebsiteLocale } from '@/lib/i18n'

const itemsZh = [
  {
    title: '共享账本',
    desc: '一个账号可以有多本账，也可以加入别人的账。创建者发出邀请，大家一起记。',
  },
  {
    title: '记账与归属',
    desc: '谁录入、这笔钱算谁的，分开记录。共同开销选「全部」，只有部分人参与就勾选这几个人。',
  },
  {
    title: '概览与分账',
    desc: '按时间看总支出、总消费和总收入。公共支出按有效收入比例分摊，并写出转账建议。电脑上还能按记账归属对照各支出类型。',
  },
  {
    title: '智能补记',
    desc: '一句话、账单截图或多行文本先解析成草稿，核对后再保存。手机也能预填，不会直接入账。',
  },
  {
    title: '年度预算',
    desc: '按支出类型设当年预算，用进度条看节奏。超支只提醒，不会拦住继续记账。',
  },
  {
    title: '计划备忘',
    desc: '想买的、待办的按高、中、低优先级记下。计划不会自动变成一笔支出。',
  },
  {
    title: '家庭资产',
    desc: '登记存款、理财、房产和负债，看净资产。资产和日常收支分开，不参与分账。',
  },
  {
    title: '年度回顾与助手',
    desc: '电脑上按自然年看结构与洞察。电脑和手机浏览器都可以用账本助手只读查询花销、预算、结算和资产，分类问题旁会出与页面同配色的结构图。微信小程序暂不支持。',
  },
]

const itemsEn = [
  {
    title: 'Shared Ledgers',
    desc: 'Own multiple ledgers or join shared ones with a single account. Owners send an invite code so everyone tracks together.',
  },
  {
    title: 'Records & Ownership',
    desc: 'Record who paid and who owns each expense separately. Choose "All" for shared costs or check only the participating members.',
  },
  {
    title: 'Overview & Settlement',
    desc: 'View Total Expense, Total Spending, and Income for any period. Shared costs split by effective income with clear transfer lines, plus desktop ownership charts.',
  },
  {
    title: 'Smart Entry',
    desc: 'Parse one sentence, multi-line notes, or bill screenshots into editable drafts—always verify before saving.',
  },
  {
    title: 'Annual Budgets',
    desc: 'Set yearly budgets per expense category and track your pace with color-coded progress bars. Alerts only—never blocks recording.',
  },
  {
    title: 'Plans',
    desc: 'Capture upcoming purchases and to-dos by High, Medium, or Low priority without auto-creating expense records.',
  },
  {
    title: 'Family Assets',
    desc: 'Track savings, investments, property, and liabilities to see net worth separately from daily cash flow and settlement.',
  },
  {
    title: 'Annual Review & Assistant',
    desc: 'Explore full-year structure and insights on desktop, and query spending, budgets, settlement, and assets via Ledger Assistant on desktop and mobile web (not yet in WeChat Mini Program).',
  },
]

export function FeatureSummary({ locale = 'zh-CN' }: { locale?: WebsiteLocale }) {
  const isEn = locale === 'en-US'
  const items = isEn ? itemsEn : itemsZh

  return (
    <section className="section section--tight" aria-labelledby="home-features">
      <div className="container">
        <p className="eyebrow">{isEn ? 'Core Capabilities' : '核心能力'}</p>
        <h2 id="home-features">{isEn ? 'Keep Everyday Finances Clear' : '把日常钱账理顺'}</h2>
        <p className="lead">
          {isEn
            ? 'From logging a single expense to month-end settlement—see where money goes, who owns it, and who transfers to whom.'
            : '从记一笔到月末结算，看清钱花在哪、算在谁头上、该谁转账。'}
        </p>
        <div className="grid-3">
          {items.map((item) => (
            <article key={item.title} className="card surface">
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </article>
          ))}
        </div>
        <p className="more">
          <Link href={localizePath('/features', locale)}>
            {isEn ? 'Explore all features' : '查看完整功能说明'}
          </Link>
        </p>
      </div>
    </section>
  )
}
