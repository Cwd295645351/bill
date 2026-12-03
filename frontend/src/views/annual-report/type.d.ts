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

export interface AnnualInsight {
  code: 'consumption_yoy' | 'share_shift' | 'budget_tight' | 'abnormal_month'
  level: 'warn'
  text: string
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

/** 年度文字接口成功后的数据 */
export interface AnnualNarrativeResult {
  year: number
  narrative: string
  report: AnnualReport
}
