import type { BudgetDetailResult } from '../budget/types'
import type {
  AnnualInsight,
  AnnualInsightCode,
  AnnualInsightSample,
  AnnualInsightSegment,
  AnnualMonth,
  AnnualReportResult
} from './types'
import dayjs from 'dayjs'
import { fixMoney } from '../../utils/money'
import type { ReportClock } from '../../utils/timezone'
import type { ExpenseSample } from './annual-report'
import { isInvestCost } from './invest'
import type { Locale } from '../../http/locale'

/** 总消费同比达到这个比率（绝对值）时出现消费同比 */
export const YOY_RATIO_THRESHOLD = 0.15
/** 分类占比变化达到这个百分点（绝对值）时出现结构漂移 */
export const SHARE_SHIFT_THRESHOLD = 10
/** 已花费超过预算的这个比例时出现预算偏紧 */
export const BUDGET_TIGHT_THRESHOLD = 0.9
/** 有消费的月份至少这么多，才判断异常月 */
export const ABNORMAL_MONTH_MIN_COUNT = 3
/** 某月总消费达到有消费月份平均值的这个倍数时算异常月 */
export const ABNORMAL_MONTH_MULTIPLE = 1.5
/** 异常月最多附带的大额支出笔数 */
export const ABNORMAL_MONTH_SAMPLE_LIMIT = 3

/** 总消费同比比率比总收入同比比率高出这么多个百分点时出现收支剪刀差 */
export const SCISSORS_GAP_POINTS = 10
/** 粗算结余率比上年下降这么多个百分点时出现结余率明显变差 */
export const SURPLUS_RATE_DROP_POINTS = 10
/** 分类金额同比比率的绝对值达到这个值时出现分类金额同比 */
export const CATEGORY_YOY_RATIO_THRESHOLD = 0.1
/** 分类金额同比的金额下限，单位元。所选年与上一年金额都低于这个数时不出现 */
export const CATEGORY_YOY_MIN_MONEY = 2000
/** 已花费超过「预算乘时间进度」的这个倍数时出现预算花得比时间快 */
export const BUDGET_FAST_MULTIPLE = 1.2
/** 全年已过去至少这么多天，才判断预算花得比时间快 */
export const BUDGET_FAST_MIN_DAYS = 30
/** 已结束年份的已花费低于预算的这个比例时出现预算远高于实际 */
export const BUDGET_SLACK_RATIO = 0.5
/** 单笔金额达到全年总消费的这个百分比时出现单笔过大 */
export const LARGE_EXPENSE_SHARE_PERCENT = 10
/** 计入总消费的记账至少这么多笔，才判断单笔过大 */
export const LARGE_EXPENSE_MIN_COUNT = 10
/** 单笔过大最多列出的笔数 */
export const LARGE_EXPENSE_LIMIT = 3
/** 某月总消费同比比率的绝对值达到这个值时才可能出现同比同月 */
export const SAME_MONTH_RATIO_THRESHOLD = 0.5
/** 同比同月的金额差达到所选年总消费的这个百分比时才出现，避免小金额误报 */
export const SAME_MONTH_MIN_GAP_PERCENT = 3

/** 洞察所需的上一年摘要 */
export interface InsightPrevious {
  /** 上一年是否有任何未删除记账 */
  hasRecords: boolean
  /** 上一年总收入，单位元 */
  totalIncome: number
  /** 上一年总消费，单位元 */
  totalConsumption: number
  /** 上一年十二个月，下标 0 为 1 月 */
  months: AnnualMonth[]
}

/** 生成洞察所需的输入。阈值是本文件的常量，调用方不能传入 */
export interface InsightInput {
  /** 已算好总量、同比、分类和月份的年报，insights 字段不读 */
  report: AnnualReportResult
  /** 所选年计入总支出的流水，用来给异常月和单笔过大取样 */
  expenseRows: ExpenseSample[]
  /** 所选年预算明细，没有预算时为空 */
  budgetDetails: BudgetDetailResult[]
  /** 上一年摘要 */
  previous: InsightPrevious
  /** 本次时区的今年、今天是当年第几天（含今天）、当年总天数 */
  clock: ReportClock
  /** 所选年是否有任何未删除记账。为 false 时七条新规则整体不出现 */
  currentHasRecords: boolean
  /** 请求语言，缺省 zh-CN */
  locale?: Locale
}

