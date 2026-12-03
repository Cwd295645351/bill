import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useBillStore } from '@/store'
import * as echarts from 'echarts'
import { generateAnnualNarrative, getAnnualReport } from '../api'

import type { AnnualNarrativeResult, AnnualReport, YoyItem } from '../type'

/** 年度回顾可选年份范围，与后端一致 */
export const MIN_YEAR = 1900
export const MAX_YEAR = 2100

/** 浏览器当前的 IANA 时区，只用来判断「今年」 */
const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}

export const useAnnualReport = (options: { colorOptions: string[] }) => {
  const { colorOptions } = options
  const store = useBillStore()
  const { billId } = storeToRefs(store)

  const report = ref<AnnualReport | null>(null)
  const loading = ref(false)
  /** 年份选择框的值，只在用户改选或接口回显时变动 */
  const selectedYear = ref('')
  /** 过期响应丢弃用的序号 */
  let requestSeq = 0

  /** 生成的年度文字，只在点击后才有 */
  const narrative = ref('')
  const narrativeLoading = ref(false)
  /** 文字对应的年报与当前页面数字不一致时提示 */
  const narrativeStale = ref(false)

  const monthChart = shallowRef<echarts.ECharts | null>(null)
  const monthChartEl = ref<HTMLElement | null>(null)

  /** 不选年份时由服务端按浏览器时区取今年 */
  const loadReport = async (year?: string) => {
    if (!billId.value) return
    const seq = ++requestSeq
    const params: Record<string, string> = { billId: billId.value }
    const timezone = browserTimeZone()
    if (timezone) params.timezone = timezone
    if (year) params.year = year
    loading.value = true
    try {
      const [err, res] = await getAnnualReport({ params })
      if (seq !== requestSeq) return
      if (err) return
      if (res.retCode === 0) {
        report.value = res.data as AnnualReport
        selectedYear.value = String(res.data.year)
        narrative.value = ''
        narrativeStale.value = false
      } else {
        ElMessage.error('查询年度回顾失败，' + res.message)
      }
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  /** 用户改选年份后重新查询 */
  const changeYear = (year: string | null) => {
    if (!year) return
    loadReport(year)
  }

  /** 超出可选范围的年份不可选；今年之后（包括明年）也不可选，年度回顾只看已经发生的年份 */
  const disabledYear = (date: Date) =>
    date.getFullYear() < MIN_YEAR || date.getFullYear() > Math.min(MAX_YEAR, new Date().getFullYear())

  /** 点击后才生成年度文字。失败时只提示，年度数字保持原样 */
  const createNarrative = async () => {
    if (!report.value || !billId.value || narrativeLoading.value) return
    const data: Record<string, string | number> = { billId: billId.value, year: report.value.year }
    const timezone = browserTimeZone()
    if (timezone) data.timezone = timezone
    narrativeLoading.value = true
    try {
      const [err, res] = await generateAnnualNarrative({ data })
      if (err) return
      if (res.retCode !== 0) {
        ElMessage.error(res.message || '年度文字未能生成')
        return
      }
      const result = res.data as AnnualNarrativeResult
      narrative.value = result.narrative
      const page = report.value
      narrativeStale.value =
        !page ||
        result.year !== page.year ||
        result.report.totalExpense !== page.totalExpense ||
        result.report.totalConsumption !== page.totalConsumption ||
        result.report.totalIncome !== page.totalIncome
    } finally {
      narrativeLoading.value = false
    }
  }

  /** 把年度文字拆成段落展示 */
  const narrativeParagraphs = computed(() =>
    narrative.value
      .split(/\r?\n\s*\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean),
  )

  /** 同比文字。差额和比率都为空写「上年不可比」，只有差额时不写百分比 */
  const yoyText = (item: YoyItem | undefined) => {
    if (!item || item.delta === null) return '上年不可比'
    const sign = item.delta > 0 ? '+' : ''
    const delta = `较上年 ${sign}${item.delta.toFixed(2)}`
    if (item.ratio === null) return delta
    const ratioSign = item.ratio > 0 ? '+' : ''
    return `${delta}（${ratioSign}${(item.ratio * 100).toFixed(2)}%）`
  }

  /** 绘制十二个月的柱状图 */
  const setMonthChart = () => {
    if (!monthChart.value || !report.value) return
    const months = report.value.months
    monthChart.value.setOption(
      {
        title: { text: `${report.value.year} 年各月收支`, textStyle: { color: '#1f2430', fontSize: 14, fontWeight: 600 } },
        color: colorOptions,
        tooltip: { trigger: 'axis' },
        legend: { data: ['总消费', '总投资', '总收入'], textStyle: { color: '#6b7280' } },
        grid: { top: 56, left: '1%', right: '1%', bottom: '0%', containLabel: true },
        xAxis: { type: 'category', data: months.map((item) => `${item.month} 月`), axisLabel: { color: '#6b7280' } },
        yAxis: { type: 'value', axisLabel: { color: '#6b7280' } },
        series: [
          { name: '总消费', type: 'bar', data: months.map((item) => item.totalConsumption) },
          { name: '总投资', type: 'bar', data: months.map((item) => item.investCost) },
          { name: '总收入', type: 'bar', data: months.map((item) => item.totalIncome) },
        ],
      },
      true,
    )
  }

  const handleResize = () => monthChart.value?.resize()

  watch(report, () => setMonthChart())

  watch(
    billId,
    (val) => {
      report.value = null
      narrative.value = ''
      narrativeStale.value = false
      selectedYear.value = ''
      if (val) loadReport()
    },
    { immediate: true },
  )

  onMounted(() => {
    if (monthChartEl.value) {
      monthChart.value = echarts.init(monthChartEl.value)
      setMonthChart()
    }
    window.addEventListener('resize', handleResize)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', handleResize)
    monthChart.value?.dispose()
    monthChart.value = null
  })

  return {
    report,
    loading,
    selectedYear,
    narrative,
    narrativeLoading,
    narrativeStale,
    narrativeParagraphs,
    monthChartEl,
    changeYear,
    disabledYear,
    createNarrative,
    yoyText,
  }
}
