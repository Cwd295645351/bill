/** 年度回顾页用到的接口结构，金额单位元 */

/** 一个总量的同比。差额和比率都为空表示上年不可比 */
export interface YoyItem {
  delta: number | null
  ratio: number | null
}

export interface AnnualYoy {
  totalExpense: YoyItem
  investCost: YoyItem
  totalConsumption: YoyItem
  totalIncome: YoyItem
}

export interface AnnualCategory {
  costTypeId: string
  name: string
  money: number
  share: number
  shareDelta: number | null
  invest: boolean
  /** 分类金额同比 */
  yoy: YoyItem
  /** 上一年该分类金额，上一年没有记账时为空 */
  previousMoney: number | null
}

export interface AnnualMember {
  userId: string
  name: string
  income: number
  paid: number
  borne: number
  net: number
}

export interface AnnualMonth {
  month: number
  totalExpense: number
  investCost: number
  totalConsumption: number
  totalIncome: number
}

/** 异常月附带的一笔大额支出 */
export interface InsightSample {
  date: string
  typeName: string
  money: number
}

/** 洞察文字片段，变化数字的片段带 trend 与 side */
export interface InsightSegment {
  text: string
  trend?: 'up' | 'down'
  side?: 'expense' | 'income'
}

export interface AnnualInsight {
  code:
    | 'consumption_yoy'
    | 'share_shift'
    | 'budget_tight'
    | 'abnormal_month'
    | 'scissors_gap'
    | 'surplus_rate_drop'
    | 'category_yoy'
    | 'budget_fast'
    | 'budget_slack'
    | 'large_expense'
    | 'same_month_yoy'
  /** warn 为警示，good 为改善。缺省时按警示展示 */
  level?: 'warn' | 'good'
  text: string
  /** 旧响应没有该字段，缺省时回退到 text */
  segments?: InsightSegment[]
  evidence: Record<string, number | string | InsightSample[]>
}

export interface AnnualReport {
  year: number
  timezone: string
  timezoneNote: string
  totalExpense: number
  investCost: number
  totalConsumption: number
  totalIncome: number
  surplus: number
  yoy: AnnualYoy
  categories: AnnualCategory[]
  members: AnnualMember[]
  months: AnnualMonth[]
  insights: AnnualInsight[]
}

/** 年度文字接口成功后的数据。report 只含页面对照用的三项总额 */
export interface AnnualNarrativeResult {
  year: number
  narrative: string
  report: Pick<AnnualReport, 'totalExpense' | 'totalConsumption' | 'totalIncome'>
}
