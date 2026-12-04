<template>
  <div class="annual-report-module">
    <el-scrollbar height="100%">
      <div class="report-content" v-loading="loading">
        <div class="report-header">
          <div class="header-title">年度回顾</div>
          <el-date-picker v-model="selectedYear" type="year" value-format="YYYY" format="YYYY 年" placeholder="选择年份" :clearable="false" :disabled-date="disabledYear" @change="changeYear" />
        </div>

        <template v-if="report">
          <div class="metric-grid">
            <div class="metric-card">
              <div class="metric-label">总支出</div>
              <div class="metric-value color-red">{{ moneyText(report.totalExpense) }}</div>
              <div class="metric-yoy" :class="changeTone(report.yoy.totalExpense.delta, 'expense')">{{ yoyText(report.yoy.totalExpense) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">总投资</div>
              <div class="metric-value color-red">{{ moneyText(report.investCost) }}</div>
              <div class="metric-yoy" :class="changeTone(report.yoy.investCost.delta, 'income')">{{ yoyText(report.yoy.investCost) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">总消费</div>
              <div class="metric-value color-red">{{ moneyText(report.totalConsumption) }}</div>
              <div class="metric-yoy" :class="changeTone(report.yoy.totalConsumption.delta, 'expense')">{{ yoyText(report.yoy.totalConsumption) }}</div>
            </div>
            <div class="metric-card">
              <div class="metric-label">总收入</div>
              <div class="metric-value color-green">{{ moneyText(report.totalIncome) }}</div>
              <div class="metric-yoy" :class="changeTone(report.yoy.totalIncome.delta, 'income')">{{ yoyText(report.yoy.totalIncome) }}</div>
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
            <div class="insight-head">
              <div class="panel-title">规则洞察</div>
              <div v-if="report.insights.length" class="insight-head-hint">短标签移上去可以看到完整说明。金额仍以支出分类表为准。</div>
            </div>
            <div v-if="report.insights.length === 0" class="panel-empty"></div>
            <template v-else>
              <div class="insight-columns">
                <section class="insight-section">
                  <div class="insight-section-title">
                    <span class="mark mark-warn"></span>需要留意<span class="count">{{ warningInsights.length }}</span>
                  </div>
                  <div v-for="(item, index) in warningProse" :key="'warn-' + item.code + index" class="insight-item">
                    <el-tag type="warning" size="small" effect="light">警示</el-tag>
                    <div class="insight-body">
                      <div class="insight-text">
                        <span v-for="(segment, segmentIndex) in insightSegments(item)" :key="segmentIndex" :class="segmentTone(segment)">{{ segment.text }}</span>
                      </div>
                      <div v-if="item.code === 'abnormal_month'" class="insight-samples">
                        <div v-for="(sample, sampleIndex) in sampleList(item.evidence.samples)" :key="sampleIndex" class="sample-line">
                          {{ sample.date }}　{{ sample.typeName }}　{{ moneyText(sample.money) }}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div v-for="group in warningMetricGroups" :key="'warn-' + group.code" class="insight-subgroup">
                    <div class="subgroup-label">{{ group.title }}</div>
                    <div class="insight-chips">
                      <el-tooltip v-for="chip in group.chips" :key="chip.key" :content="chip.text" placement="top" :show-after="300" popper-class="annual-insight-tip">
                        <span class="insight-chip">
                          <span class="chip-name">{{ chip.label }}</span>
                          <span class="chip-change" :class="changeTone(chip.delta, 'expense')">{{ chip.change }}</span>
                        </span>
                      </el-tooltip>
                    </div>
                  </div>
                  <div v-if="warningInsights.length === 0" class="insight-empty">没有需要留意的变化</div>
                </section>
                <section class="insight-section">
                  <div class="insight-section-title">
                    <span class="mark mark-good"></span>有所改善<span class="count">{{ improvementInsights.length }}</span>
                  </div>
                  <div v-for="(item, index) in improvementProse" :key="'good-' + item.code + index" class="insight-item">
                    <el-tag type="success" size="small" effect="light">改善</el-tag>
                    <div class="insight-body">
                      <div class="insight-text">
                        <span v-for="(segment, segmentIndex) in insightSegments(item)" :key="segmentIndex" :class="segmentTone(segment)">{{ segment.text }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-for="group in improvementMetricGroups" :key="'good-' + group.code" class="insight-subgroup">
                    <div class="subgroup-label">{{ group.title }}</div>
                    <div class="insight-chips">
                      <el-tooltip v-for="chip in group.chips" :key="chip.key" :content="chip.text" placement="top" :show-after="300" popper-class="annual-insight-tip">
                        <span class="insight-chip">
                          <span class="chip-name">{{ chip.label }}</span>
                          <span class="chip-change" :class="changeTone(chip.delta, 'expense')">{{ chip.change }}</span>
                        </span>
                      </el-tooltip>
                    </div>
                  </div>
                  <div v-if="improvementInsights.length === 0" class="insight-empty">没有比上年变好的项目</div>
                </section>
              </div>
            </template>
          </div>

          <div class="panel">
            <div class="panel-title">支出分类</div>
            <el-table :data="report.categories" class="report-table">
              <el-table-column label="分类" min-width="140">
                <template #default="{ row }"> {{ row.name }}<el-tag v-if="row.invest" class="invest-tag" size="small" type="info">投资</el-tag> </template>
              </el-table-column>
              <el-table-column label="金额" align="right" min-width="110">
                <template #default="{ row }">{{ moneyText(row.money) }}</template>
              </el-table-column>
              <el-table-column label="同比" align="right" min-width="100">
                <template #default="{ row }">
                  <span :class="changeTone(row.yoy.delta, 'expense')">{{ categoryYoyText(row.yoy) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="占比" align="right" min-width="90">
                <template #default="{ row }">{{ row.share.toFixed(2) }}%</template>
              </el-table-column>
              <el-table-column label="占比变化" align="right" min-width="100">
                <template #default="{ row }">
                  <span :class="changeTone(row.shareDelta, 'expense')">{{ shareChangeText(row.shareDelta) }}</span>
                </template>
              </el-table-column>
            </el-table>
          </div>

          <div class="panel">
            <div class="panel-title">成员负担</div>
            <div class="panel-hint member-hint">按该年已保存的数量整年分摊，不使用「按累计收入分」。净额为正表示应收。</div>
            <el-table :data="report.members" class="report-table">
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
          </div>

          <div class="panel">
            <div class="panel-title">年度文字</div>
            <div class="panel-hint">点击后才会生成，成功一次占用 1 次每日智能解析次数。文字只供阅读，不是权威数字，请以上面的数字为准。</div>
            <el-button type="primary" :loading="narrativeLoading" :disabled="narrativeLoading" @click="createNarrative">生成年度回顾</el-button>
            <div v-if="narrativeStale" class="stale-tip">生成期间账目有变化，文字可能与当前数字不一致。</div>
            <div v-if="narrative" class="narrative">
              <MarkdownRender :content="renderedNarrative" v-bind="NARRATIVE_RENDER_OPTIONS" :custom-id="NARRATIVE_CUSTOM_ID" />
            </div>
          </div>
        </template>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { MarkdownRender } from 'markstream-vue'
import { useAnnualReport } from './hooks/use-annual-report'
import { categoryYoyText, changeTone, segmentTone, signedPercent } from './change-style'
import { NARRATIVE_CUSTOM_ID, NARRATIVE_RENDER_OPTIONS, normalizeNarrativeMarks, registerNarrativeRender } from './narrative-render'
import type { AnnualInsight, InsightSample, InsightSegment } from './type'

const chartColors = ['#1f6f5b', '#c4893a', '#3a6ea8']
const { report, loading, selectedYear, narrativeLoading, narrative, narrativeStale, monthChartEl, changeYear, disabledYear, createNarrative, yoyText } = useAnnualReport({ colorOptions: chartColors })

// 年度文字的覆盖组件只在专属 custom-id 下注册一次
registerNarrativeRender()
// 两种高亮写法统一成 ==…==，交给内置 HighlightNode 渲染
const renderedNarrative = computed(() => normalizeNarrativeMarks(narrative.value))

/** 金额保留两位小数 */
const moneyText = (value: number) => Number(value || 0).toFixed(2)

/** 占比变化文字，为空表示上年不可比，数值是两个占比相减的百分点数，用百分号显示 */
const shareChangeText = (value: number | null) => {
  if (value === null || value === undefined) return '上年不可比'
  return signedPercent(value)
}

/** 洞察按片段渲染；旧响应没有 segments 时回退成一个纯文字片段 */
const insightSegments = (item: AnnualInsight): InsightSegment[] => (item.segments && item.segments.length ? item.segments : [{ text: item.text }])

/** 异常月洞察附带的大额支出 */
const sampleList = (value: unknown) => (Array.isArray(value) ? (value as InsightSample[]) : [])

/** 可以收成「名称 + 变化」的洞察。预算、异常月、单笔仍用完整句子 */
const METRIC_CODES = ['consumption_yoy', 'share_shift', 'category_yoy', 'same_month_yoy'] as const

/** 短标签的分组。标题按变差、变好写成用户能直接看懂的话 */
const METRIC_GROUPS = [
  { code: 'consumption_yoy', warn: '总消费比上年增加了', good: '总消费比上年减少了' },
  { code: 'share_shift', warn: '这些分类占今年总支出的比例，比上年高了', good: '这些分类占今年总支出的比例，比上年低了' },
  { code: 'category_yoy', warn: '这些分类比上年花得更多', good: '这些分类比上年花得更少' },
  { code: 'same_month_yoy', warn: '这些月比去年同月花得更多', good: '这些月比去年同月花得更少' },
] as const

/** 从证据里取出数字，不是数字时为空 */
const evidenceNumber = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)

/** 从结论里取出分类名；投资分类带上简短标注 */
const insightName = (text: string) => {
  const name = text.match(/「([^」]*)」/)?.[1]?.trim() || '未分类'
  return text.includes('（投资，不计入日常消费）') ? `${name}（投资）` : name
}

/**
 * 把一条变化类洞察收成短标签。
 * @param item 洞察
 * @returns 名称、带正负号的变化、用于着色的差额
 */
const insightBrief = (item: AnnualInsight) => {
  const ratio = evidenceNumber(item.evidence.ratio)
  const shareDelta = evidenceNumber(item.evidence.shareDelta)
  const delta = evidenceNumber(item.evidence.delta)
  const change = ratio === null ? '' : signedPercent(ratio * 100)
  if (item.code === 'consumption_yoy') return { label: '总消费', change, delta }
  if (item.code === 'share_shift') return { label: insightName(item.text), change: shareDelta === null ? '' : signedPercent(shareDelta), delta: shareDelta }
  if (item.code === 'same_month_yoy') {
    const month = evidenceNumber(item.evidence.monthNumber)
    return { label: month === null ? '某月' : `${month} 月`, change, delta }
  }
  return { label: insightName(item.text), change, delta }
}

/** 需要读完整句子的洞察，保持原有顺序 */
const proseInsights = (items: AnnualInsight[]) => items.filter((item) => !METRIC_CODES.includes(item.code as (typeof METRIC_CODES)[number]))

/** 按总消费、支出比例、分类花费、各月分组，组内保持接口返回的顺序 */
const metricGroups = (items: AnnualInsight[], improved: boolean) =>
  METRIC_GROUPS.map((group) => ({
    code: group.code,
    title: improved ? group.good : group.warn,
    chips: items.filter((item) => item.code === group.code).map((item, index) => ({ key: `${group.code}-${index}`, text: item.text, ...insightBrief(item) })),
  })).filter((group) => group.chips.length > 0)

const warningInsights = computed(() => (report.value?.insights ?? []).filter((item) => item.level !== 'good'))
const improvementInsights = computed(() => (report.value?.insights ?? []).filter((item) => item.level === 'good'))
const warningProse = computed(() => proseInsights(warningInsights.value))
const warningMetricGroups = computed(() => metricGroups(warningInsights.value, false))
const improvementProse = computed(() => proseInsights(improvementInsights.value))
const improvementMetricGroups = computed(() => metricGroups(improvementInsights.value, true))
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
  /* 变化数字的升降色，只取主题变量，不写死色值 */
  .tone-income,
  .metric-card .metric-yoy.tone-income {
    color: var(--ledger-income);
  }
  .tone-expense,
  .metric-card .metric-yoy.tone-expense {
    color: var(--ledger-expense);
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
  .insight-head {
    margin-bottom: 10px;
    .panel-title {
      margin-bottom: 4px;
    }
  }
  .member-hint {
    margin: 0 0 10px;
  }
  .insight-head-hint {
    color: var(--ledger-muted);
    font-size: 14px;
    line-height: 18px;
  }
  .insight-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    align-items: start;
  }
  .insight-section {
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--ledger-line);
    border-radius: 10px;
    background: var(--ledger-paper);
  }
  .insight-empty {
    color: var(--ledger-muted);
    font-size: 14px;
    line-height: 18px;
  }
  .insight-section-title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
    font-size: 14px;
    font-weight: 600;
    .count {
      color: var(--ledger-muted);
      font-weight: 400;
    }
  }
  .mark {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  .mark-warn {
    background: var(--ledger-expense);
  }
  .mark-good {
    background: var(--ledger-income);
  }
  .insight-subgroup {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    margin-top: 10px;
  }
  .subgroup-label {
    color: var(--ledger-muted);
    font-size: 14px;
    line-height: 18px;
  }
  .insight-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .insight-chip {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    padding: 3px 8px;
    border: 1px solid var(--ledger-line);
    border-radius: 8px;
    background: var(--ledger-paper);
    font-size: 14px;
    line-height: 20px;
    .chip-change {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }
  :global(.annual-insight-tip) {
    max-width: 420px;
    line-height: 1.5;
  }
  .insight-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 0;
    border-top: 1px solid var(--ledger-line);
    &:first-of-type {
      border-top: none;
      padding-top: 0;
    }
    .insight-text {
      font-size: 14px;
      line-height: 22px;
    }
    .sample-line {
      color: var(--ledger-muted);
      font-size: 14px;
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
    color: var(--ledger-ink);
    /* 覆盖组件输出的 span 不带本页面的作用域属性，必须用 :deep */
    :deep(p) {
      margin: 0 0 10px;
      border: 1px dotted #eee;
      padding: 0px 10px;
      background: #fefefe;
      border-radius: 4px;
    }
    :deep(.narrative-expense) {
      color: var(--ledger-expense);
    }
    :deep(.narrative-income) {
      color: var(--ledger-income);
    }
  }
}
</style>
