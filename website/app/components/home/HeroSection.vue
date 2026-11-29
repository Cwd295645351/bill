<script setup lang="ts">
</script>

<template>
  <header class="hero section">
    <div class="container hero__grid">
      <div class="hero__copy">
        <p class="eyebrow">家庭记账 · 清晰可信</p>
        <h1>记亿由薪</h1>
        <p class="lead hero__lead">
          把每一笔收支记清楚。面向个人、情侣与家庭的简洁记账工具——共享账本、透明开销、可信复盘。
        </p>
        <div class="hero__cta">
          <ConversionCta label="立即开始" variant="primary" />
          <ConversionCta label="登录" variant="secondary" />
        </div>
      </div>
      <div class="hero__visual" aria-hidden="true">
        <div class="hero__panel surface">
          <div class="hero__row">
            <span>本月结余</span>
            <strong>+¥3,280</strong>
          </div>
          <div class="hero__bars">
            <span style="--h: 62%"></span>
            <span style="--h: 44%"></span>
            <span style="--h: 78%"></span>
            <span style="--h: 51%"></span>
            <span style="--h: 69%"></span>
          </div>
          <p>共享账本 · 收支一眼看清</p>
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
  background:
    linear-gradient(160deg, rgba(231, 243, 239, 0.9), transparent 55%),
    var(--color-surface);
}

.hero__row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  color: var(--color-muted);
}

.hero__row strong {
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  color: var(--color-accent);
}

.hero__bars {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: end;
  gap: 0.65rem;
  height: 8rem;
  margin: var(--space-5) 0;
}

.hero__bars span {
  display: block;
  height: var(--h);
  border-radius: 8px 8px 4px 4px;
  background: linear-gradient(180deg, var(--color-accent), #4d9988);
  opacity: 0.85;
}

.hero__panel > p {
  margin: 0;
  font-size: var(--text-sm);
}

@media (min-width: 900px) {
  .hero__grid {
    grid-template-columns: 1.1fr 0.9fr;
  }
}
</style>