/** 洞察证据字段的取值类型 */
type InsightEvidence = Record<string, number | string | AnnualInsightSample[]>

/** 金额文本，保留两位 */
const yuan = (value: number) => `${fixMoney(value).toFixed(2)} 元`

/** 百分比文本，ratio 是小数比率 */
const percentOfRatio = (ratio: number) => `${(Math.abs(ratio) * 100).toFixed(2)}%`

/** 比率类取四位小数后再比较，与年报里的同比比率一致 */
const roundRatio = (value: number) => Number(value.toFixed(4))

/** 百分点类取两位小数后再比较 */
const roundPoints = (value: number) => Number(value.toFixed(2))

/**
 * 判断金额是否达到基数的某个百分比。
 * 用以分为单位的整数比较，避免浮点除法在边界上漏报。
 * @param money 待判断的金额，单位元
 * @param base 基数金额，单位元
 * @param percent 百分比，例如 10 表示 10%
 * @returns 金额大于等于基数乘以百分比时为 true
 */
const centsAtLeastPercent = (money: number, base: number, percent: number) =>
  Math.round(money * 100) * 100 >= Math.round(base * 100) * percent

/**
 * 清理要写进洞察的名称：去掉换行和尖括号、反引号，截断到 30 个字，为空时用「未分类」。
 * 规则与年度文字服务对名称的清理一致，避免用户把指令塞进分类名。
 * @param name 分类或类型名称
 * @returns 清理后的名称
 */
