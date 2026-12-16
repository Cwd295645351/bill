<script setup lang="ts">
</script>

<template>
  <header class="hero section">
    <div class="container hero__grid">
      <div class="hero__copy">
        <p class="eyebrow">家庭记账 · 分摊可算</p>
        <h1>记亿由薪</h1>
        <p class="lead hero__lead">
          个人记账、情侣分账、家庭共享账本，用同一套规则。支出算在谁头上可以分开记，公共开销按有效收入分摊，并直接给出该谁转账。
        </p>
        <div class="hero__cta">
          <ConversionCta label="立即开始" variant="primary" />
          <ConversionCta label="登录" variant="secondary" />
        </div>
      </div>
      <div class="hero__visual" aria-hidden="true">
        <div class="hero__panel surface">
          <p class="hero__kicker">两人账本 · 示意</p>
          <div class="hero__line">
            <span>晚饭 · 归属全部</span>
            <strong>¥200</strong>
          </div>
          <div class="hero__line">
            <span>有效收入相同</span>
            <span>各承担 ¥100</span>
          </div>
          <div class="hero__settle">
            <span>结算建议</span>
            <strong>乙 → 甲 转 100.00 元</strong>
          </div>
          <p>谁付款、算谁的，分开记</p>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.hero {
  padding-top: var(--space-8);
  padding-bottom: var(--space-7);
}

.hero__grid {
  display: grid;
  gap: var(--space-7);
  align-items: center;
}

.hero__lead {
  margin-bottom: var(--space-5);
}

.hero__cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  align-items: flex-start;
}

.hero__panel {
  padding: var(--space-6);
  box-shadow: var(--shadow-soft);
  min-height: 280px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--space-4);
  background:
    linear-gradient(160deg, rgba(231, 243, 239, 0.9), transparent 55%),
    var(--color-surface);
}

.hero__kicker {
  margin: 0;
  font-size: var(--text-xs);
  letter-spacing: 0.08em;
  color: var(--color-accent);
  font-weight: 600;
}

.hero__line,
.hero__settle {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-4);
  color: var(--color-muted);
}

.hero__line strong,
.hero__settle strong {
  font-family: var(--font-display);
  color: var(--color-ink);
  font-weight: 600;
}

.hero__settle {
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-line);
}

.hero__settle strong {
  color: var(--color-accent);
  font-size: var(--text-lg);
  text-align: right;
}

.hero__panel > p:last-child {
  margin: 0;
  font-size: var(--text-sm);
}

@media (min-width: 900px) {
  .hero__grid {
    grid-template-columns: 1.1fr 0.9fr;
  }
}
</style>
