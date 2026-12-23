import { ConversionCta } from '@/components/ConversionCta'

export function HeroSection() {
  return (
    <header className="hero section">
      <div className="container hero__grid">
        <div className="hero__copy">
          <p className="eyebrow">家庭记账 · 分摊可算</p>
          <h1>记亿由薪</h1>
          <p className="lead hero__lead">
            个人记账、情侣分账、家庭共享账本，用同一套规则。支出算在谁头上可以分开记，公共开销按有效收入分摊，并直接给出该谁转账。
          </p>
          <div className="hero__cta">
            <ConversionCta label="立即开始" variant="primary" />
            <ConversionCta label="登录" variant="secondary" />
          </div>
        </div>
        <div className="hero__visual" aria-hidden="true">
          <div className="hero__panel surface">
            <p className="hero__kicker">两人账本 · 示意</p>
            <div className="hero__line">
              <span>晚饭 · 归属全部</span>
              <strong>¥200</strong>
            </div>
            <div className="hero__line">
              <span>有效收入相同</span>
              <span>各承担 ¥100</span>
            </div>
            <div className="hero__settle">
              <span>结算建议</span>
              <strong>乙 → 甲 转 100.00 元</strong>
            </div>
            <p>谁付款、算谁的，分开记</p>
          </div>
        </div>
      </div>
    </header>
  )
}
