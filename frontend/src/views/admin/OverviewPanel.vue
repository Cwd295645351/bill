<template>
  <div class="admin-overview" v-loading="loading">
    <div class="panel-toolbar">
      <div>
        <div class="toolbar-title">核心指标</div>
        <div class="toolbar-subtitle">数据统计不包含已删除记录</div>
      </div>
      <el-radio-group v-model="range" size="small" @change="load">
        <el-radio-button :label="7">近 7 日</el-radio-button>
        <el-radio-button :label="30">近 30 日</el-radio-button>
      </el-radio-group>
    </div>

    <div class="stat-grid" v-if="data">
      <div class="stat-item">
        <div class="label">有效用户</div>
        <div class="num">{{ data.userCount }}</div>
        <div class="meta">新增 {{ data.newUserCount }}</div>
      </div>
      <div class="stat-item">
        <div class="label">有效账本</div>
        <div class="num">{{ data.billCount }}</div>
        <div class="meta">新增 {{ data.newBillCount }}</div>
      </div>
      <div class="stat-item">
        <div class="label">微信绑定</div>
        <div class="num">{{ data.wechatBindCount }}</div>
        <div class="meta">累计绑定数</div>
      </div>
      <div class="stat-item">
        <div class="label">流水笔数</div>
        <div class="num">{{ data.transactionCount }}</div>
        <div class="meta">有效流水</div>
      </div>
      <div class="stat-item is-clickable" @click="goSecurity('password_mismatch')">
        <div class="label">今日登录失败</div>
        <div class="num">{{ data.todayLoginFailCount }}</div>
        <div class="meta">仅密码不匹配 · 点此查看</div>
      </div>
      <div class="stat-item is-clickable" @click="goSecurity('login_paused')">
        <div class="label">今日暂停</div>
        <div class="num">{{ data.todayPauseCount }}</div>
        <div class="meta">暂停开始次数 · 点此查看</div>
      </div>
      <div class="stat-item">
        <div class="label">在跑 AI 流</div>
        <div class="num">{{ data.activeStreamCount }}</div>
        <div class="meta">本进程助手生成路数</div>
      </div>
    </div>

    <div class="ai-block" v-if="data">
      <div class="section-title">AI 使用概览</div>
      <div class="section-subtitle">当前时间窗口内的调用情况</div>
      <div class="ai-stats">
        <div><span>调用次数</span><strong>{{ data.aiTotal }}</strong></div>
        <div><span>成功次数</span><strong>{{ data.aiSuccess }}</strong></div>
        <div><span>成功率</span><strong>{{ data.successRate === null ? '不适用' : pct(data.successRate) }}</strong></div>
        <div><span>Prompt Tokens</span><strong>{{ data.promptTokens }}</strong></div>
        <div><span>Completion Tokens</span><strong>{{ data.completionTokens }}</strong></div>
        <div><span>Total Tokens</span><strong>{{ data.totalTokens }}</strong></div>
      </div>
    </div>

    <div class="tables" v-if="data">
      <div class="table-wrap">
        <div class="table-heading"><div><div class="section-title">记账趋势</div><div class="section-subtitle">按自然日汇总</div></div></div>
        <div class="table-body">
          <el-table :data="data.transactionTrend" size="small" table-layout="fixed" height="100%">
            <el-table-column prop="date" label="日期" />
            <el-table-column prop="count" label="笔数" />
          </el-table>
        </div>
      </div>
      <div class="table-wrap">
        <div class="table-heading"><div><div class="section-title">AI 调用趋势</div><div class="section-subtitle">调用次数与 Token 用量</div></div></div>
        <div class="table-body">
          <el-table :data="data.aiTrend" size="small" table-layout="fixed" height="100%">
            <el-table-column prop="date" label="日期" />
            <el-table-column prop="total" label="调用" />
            <el-table-column prop="success" label="成功" />
            <el-table-column prop="totalTokens" label="tokens" />
          </el-table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { inject, onMounted, ref } from 'vue'
import { getAdminOverview } from './api'
import { ADMIN_NAVIGATE } from './admin-jump'

type OverviewData = {
  userCount: number
  billCount: number
  wechatBindCount: number
  transactionCount: number
  newUserCount: number
  newBillCount: number
  aiTotal: number
  aiSuccess: number
  successRate: number | null
  promptTokens: number
  completionTokens: number
  totalTokens: number
  transactionTrend: Array<{ date: string; count: number }>
  aiTrend: Array<{ date: string; total: number; success: number; totalTokens: number }>
  todayLoginFailCount: number
  todayPauseCount: number
  activeStreamCount: number
}

