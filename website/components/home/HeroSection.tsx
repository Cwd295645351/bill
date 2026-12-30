import { ConversionCta } from '@/components/ConversionCta'
import type { WebsiteLocale } from '@/lib/i18n'
import { MOBILE_ENTRY_PATH } from '@/lib/navigation'

interface HeroSectionProps {
  locale?: WebsiteLocale
}

export function HeroSection({ locale = 'zh-CN' }: HeroSectionProps) {
  const isEn = locale === 'en-US'

  return (
    <header className="hero section">
      <div className="container hero__grid">
        <div className="hero__copy">
          <p className="eyebrow">
            {isEn ? 'Shared Ledgers · Fair Splitting' : '家庭记账 · 分摊可算'}
          </p>
          <h1>{isEn ? 'PayNote' : '记亿由薪'}</h1>
          <p className="lead hero__lead">
            {isEn
              ? 'One clear set of rules for personal tracking, couple splitting, and family shared ledgers. Separate who paid from who owns each expense, split shared costs by effective income, and see exactly who transfers to whom.'
              : '个人记账、情侣分账、家庭共享账本，用同一套规则。支出算在谁头上可以分开记，公共开销按有效收入分摊，并直接给出该谁转账。'}
          </p>
          <div className="hero__cta">
            <ConversionCta
              label={isEn ? 'Get Started' : '立即开始'}
              variant="primary"
              locale={locale}
            />
            <ConversionCta
              label={isEn ? 'Log In' : '登录'}
              variant="secondary"
              locale={locale}
            />
            <ConversionCta
              label={isEn ? 'Mobile Web' : '手机版'}
              href={MOBILE_ENTRY_PATH}
              variant="secondary"
              locale={locale}
            />
          </div>
        </div>
        <div className="hero__visual" aria-hidden="true">
          <div className="hero__panel surface">
            <p className="hero__kicker">
              {isEn ? '2-Member Ledger · Example' : '两人账本 · 示意'}
            </p>
            <div className="hero__line">
              <span>{isEn ? 'Dinner · Belongs To: All' : '晚饭 · 归属全部'}</span>
              <strong>¥200</strong>
            </div>
            <div className="hero__line">
              <span>{isEn ? 'Equal effective income' : '有效收入相同'}</span>
              <span>{isEn ? '¥100 each' : '各承担 ¥100'}</span>
            </div>
            <div className="hero__settle">
              <span>{isEn ? 'Settlement' : '结算建议'}</span>
              <strong>{isEn ? 'Member B → A · ¥100.00' : '乙 → 甲 转 100.00 元'}</strong>
            </div>
            <p>{isEn ? 'Track who paid and who owns it separately' : '谁付款、算谁的，分开记'}</p>
          </div>
        </div>
      </div>
    </header>
  )
}
