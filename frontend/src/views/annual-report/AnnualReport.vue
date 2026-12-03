<template>
  <div class="annual-report-module">
    <el-scrollbar height="100%">
      <div class="report-content" v-loading="loading">
        <div class="report-header">
          <div class="header-title">年度回顾</div>
          <el-date-picker
            v-model="selectedYear"
            type="year"
            value-format="YYYY"
            format="YYYY 年"
            placeholder="选择年份"
            :clearable="false"
            :disabled-date="disabledYear"
            @change="changeYear"
          />
        </div>

        <template v-if="report">
          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">总支出</div>
              <div class="metric-value color-red">{{ moneyText(report.totalExpense) }}</div>
              <div class="metric-yoy">{{ yoyText(report.yoy.totalExpense) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">总投资</div>
              <div class="metric-value color-red">{{ moneyText(report.investCost) }}</div>
              <div class="metric-yoy">{{ yoyText(report.yoy.investCost) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">总消费</div>
              <div class="metric-value color-red">{{ moneyText(report.totalConsumption) }}</div>
              <div class="metric-yoy">{{ yoyText(report.yoy.totalConsumption) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">总收入</div>
              <div class="metric-value color-green">{{ moneyText(report.totalIncome) }}</div>
              <div class="metric-yoy">{{ yoyText(report.yoy.totalIncome) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">粗算结余</div>
              <div class="metric-value">{{ moneyText(report.surplus) }}</div>
              <div class="metric-yoy">总收入减总消费，只作参考，不是家庭资产的变化</div>
            </div>
          </div>
        </template>
        <div v-else-if="!loading" class="empty-tip">暂无年度数据</div>

        <div class="panel">
          <div ref="monthChartEl" class="month-chart"></div>
        </div>

        <template v-if="report">
          <div class="panel">
            <div class="panel-title">规则洞察</div>
            <div v-if="report.insights.length === 0" class="panel-empty"></div>
            <div v-for="(item, index) in report.insights" :key="item.code + index" class="insight-item">
              <el-tag type="warning" size="small" effect="light">警示</el-tag>
              <div class="insight-body">
                <div class="insight-text">{{ item.text }}</div>
                <div v-if="item.code === 'abnormal_month'" class="insight-samples">
                  <div v-for="(sample, sampleIndex) in sampleList(item.evidence.samples)" :key="sampleIndex" class="sample-line">
                    {{ sample.date }}　{{ sample.typeName }}　{{ moneyText(sample.money) }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-title">支出分类</div>
            <el-table :data="report.categories" border class="report-table">
              <el-table-column label="分类" min-width="140">
                <template #default="{ row }">
                  {{ row.name }}<el-tag v-if="row.invest" class="invest-tag" size="small" type="info">投资</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="金额" align="right" min-width="110">
                <template #default="{ row }">{{ moneyText(row.money) }}</template>
              </el-table-column>
              <el-table-column label="占比" align="right" min-width="90">
                <template #default="{ row }">{{ row.share.toFixed(2) }}%</template>
              </el-table-column>
              <el-table-column label="较上年占比" align="right" min-width="110">
                <template #default="{ row }">{{ shareDeltaText(row.shareDelta) }}</template>
              </el-table-column>
            </el-table>
          </div>

          <div class="panel">
            <div class="panel-title">成员负担</div>
            <el-table :data="report.members" border class="report-table">
              <el-table-column prop="name" label="成员" min-width="120" />
              <el-table-column label="收入" align="right" min-width="110">
                <template #default="{ row }">{{ moneyText(row.income) }}</template>
              </el-table-column>
              <el-table-column label="实付" align="right" min-width="110">
                <template #default="{ row }">{{ moneyText(row.paid) }}</template>
              </el-table-column>
              <el-table-column label="应承担" align="right" min-width="110">
                <template #default="{ row }">{{ moneyText(row.borne) }}</template>
              </el-table-column>
              <el-table-column label="净额" align="right" min-width="110">
                <template #default="{ row }">
                  <span :class="row.net >= 0 ? 'color-green' : 'color-red'">{{ moneyText(row.net) }}</span>
                </template>
              </el-table-column>
            </el-table>
            <div class="panel-hint">按该年已保存的数量整年分摊，不使用「按累计收入分」。净额为正表示应收。</div>
          </div>

          <div class="panel">
            <div class="panel-title">年度文字</div>
            <div class="panel-hint">点击后才会生成，成功一次占用 1 次每日智能解析次数。文字只供阅读，不是权威数字，请以上面的数字为准。</div>
            <el-button type="primary" :loading="narrativeLoading" :disabled="narrativeLoading" @click="createNarrative">生成年度回顾</el-button>
            <div v-if="narrativeStale" class="stale-tip">生成期间账目有变化，文字可能与当前数字不一致。</div>
            <div v-if="narrativeParagraphs.length" class="narrative">
              <p v-for="(paragraph, index) in narrativeParagraphs" :key="index">{{ paragraph }}</p>
            </div>
          </div>
        </template>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup lang="ts">
import { useAnnualReport } from './hooks/use-annual-report'
import type { InsightSample } from './type'

const chartColors = ['#1f6f5b', '#c4893a', '#3a6ea8']
const {
  report,
  loading,
  selectedYear,
  narrativeLoading,
  narrativeStale,
  narrativeParagraphs,
  monthChartEl,
  changeYear,
  disabledYear,
  createNarrative,
  yoyText,
} = useAnnualReport({ colorOptions: chartColors })

/** 金额保留两位小数 */
const moneyText = (value: number) => Number(value || 0).toFixed(2)

/** 占比差文字，为空表示上年不可比 */
const shareDeltaText = (value: number | null) => {
  if (value === null || value === undefined) return '上年不可比'
  return `${value > 0 ? '+' : ''}${value.toFixed(2)} 个百分点`
}

/** 异常月洞察附带的大额支出 */
const sampleList = (value: unknown) => (Array.isArray(value) ? (value as InsightSample[]) : [])
</script>

<style lang="scss" scoped>
.annual-report-module {
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 20px;
  background: var(--ledger-paper);
  color: var(--ledger-ink);
  .color-red {
    color: var(--ledger-expense);
  }
  .color-green {
    color: var(--ledger-income);
  }
  .report-content {
    min-height: 200px;
    padding: 0 2px 2px;
  }
  .report-header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 14px;
    .header-title {
      font-size: 20px;
      font-weight: 600;
    }
  }
  .metric-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 14px;
  }
  .metric-card,
  .panel {
    border: 1px solid var(--ledger-line);
    border-radius: 12px;
    background: var(--ledger-surface);
  }
  .metric-card {
    padding: 14px 16px;
    .metric-label {
      color: var(--ledger-muted);
      font-size: 14px;
    }
    .metric-value {
      margin-top: 4px;
      font-size: 26px;
      font-weight: 700;
      line-height: 1.2;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
    }
    .metric-yoy {
      margin-top: 6px;
      color: var(--ledger-muted);
      font-size: 12px;
      line-height: 18px;
    }
  }
  .empty-tip {
    margin-bottom: 14px;
    color: var(--ledger-muted);
  }
  .panel {
    margin-bottom: 14px;
    padding: 14px 16px;
    .panel-title {
      margin-bottom: 10px;
      font-size: 15px;
      font-weight: 600;
    }
    .panel-hint {
      margin: 8px 0;
      color: var(--ledger-muted);
      font-size: 12px;
      line-height: 18px;
    }
  }
  .month-chart {
    width: 100%;
    height: 320px;
  }
  .insight-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 0;
    border-top: 1px solid var(--ledger-line);
    &:first-of-type {
      border-top: none;
    }
    .insight-text {
      font-size: 14px;
      line-height: 22px;
    }
    .sample-line {
      color: var(--ledger-muted);
      font-size: 12px;
      line-height: 20px;
      font-variant-numeric: tabular-nums;
    }
  }
  .report-table {
    width: 100%;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    :deep(.el-table__cell) {
      font-size: 14px;
      color: var(--ledger-ink);
    }
  }
  .invest-tag {
    margin-left: 8px;
  }
  .stale-tip {
    margin-top: 8px;
    color: var(--ledger-expense);
    font-size: 12px;
  }
  .narrative {
    margin-top: 12px;
    font-size: 14px;
    line-height: 24px;
    p {
      margin: 0 0 10px;
    }
  }
}
</style>