const navigate = inject(ADMIN_NAVIGATE)
const range = ref<7 | 30>(7)
const loading = ref(false)
const data = ref<OverviewData | null>(null)

const goSecurity = (action: string) => {
  navigate?.({ tab: 'security', action, today: true })
}

const pct = (n: number) => `${(Number(n) * 100).toFixed(1)}%`

const load = async () => {
  loading.value = true
  try {
    const [err, res] = await getAdminOverview({ params: { range: range.value } })
    if (err) return
    if (res.retCode !== 0) {
      ElMessage.error(res.message || '加载总览失败')
      data.value = null
      return
    }
    data.value = res.data
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.admin-overview {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.panel-toolbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.toolbar-title,
.section-title {
  color: var(--ledger-ink);
  font-size: 13px;
  font-weight: 600;
}
.toolbar-subtitle,
.section-subtitle {
  margin-top: 2px;
  color: var(--ledger-muted);
  font-size: 12px;
}
.stat-grid {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: 16px;
  border-top: 1px solid var(--ledger-line);
  border-bottom: 1px solid var(--ledger-line);
}
.stat-item {
  padding: 12px 16px 12px 0;
  &:nth-child(3n + 2),
  &:nth-child(3n) {
    padding-left: 16px;
    border-left: 1px solid var(--ledger-line);
  }
  &:nth-child(n + 4) {
    border-top: 1px solid var(--ledger-line);
  }
  .label {
    color: var(--ledger-muted);
    font-size: 12px;
  }
  .num {
    margin-top: 4px;
    color: var(--ledger-ink);
    font-size: 26px;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  .meta {
    margin-top: 4px;
    color: var(--ledger-faint);
    font-size: 12px;
  }
  .is-income {
    color: var(--ledger-income);
  }
  .is-expense {
    color: var(--ledger-expense);
  }
  &.is-clickable {
    cursor: pointer;
    &:hover .num {
      color: var(--ledger-accent);
    }
  }
}
.ai-block {
  flex: 0 0 auto;
  margin-bottom: 16px;
}
.ai-stats {
  margin-top: 10px;
  display: grid;
  grid-template-columns: repeat(6, minmax(74px, 1fr));
  > div {
    padding-left: 16px;
    border-left: 1px solid var(--ledger-line);
    &:first-child {
      padding-left: 0;
      border-left: 0;
    }
  }
  span,
  strong {
    display: block;
  }
  span {
    color: var(--ledger-muted);
    font-size: 12px;
  }
  strong {
    margin-top: 4px;
    color: var(--ledger-ink);
    font-size: 16px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }
}
.tables {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.table-wrap {
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ledger-line);
  border-radius: 12px;
  background: var(--ledger-surface);
}
.table-heading {
  flex: 0 0 auto;
  padding: 12px 14px 10px;
  border-bottom: 1px solid var(--ledger-line);
}
.table-body {
  flex: 1;
  min-height: 0;
}
@media (max-width: 960px) {
  .admin-overview {
    overflow: auto;
  }
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .stat-item {
    &:nth-child(3n + 2),
    &:nth-child(3n) {
      padding-left: 0;
      border-left: 0;
    }
    &:nth-child(even) {
      padding-left: 16px;
      border-left: 1px solid var(--ledger-line);
    }
    &:nth-child(n + 3) {
      border-top: 1px solid var(--ledger-line);
    }
  }
  .ai-stats {
    grid-template-columns: repeat(3, 1fr);
    row-gap: 12px;
    > div:nth-child(4) {
      padding-left: 0;
      border-left: 0;
    }
  }
  .tables {
    flex: none;
    grid-template-columns: 1fr;
    min-height: 420px;
  }
  .table-wrap {
    min-height: 200px;
  }
}
@media (max-width: 560px) {
  .panel-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }
  .stat-grid {
    grid-template-columns: 1fr;
  }
  .stat-item {
    padding-left: 0;
    border-left: 0;
    &:nth-child(even) {
      padding-left: 0;
      border-left: 0;
    }
    &:nth-child(n + 2) {
      border-top: 1px solid var(--ledger-line);
    }
  }
  .ai-stats {
    grid-template-columns: repeat(2, 1fr);
    > div:nth-child(odd) {
      padding-left: 0;
      border-left: 0;
    }
    > div:nth-child(even) {
      padding-left: 16px;
      border-left: 1px solid var(--ledger-line);
    }
  }
}
</style>