const safeLabel = (name: unknown) =>
  String(name ?? '')
    .replace(/[\r\n<>`]/g, ' ')
    .trim()
    .slice(0, 30) || '未分类'

/** 类型编号为 1015 时需要写明投资，不计入日常消费 */
const INVEST_LABEL_SUFFIX = '（投资，不计入日常消费）'

/**
 * 写进洞察的分类名称，带书名号；投资分类后面写明不计入日常消费。
 * @param name 分类名称
 * @param costTypeId 类型编号
 * @returns 例如「餐饮」或「基金」（投资，不计入日常消费）
 */
const categoryLabel = (name: unknown, costTypeId: unknown) =>
  `「${safeLabel(name)}」${isInvestCost(costTypeId) ? INVEST_LABEL_SUFFIX : ''}`

/**
 * 判断一个变化片段是否朝有利方向。
 * 支出侧下降、收入与结余侧上升算改善，与页面上这两组的着色一致。
 * @param part 洞察片段
 * @returns 朝有利方向时为 true
 */
const isFavorableChange = (part: AnnualInsightSegment) =>
  (part.side === 'expense' && part.trend === 'down') || (part.side === 'income' && part.trend === 'up')

/**
 * 决定洞察标记。全部变化片段都朝有利方向时为改善，否则为警示。
 * 没有变化片段的洞察（预算、异常月、单笔过大）为警示。同一条里好坏并存时为警示。
 * @param parts 洞察片段
 * @returns good 表示改善，warn 表示警示
 */
const insightLevel = (parts: AnnualInsightSegment[]): AnnualInsight['level'] => {
  const changes = parts.filter((part) => part.trend && part.side)
  if (changes.length > 0 && changes.every(isFavorableChange)) return 'good'
  return 'warn'
}

/**
 * 组装一条洞察。text 由片段顺序拼接得到，保证文字和着色来自同一处。
 * 标记由变化方向决定：全部朝有利方向标改善，其余标警示。
 * @param code 洞察编码
 * @param parts 有序片段，至少一个
 * @param evidence 得出结论的原始数字
 * @returns 洞察
 */
const composeInsight = (
  code: AnnualInsightCode,
  parts: AnnualInsightSegment[],
  evidence: InsightEvidence,
  meta?: { name?: string; nameEn?: string | null }
): AnnualInsight => ({
  code,
  level: insightLevel(parts),
  ...(meta?.name !== undefined ? { name: meta.name } : {}),
  ...(meta?.nameEn !== undefined ? { nameEn: meta.nameEn } : {}),
  text: parts.map((part) => part.text).join(''),
  segments: parts,
  evidence
})

const moneyEn = (value: number) => `¥${fixMoney(value).toFixed(2)}`

const monthEn = (month: number) => {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return names[month - 1] || `Month ${month}`
}

const displayCategoryEn = (name: string | null | undefined, nameEn: string | null | undefined, costTypeId: string | null | undefined) => {
  const base = safeLabel(nameEn || name || 'Uncategorized')
  return isInvestCost(costTypeId) ? `"${base}" (investment, excluded from daily consumption)` : `"${base}"`
}

const changePart = (text: string, delta: number, side: 'expense' | 'income'): AnnualInsightSegment => ({
  text,
  trend: delta > 0 ? 'up' : 'down',
  side
})

const consumptionYoyInsight = (report: AnnualReportResult, locale: Locale): AnnualInsight[] => {
  const { delta, ratio } = report.yoy.totalConsumption
  if (ratio === null || delta === null || Math.abs(ratio) < YOY_RATIO_THRESHOLD) return []
  const up = delta > 0
  const parts: AnnualInsightSegment[] =
    locale === 'en-US'
      ? [
          { text: `Total consumption in ${report.year} was ${moneyEn(report.totalConsumption)}, ` },
          changePart(`${up ? 'up' : 'down'} ${moneyEn(Math.abs(delta))} (${percentOfRatio(ratio)})`, delta, 'expense'),
          { text: ' year-over-year.' }
        ]
      : [
          { text: `${report.year} 年总消费 ${yuan(report.totalConsumption)}，比上年` },
          changePart(`${up ? '增加' : '减少'} ${yuan(Math.abs(delta))}（${percentOfRatio(ratio)}）`, delta, 'expense'),
          { text: '。' }
        ]
  return [
    composeInsight('consumption_yoy', parts, {
      year: report.year,
      totalConsumption: report.totalConsumption,
      previousTotalConsumption: fixMoney(report.totalConsumption - delta),
      delta,
      ratio
    })
  ]
}

const shareShiftInsights = (report: AnnualReportResult, locale: Locale): AnnualInsight[] =>
  report.categories
    .filter((item) => item.shareDelta !== null && Math.abs(item.shareDelta) >= SHARE_SHIFT_THRESHOLD)
    .sort((a, b) => Math.abs(b.shareDelta as number) - Math.abs(a.shareDelta as number))
    .map((item) => {
      const delta = item.shareDelta as number
      const previousShare = fixMoney(item.share - delta)
      const parts: AnnualInsightSegment[] =
        locale === 'en-US'
          ? [
              {
                text: `${displayCategoryEn(item.name, item.nameEn, item.costTypeId)} share of total expenses ${delta > 0 ? 'rose' : 'fell'} from ${previousShare.toFixed(2)}% to ${item.share.toFixed(2)}% (`
              },
              changePart(`${delta > 0 ? '+' : '-'}${Math.abs(delta).toFixed(2)} pp`, delta, 'expense'),
              { text: ').' }
            ]
          : [
              {
                text: `${item.invest ? `「${item.name}」（投资，不计入日常消费）` : `「${item.name}」`}占总支出的比例由 ${previousShare.toFixed(2)}% ${delta > 0 ? '升至' : '降至'} ${item.share.toFixed(2)}%，`
              },
              changePart(`变化 ${Math.abs(delta).toFixed(2)} 个百分点`, delta, 'expense'),
              { text: '。' }
            ]
      return composeInsight(
        'share_shift',
        parts,
        {
          costTypeId: item.costTypeId,
          money: item.money,
          share: item.share,
          previousShare,
          shareDelta: delta
        },
        { name: item.name, nameEn: item.nameEn ?? null }
      )
    })

const budgetTightInsights = (details: BudgetDetailResult[], locale: Locale): AnnualInsight[] =>
  details
    .filter((item) => Number(item.budget) > 0 && Number(item.cost) / Number(item.budget) > BUDGET_TIGHT_THRESHOLD)
    .map((item) => {
      const budget = Number(item.budget)
      const cost = Number(item.cost)
      const ratio = Number((cost / budget).toFixed(4))
      const name = item.costTypeName || '未分类'
      const nameEn = item.costTypeNameEn ?? null
      const parts: AnnualInsightSegment[] =
        locale === 'en-US'
          ? [
              {
                text: `"${safeLabel(nameEn || name)}" spent ${moneyEn(cost)} of its ${moneyEn(budget)} budget (${(ratio * 100).toFixed(2)}%).`
              }
            ]
          : [{ text: `「${name}」预算 ${yuan(budget)}，已花费 ${yuan(cost)}，达到预算的 ${(ratio * 100).toFixed(2)}%。` }]
      return composeInsight(
        'budget_tight',
        parts,
        { costTypeId: String(item.costTypeId ?? ''), budget, cost, ratio },
        { name, nameEn }
      )
    })

const abnormalMonthInsights = (report: AnnualReportResult, expenseRows: ExpenseSample[], locale: Locale): AnnualInsight[] => {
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
        .map((row) => ({
          date: dayjs(row.date).format('YYYY-MM-DD'),
          typeName: locale === 'en-US' ? (row.typeNameEn || row.typeName) : row.typeName,
          money: fixMoney(row.money)
        }))
      const multiple = Number((item.totalConsumption / average).toFixed(2))
      const parts: AnnualInsightSegment[] =
        locale === 'en-US'
          ? [
              {
                text: `Consumption in ${monthEn(item.month)} reached ${moneyEn(item.totalConsumption)}, which is ${multiple.toFixed(2)}x the active-month average (${moneyEn(average)}).`
              }
            ]
          : [
              {
                text: `${item.month} 月总消费 ${yuan(item.totalConsumption)}，是有消费月份平均值（${yuan(average)}）的 ${multiple.toFixed(2)} 倍。`
              }
            ]
      return composeInsight('abnormal_month', parts, {
        month: item.month,
        totalConsumption: item.totalConsumption,
        average: fixMoney(average),
        multiple,
        samples
      })
    })
}

const scissorsGapInsights = (report: AnnualReportResult, locale: Locale): AnnualInsight[] => {
  const consumption = report.yoy.totalConsumption
  const income = report.yoy.totalIncome
  if (consumption.ratio === null || income.ratio === null) return []
  if (consumption.delta === null || income.delta === null) return []
  const gapPoints = roundPoints((consumption.ratio - income.ratio) * 100)
  if (gapPoints < SCISSORS_GAP_POINTS) return []

  const changePartsZh = (delta: number, ratio: number, side: 'expense' | 'income'): AnnualInsightSegment[] =>
    delta === 0
      ? [{ text: '与上年持平' }]
      : [{ text: '比上年' }, changePart(`${delta > 0 ? '增加' : '减少'} ${yuan(Math.abs(delta))}（${percentOfRatio(ratio)}）`, delta, side)]

  const changePartsEn = (delta: number, ratio: number, side: 'expense' | 'income'): AnnualInsightSegment[] =>
    delta === 0
      ? [{ text: 'was flat YoY' }]
      : [changePart(`${delta > 0 ? 'rose' : 'fell'} ${moneyEn(Math.abs(delta))} (${percentOfRatio(ratio)})`, delta, side)]

  const parts: AnnualInsightSegment[] =
    locale === 'en-US'
      ? [
          { text: `In ${report.year}, consumption ` },
          ...changePartsEn(consumption.delta, consumption.ratio, 'expense'),
          { text: ' while income ' },
          ...changePartsEn(income.delta, income.ratio, 'income'),
          { text: `, a ${gapPoints.toFixed(2)} pp gap.` }
        ]
      : [
          { text: `${report.year} 年总消费` },
          ...changePartsZh(consumption.delta, consumption.ratio, 'expense'),
          { text: '，总收入' },
          ...changePartsZh(income.delta, income.ratio, 'income'),
          { text: `，消费变化比收入变化高 ${gapPoints.toFixed(2)} 个百分点。` }
        ]

  return [
    composeInsight('scissors_gap', parts, {
      year: report.year,
      consumptionDelta: consumption.delta,
      consumptionRatio: consumption.ratio,
      incomeDelta: income.delta,
      incomeRatio: income.ratio,
      gapPoints
    })
  ]
}

const surplusRateDropInsights = (report: AnnualReportResult, previous: InsightPrevious, locale: Locale): AnnualInsight[] => {
  if (!previous.hasRecords) return []
  const previousSurplus = fixMoney(previous.totalIncome - previous.totalConsumption)
  const delta = fixMoney(report.surplus - previousSurplus)
  const noteZh = '粗算结余是总收入减总消费，不是家庭资产的变化。'
  const noteEn = 'Estimated surplus equals total income minus total consumption, not net asset change.'
  const base = {
    year: report.year,
    surplus: report.surplus,
    previousSurplus,
    delta,
    totalIncome: report.totalIncome,
    previousTotalIncome: previous.totalIncome
  }

  if (previousSurplus >= 0 && report.surplus < 0) {
    const parts: AnnualInsightSegment[] =
      locale === 'en-US'
        ? [
            { text: `Estimated surplus in ${report.year} was ${moneyEn(report.surplus)}, ` },
            changePart(`down ${moneyEn(Math.abs(delta))}`, -1, 'income'),
            { text: ` from ${moneyEn(previousSurplus)} last year, turning from surplus to deficit. ${noteEn}` }
          ]
        : [
            { text: `${report.year} 年粗算结余 ${yuan(report.surplus)}，比上年的 ${yuan(previousSurplus)}` },
            changePart(`减少 ${yuan(Math.abs(delta))}`, -1, 'income'),
            { text: `，由结余转为入不敷出。${noteZh}` }
          ]
    return [composeInsight('surplus_rate_drop', parts, base)]
  }

  if (report.totalIncome > 0 && previous.totalIncome > 0) {
    const rate = roundPoints((report.surplus / report.totalIncome) * 100)
    const previousRate = roundPoints((previousSurplus / previous.totalIncome) * 100)
    const dropPoints = roundPoints(previousRate - rate)
    if (dropPoints >= SURPLUS_RATE_DROP_POINTS) {
      const parts: AnnualInsightSegment[] =
        locale === 'en-US'
          ? [
              { text: `Estimated surplus rate in ${report.year} dropped from ${previousRate.toFixed(2)}% to ${rate.toFixed(2)}% (` },
              changePart(`-${dropPoints.toFixed(2)} pp`, -1, 'income'),
              { text: `). ${noteEn}` }
            ]
          : [
              { text: `${report.year} 年粗算结余率由上年的 ${previousRate.toFixed(2)}% 降到 ${rate.toFixed(2)}%，` },
              changePart(`下降 ${dropPoints.toFixed(2)} 个百分点`, -1, 'income'),
              { text: `。${noteZh}` }
            ]
      return [composeInsight('surplus_rate_drop', parts, { ...base, rate, previousRate, dropPoints })]
    }
  }
  return []
}

const categoryYoyInsights = (report: AnnualReportResult, locale: Locale): AnnualInsight[] =>
  report.categories
    .filter(
      (item) =>
        item.yoy.ratio !== null &&
        item.yoy.delta !== null &&
        item.previousMoney !== null &&
        roundRatio(Math.abs(item.yoy.ratio)) >= CATEGORY_YOY_RATIO_THRESHOLD &&
        (item.money >= CATEGORY_YOY_MIN_MONEY || item.previousMoney >= CATEGORY_YOY_MIN_MONEY)
    )
    .sort(
      (a, b) =>
        Math.abs(b.yoy.ratio as number) - Math.abs(a.yoy.ratio as number) ||
        b.money - a.money ||
        (Number(a.costTypeId) - Number(b.costTypeId) || (a.costTypeId < b.costTypeId ? -1 : 1))
    )
    .map((item) => {
      const delta = item.yoy.delta as number
      const ratio = item.yoy.ratio as number
      const previousMoney = item.previousMoney as number
      const parts: AnnualInsightSegment[] =
        locale === 'en-US'
          ? [
              {
                text: `${displayCategoryEn(item.name, item.nameEn, item.costTypeId)} totaled ${moneyEn(item.money)} in ${report.year}, `
              },
              changePart(`${delta > 0 ? 'up' : 'down'} ${moneyEn(Math.abs(delta))} (${percentOfRatio(ratio)})`, delta, 'expense'),
              { text: ` from ${moneyEn(previousMoney)} last year.` }
            ]
          : [
              { text: `${categoryLabel(item.name, item.costTypeId)}${report.year} 年金额 ${yuan(item.money)}，比上年的 ${yuan(previousMoney)}` },
              changePart(`${delta > 0 ? '增加' : '减少'} ${yuan(Math.abs(delta))}（${percentOfRatio(ratio)}）`, delta, 'expense'),
              { text: '。' }
            ]
      return composeInsight(
        'category_yoy',
        parts,
        { costTypeId: item.costTypeId, money: item.money, previousMoney, delta, ratio },
        { name: item.name, nameEn: item.nameEn ?? null }
      )
    })

const budgetFastInsights = (
  report: AnnualReportResult,
  details: BudgetDetailResult[],
  clock: ReportClock,
  locale: Locale
): AnnualInsight[] => {
  if (clock.year !== report.year || clock.dayOfYear < BUDGET_FAST_MIN_DAYS) return []
  const progress = clock.dayOfYear / clock.daysInYear
  const progressPercent = Number((progress * 100).toFixed(2))
  const insights: AnnualInsight[] = []
  details.forEach((item) => {
    const budget = Number(item.budget)
    const cost = Number(item.cost)
    if (!(budget > 0)) return
    if (cost / budget > BUDGET_TIGHT_THRESHOLD) return
    const expected = fixMoney(budget * progress)
    if (!(expected > 0)) return
    const multiple = roundRatio(cost / (budget * progress))
    if (!(multiple > BUDGET_FAST_MULTIPLE)) return
    const name = item.costTypeName || '未分类'
    const nameEn = item.costTypeNameEn ?? null
    const parts: AnnualInsightSegment[] =
      locale === 'en-US'
        ? [
            {
              text: `${displayCategoryEn(name, nameEn, item.costTypeId)} has spent ${moneyEn(cost)} of its ${moneyEn(budget)} budget; with ${progressPercent.toFixed(2)}% of the year elapsed, spending is ${multiple.toFixed(2)}x the expected pace (${moneyEn(expected)}).`
            }
          ]
        : [
            {
              text: `${categoryLabel(item.costTypeName, item.costTypeId)}预算 ${yuan(budget)}，已花费 ${yuan(cost)}；全年已过去 ${progressPercent.toFixed(2)}%，预期花费 ${yuan(expected)}，已花费是预期的 ${multiple.toFixed(2)} 倍。`
            }
          ]
    insights.push(
      composeInsight(
        'budget_fast',
        parts,
        {
          costTypeId: String(item.costTypeId ?? ''),
          budget,
          cost,
          expected,
          multiple,
          progress: progressPercent,
          elapsedDays: clock.dayOfYear,
          daysInYear: clock.daysInYear
        },
        { name, nameEn }
      )
    )
  })
  return insights
}

const budgetSlackInsights = (
  report: AnnualReportResult,
  details: BudgetDetailResult[],
  clock: ReportClock,
  locale: Locale
): AnnualInsight[] => {
  if (report.year >= clock.year) return []
  const insights: AnnualInsight[] = []
  details.forEach((item) => {
    const budget = Number(item.budget)
    const cost = Number(item.cost)
    if (!(budget > 0)) return
    const ratio = roundRatio(cost / budget)
    if (!(ratio < BUDGET_SLACK_RATIO)) return
    const name = item.costTypeName || '未分类'
    const nameEn = item.costTypeNameEn ?? null
    const parts: AnnualInsightSegment[] =
      locale === 'en-US'
        ? [
            {
              text: `${displayCategoryEn(name, nameEn, item.costTypeId)} used only ${moneyEn(cost)} of its ${report.year} budget of ${moneyEn(budget)} (${(ratio * 100).toFixed(2)}%).`
            }
          ]
        : [
            {
              text: `${categoryLabel(item.costTypeName, item.costTypeId)}${report.year} 年预算 ${yuan(budget)}，只花了 ${yuan(cost)}，是预算的 ${(ratio * 100).toFixed(2)}%。`
            }
          ]
    insights.push(
      composeInsight(
        'budget_slack',
        parts,
        { costTypeId: String(item.costTypeId ?? ''), budget, cost, ratio },
        { name, nameEn }
      )
    )
  })
  return insights
}

const largeExpenseInsights = (report: AnnualReportResult, expenseRows: ExpenseSample[], locale: Locale): AnnualInsight[] => {
  const consumptionRows = expenseRows.filter((row) => !isInvestCost(row.costTypeId))
  if (consumptionRows.length < LARGE_EXPENSE_MIN_COUNT || !(report.totalConsumption > 0)) return []
  return consumptionRows
    .filter((row) => centsAtLeastPercent(row.money, report.totalConsumption, LARGE_EXPENSE_SHARE_PERCENT))
    .sort((a, b) => b.money - a.money || b.date - a.date)
    .slice(0, LARGE_EXPENSE_LIMIT)
    .map((row) => {
      const date = dayjs(row.date).format('YYYY-MM-DD')
      const typeName = safeLabel(row.typeName)
      const typeNameEn = row.typeNameEn ?? null
      const money = fixMoney(row.money)
      const share = fixMoney((row.money / report.totalConsumption) * 100)
      const parts: AnnualInsightSegment[] =
        locale === 'en-US'
          ? [
              {
                text: `A single "${safeLabel(typeNameEn || typeName)}" expense of ${moneyEn(money)} on ${date} accounted for ${share.toFixed(2)}% of ${report.year} total consumption.`
              }
            ]
          : [{ text: `${date}「${typeName}」一笔 ${yuan(money)}，占 ${report.year} 年总消费的 ${share.toFixed(2)}%。` }]
      return composeInsight(
        'large_expense',
        parts,
        { date, typeName, money, share, totalConsumption: report.totalConsumption },
        { name: typeName, nameEn: typeNameEn }
      )
    })
}

const sameMonthYoyInsights = (report: AnnualReportResult, previous: InsightPrevious, locale: Locale): AnnualInsight[] => {
  if (!previous.hasRecords || !(report.totalConsumption > 0)) return []
  const insights: AnnualInsight[] = []
  report.months.forEach((item, index) => {
    const before = previous.months[index]?.totalConsumption ?? 0
    if (!(before > 0)) return
    const delta = fixMoney(item.totalConsumption - before)
    const ratio = roundRatio(delta / before)
    if (Math.abs(ratio) < SAME_MONTH_RATIO_THRESHOLD) return
    if (!centsAtLeastPercent(Math.abs(delta), report.totalConsumption, SAME_MONTH_MIN_GAP_PERCENT)) return
    const parts: AnnualInsightSegment[] =
      locale === 'en-US'
        ? [
            { text: `Consumption in ${monthEn(item.month)} was ${moneyEn(item.totalConsumption)}, ` },
            changePart(`${delta > 0 ? 'up' : 'down'} ${moneyEn(Math.abs(delta))} (${percentOfRatio(ratio)})`, delta, 'expense'),
            { text: ` vs ${moneyEn(before)} in the same month last year.` }
          ]
        : [
            { text: `${item.month} 月总消费 ${yuan(item.totalConsumption)}，比上年同月的 ${yuan(before)}` },
            changePart(`${delta > 0 ? '增加' : '减少'} ${yuan(Math.abs(delta))}（${percentOfRatio(ratio)}）`, delta, 'expense'),
            { text: '。' }
          ]
    insights.push(
      composeInsight('same_month_yoy', parts, {
        // 不能叫 month，年度文字的金额核对会跳过这个键
        monthNumber: item.month,
        totalConsumption: item.totalConsumption,
        previousTotalConsumption: before,
        delta,
        ratio
      })
    )
  })
  return insights
}

export const buildInsights = (input: InsightInput): AnnualInsight[] => {
  const { report, expenseRows, budgetDetails, previous, clock, currentHasRecords } = input
  const locale: Locale = input.locale === 'en-US' ? 'en-US' : 'zh-CN'
  const base = [
    ...consumptionYoyInsight(report, locale),
    ...shareShiftInsights(report, locale),
    ...budgetTightInsights(budgetDetails, locale),
    ...abnormalMonthInsights(report, expenseRows, locale)
  ]
  if (!currentHasRecords) return base
  return [
    ...base,
    ...scissorsGapInsights(report, locale),
    ...surplusRateDropInsights(report, previous, locale),
    ...categoryYoyInsights(report, locale),
    ...budgetFastInsights(report, budgetDetails, clock, locale),
    ...budgetSlackInsights(report, budgetDetails, clock, locale),
    ...largeExpenseInsights(report, expenseRows, locale),
    ...sameMonthYoyInsights(report, previous, locale)
  ]
}
