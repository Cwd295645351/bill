import type { BudgetDetailResult } from '../budget/types'
import type { AnnualInsight, AnnualInsightSample, AnnualReportResult } from './types'
import dayjs from 'dayjs'
import { fixMoney } from '../../utils/money'
import type { ExpenseSample } from './annual-report'

/** 总消费同比达到这个比率（绝对值）时出现消费同比 */
export const YOY_RATIO_THRESHOLD = 0.15
/** 分类占比变化达到这个百分点（绝对值）时出现结构漂移 */
export const SHARE_SHIFT_THRESHOLD = 5
/** 已花费超过预算的这个比例时出现预算偏紧 */
export const BUDGET_TIGHT_THRESHOLD = 0.9
/** 有消费的月份至少这么多，才判断异常月 */
export const ABNORMAL_MONTH_MIN_COUNT = 3
/** 某月总消费达到有消费月份平均值的这个倍数时算异常月 */
export const ABNORMAL_MONTH_MULTIPLE = 1.5
/** 异常月最多附带的大额支出笔数 */
export const ABNORMAL_MONTH_SAMPLE_LIMIT = 3

/** 生成洞察所需的输入。阈值是本文件的常量，调用方不能传入 */
export interface InsightInput {
  /** 已算好总量、同比、分类和月份的年报，insights 字段不读 */
  report: AnnualReportResult
  /** 所选年计入总支出的流水，用来给异常月取样 */
  expenseRows: ExpenseSample[]
  /** 所选年预算明细，没有预算时为空 */
  budgetDetails: BudgetDetailResult[]
}

/** 金额文本，保留两位 */
const yuan = (value: number) => `${fixMoney(value).toFixed(2)} 元`

/** 百分比文本，ratio 是小数比率 */
const percentOfRatio = (ratio: number) => `${(Math.abs(ratio) * 100).toFixed(2)}%`

/**
 * 消费同比：总消费同比比率的绝对值达到阈值，且比率存在。
 * @param report 年报
 * @returns 0 或 1 条洞察
 */
const consumptionYoyInsight = (report: AnnualReportResult): AnnualInsight[] => {
  const { delta, ratio } = report.yoy.totalConsumption
  if (ratio === null || delta === null || Math.abs(ratio) < YOY_RATIO_THRESHOLD) return []
  const up = delta > 0
  return [
    {
      code: 'consumption_yoy',
      level: 'warn',
      text: `${report.year} 年总消费 ${yuan(report.totalConsumption)}，比上年${up ? '增加' : '减少'} ${yuan(Math.abs(delta))}（${percentOfRatio(ratio)}）。`,
      evidence: {
        year: report.year,
        totalConsumption: report.totalConsumption,
        previousTotalConsumption: fixMoney(report.totalConsumption - delta),
        delta,
        ratio
      }
    }
  ]
}

/**
 * 结构漂移：某分类占总支出的比例变化达到阈值。编号 1015 必须写明是投资。
 * @param report 年报
 * @returns 每个达到阈值的分类一条，变化大的在前
 */
const shareShiftInsights = (report: AnnualReportResult): AnnualInsight[] =>
  report.categories
    .filter((item) => item.shareDelta !== null && Math.abs(item.shareDelta) >= SHARE_SHIFT_THRESHOLD)
    .sort((a, b) => Math.abs(b.shareDelta as number) - Math.abs(a.shareDelta as number))
    .map((item) => {
      const delta = item.shareDelta as number
      const previousShare = fixMoney(item.share - delta)
      const label = item.invest ? `「${item.name}」（投资，不计入日常消费）` : `「${item.name}」`
      return {
        code: 'share_shift' as const,
        level: 'warn' as const,
        text: `${label}占总支出的比例由 ${previousShare.toFixed(2)}% ${delta > 0 ? '升至' : '降至'} ${item.share.toFixed(2)}%，变化 ${Math.abs(delta).toFixed(2)} 个百分点。`,
        evidence: {
          costTypeId: item.costTypeId,
          money: item.money,
          share: item.share,
          previousShare,
          shareDelta: delta
        }
      }
    })

/**
 * 预算偏紧：预算大于 0 且已花费超过预算的 90%。数字直接取预算明细，与预算页一致。
 * @param details 所选年预算明细
 * @returns 每个达到阈值的分类一条
 */
const budgetTightInsights = (details: BudgetDetailResult[]): AnnualInsight[] =>
  details
    .filter((item) => Number(item.budget) > 0 && Number(item.cost) / Number(item.budget) > BUDGET_TIGHT_THRESHOLD)
    .map((item) => {
      const budget = Number(item.budget)
      const cost = Number(item.cost)
      const ratio = Number((cost / budget).toFixed(4))
      const name = item.costTypeName || '未分类'
      return {
        code: 'budget_tight' as const,
        level: 'warn' as const,
        text: `「${name}」预算 ${yuan(budget)}，已花费 ${yuan(cost)}，达到预算的 ${(ratio * 100).toFixed(2)}%。`,
        evidence: { costTypeId: String(item.costTypeId ?? ''), budget, cost, ratio }
      }
    })

/**
 * 异常月：有消费的月份不少于 3 个，且某月总消费达到这些月份平均值的 1.5 倍。
 * 附该月计入总支出的金额最大的最多 3 笔。
 * @param report 年报
 * @param expenseRows 所选年计入总支出的流水
 * @returns 每个异常月一条
 */
const abnormalMonthInsights = (report: AnnualReportResult, expenseRows: ExpenseSample[]): AnnualInsight[] => {
  const active = report.months.filter((item) => item.totalConsumption > 0)
  if (active.length < ABNORMAL_MONTH_MIN_COUNT) return []
  const average = active.reduce((sum, item) => sum + item.totalConsumption, 0) / active.length
  return active
    .filter((item) => item.totalConsumption >= average * ABNORMAL_MONTH_MULTIPLE)
    .map((item) => {
      const samples: AnnualInsightSample[] = expenseRows
        .filter((row) => dayjs(row.date).month() + 1 === item.month)
        .sort((a, b) => b.money - a.money || b.date - a.date)
        .slice(0, ABNORMAL_MONTH_SAMPLE_LIMIT)
        .map((row) => ({ date: dayjs(row.date).format('YYYY-MM-DD'), typeName: row.typeName, money: fixMoney(row.money) }))
      const multiple = Number((item.totalConsumption / average).toFixed(2))
      return {
        code: 'abnormal_month' as const,
        level: 'warn' as const,
        text: `${item.month} 月总消费 ${yuan(item.totalConsumption)}，是有消费月份平均值（${yuan(average)}）的 ${multiple.toFixed(2)} 倍。`,
        evidence: {
          month: item.month,
          totalConsumption: item.totalConsumption,
          average: fixMoney(average),
          multiple,
          samples
        }
      }
    })
}

/**
 * 按固定阈值生成年度洞察。没有达到阈值时返回空数组，不用「正常」凑数。
 * @param input 年报、该年支出流水和预算明细
 * @returns 洞察列表，顺序为消费同比、结构漂移、预算偏紧、异常月
 */
export const buildInsights = (input: InsightInput): AnnualInsight[] => [
  ...consumptionYoyInsight(input.report),
  ...shareShiftInsights(input.report),
  ...budgetTightInsights(input.budgetDetails),
  ...abnormalMonthInsights(input.report, input.expenseRows)
]
