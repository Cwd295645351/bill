/**
 * 概览各查询的入参和结果。
 * 区间收支、分账、分类明细、移动端概览、近五年支出、年度回顾各用各的入参，只保留该路由从查询串或请求体读到的字段。
 * 结果只含现在就会返回的字段。
 * 金额是元。区间时间戳是毫秒；分类明细和移动端概览的日期是 YYYY-MM-DD 文本。
 */

/** 区间收支。查询串里的日期在路由里转成毫秒时间戳后传入 */
export interface BalanceRangeInput {
  /** 账本编号 */
  billId: string
  /** 开始时间，毫秒时间戳 */
  beginDate: number
  /** 结束时间，毫秒时间戳 */
  endDate: number
}

/** 区间收支里，某个归属人的收支。原 belongUserId 已换成 belongUserIds */
export interface BalanceBelongCost {
  /** 收支类型。1 支出，2 收入 */
  type?: string | number | null
  /** 归属人名称 */
  belongUserName?: string | null
  /** 对应的账本账号 */
  userId?: string | null
  /** 金额，单位元 */
  money: number
  /** 归属人编号 */
  belongUserIds: string[]
}

/** 某一归属人名下的支出分类 */
export interface BalanceCostTypeRank {
  /** 分类编号 */
  type?: string | number | null
  /** 分类名称 */
  name?: string | null
  /** 分类英文默认名 */
  nameEn?: string | null
  /** 金额，单位元 */
  money: number
}

/** 某一记账归属组合下的一个支出类型 */
export interface BalanceCostTypeByBelongSlice {
  /** 支出类型编号 */
  costTypeId: string
  /** 支出类型名称 */
  name: string
  /** 支出类型英文默认名 */
  nameEn?: string | null
  /** 金额，单位元 */
  money: number
}

/** 按存储的归属人 id 拆开的支出分类。公共归属的 belongUserIds 为空 */
export interface BalanceCostTypeByBelong {
  /** 归属人编号。公共「全部」为空数组 */
  belongUserIds: string[]
  /** 归属人显示名 */
  belongUserName: string
  /** 该组合下有发生额的支出类型 */
  slices: BalanceCostTypeByBelongSlice[]
}

/** 区间收支放进响应 data 的内容 */
export interface BalanceRangeResult {
  /** 支出合计，单位元 */
  totalCost: number
  /** 收入合计，单位元 */
  totalIncomes: number
  /** 投资类支出，单位元 */
  investCost: number
  /** 消费类支出，总支出减投资，单位元 */
  consumptionCost: number
  /** 按归属人拆开的收支 */
  belongUserCosts: BalanceBelongCost[]
  /** 按归属人拆开的支出分类。键是归属人 */
  costTypeRank: Record<string, BalanceCostTypeRank[]>
  /** 按归属人 id 拆开的支出分类，供电脑端堆叠柱使用 */
  costTypeByBelong: BalanceCostTypeByBelong[]
}

/**
 * 分账请求体。
 * 校验前字段可以缺失。日期是毫秒时间戳，按累计收入分只接受布尔值。
 */
export interface SettlementBody {
  /** 账本编号 */
  billId?: string
  /** 支出区间开始，毫秒时间戳 */
  beginDate?: number | null
  /** 支出区间结束，毫秒时间戳 */
  endDate?: number | null
  /** 是否按当年累计收入分摊 */
  cumulativeIncome?: boolean
}

/** 分账查询。日期已转成毫秒时间戳，按累计收入分已收成布尔值 */
export interface SettlementInput {
  /** 账本编号 */
  billId: string
  /** 支出区间开始，毫秒时间戳 */
  beginDate: number
  /** 支出区间结束，毫秒时间戳 */
  endDate: number
  /** 是否按当年累计收入分摊 */
  cumulativeIncome: boolean
}

/** 分账结果里的一名成员 */
export interface SettlementMemberResult {
  /** 用户编号 */
  userId: string
  /** 显示名 */
  name: string
  /** 区间收入，单位元 */
  income: number
  /** 参与分摊的有效收入，单位元 */
  effectiveIncome: number
  /** 分摊权重 */
  weight: number
  /** 实付，单位元 */
  paid: number
  /** 应承担，单位元 */
  borne: number
  /** 只归自己的支出，单位元 */
  exclusive: number
  /** 多人共同支出里分到的一份，单位元 */
  sharedShare: number
  /** 公共支出里分到的一份，单位元 */
  publicShare: number
  /** 应收应付净额，单位元。正数表示应收 */
  net: number
}

/** 分账转账。计算总会带上双方，类型与现有结算结果对齐，字段可以缺 */
export interface SettlementTransferResult {
  /** 付款人用户编号 */
  fromUserId?: string
  /** 付款人名称 */
  fromName?: string
  /** 收款人用户编号 */
  toUserId?: string
  /** 收款人名称 */
  toName?: string
  /** 转账金额，单位元 */
  amount: number
}

/** 分账支出结构里的一个分类 */
export interface SettlementSliceResult {
  /** 支出类型编号 */
  costTypeId: string
  /** 支出类型名称 */
  name: string
  /** 支出类型英文默认名 */
  nameEn?: string | null
  /** 金额，单位元 */
  money: number
}

/** 一名成员的支出结构 */
export interface SettlementPieMemberResult {
  /** 用户编号 */
  userId: string
  /** 显示名 */
  name: string
  /** 分类扇区 */
  slices: SettlementSliceResult[]
}

/** 分账放进响应 data 的内容。不含内部净额 parties */
export interface SettlementResult {
  /** 成员结算 */
  members: SettlementMemberResult[]
  /** 结论文本 */
  lines: string[]
  /** 建议转账 */
  transfers: SettlementTransferResult[]
  /** 支出结构 */
  pies: {
    /** 全体合计 */
    all: SettlementSliceResult[]
    /** 按成员拆开 */
    members: SettlementPieMemberResult[]
  }
  /** 支出区间开始，毫秒时间戳 */
  expenseBeginDate: number
  /** 支出区间结束，毫秒时间戳 */
  expenseEndDate: number
  /** 收入区间开始，毫秒时间戳。按累计收入分时从当年年初起 */
  incomeBeginDate: number
  /** 收入区间结束，毫秒时间戳 */
  incomeEndDate: number
}

/** 分类明细。memberId 为空表示全部分类，不限成员 */
export interface CategoryRecordsInput {
  /** 账本编号 */
  billId: string
  /** 开始日期，YYYY-MM-DD */
  beginDate: string
  /** 结束日期，YYYY-MM-DD */
  endDate: string
  /** 支出类型编号 */
  costTypeId: string
  /** 成员编号。不传表示不限。belongExact 为真时忽略 */
  memberId?: string
  /** 为真时按精确归属组合筛选，忽略 memberId */
  belongExact?: boolean
  /** 精确归属的成员编号。空数组表示公共「全部」。仅 belongExact 为真时生效 */
  belongUserIds?: string[]
}

/** 分类明细里的一条原始支出 */
export interface CategoryRecordItem {
  /** 流水编号 */
  id: string
  /** 记账日，YYYY-MM-DD */
  date: string
  /** 记账人名称 */
  payerName: string
  /** 归属人名称 */
  belongName: string
  /** 金额，单位元 */
  money: number
  /** 备注 */
  remark: string
}

/** 分类明细放进响应 data 的内容 */
export interface CategoryRecordsResult {
  /** 条数 */
  total: number
  /** 明细 */
  records: CategoryRecordItem[]
}

/** 移动端概览。日期仍是查询串里的日期文本，按累计收入分已收成布尔值 */
export interface MobileOverviewInput {
  /** 账本编号 */
  billId: string
  /** 开始日期，YYYY-MM-DD */
  beginDate: string
  /** 结束日期，YYYY-MM-DD */
  endDate: string
  /** 是否按当年累计收入分摊 */
  cumulativeIncome: boolean
}

/** 移动端概览里的一笔成员收入 */
export interface MobileIncomeItem {
  /** 用户编号 */
  userId: string
  /** 显示名 */
  name: string
  /** 金额，单位元 */
  money: number
}

/** 移动端概览的分类扇区。percent 是补齐到 100.00 的百分比文本 */
export interface MobileCategorySlice {
  /** 支出类型编号 */
  costTypeId: string
  /** 支出类型名称 */
  name: string
  /** 支出类型英文默认名 */
  nameEn?: string | null
  /** 金额，单位元 */
  money: number
  /** 笔数 */
  count: number
  /** 百分比文本，合计补齐到 100.00 */
  percent: string
}

/** 移动端概览里，一名成员的分类扇区 */
export interface MobileCategoryMember {
  /** 用户编号 */
  userId: string
  /** 显示名 */
  name: string
  /** 分类扇区 */
  slices: MobileCategorySlice[]
}

/** 移动端概览放进响应 data 的内容 */
export interface MobileOverviewResult {
  /** 支出合计，单位元 */
  totalCost: number
  /** 投资类支出，单位元 */
  investCost: number
  /** 消费类支出，单位元 */
  consumptionCost: number
  /** 收入合计，单位元 */
  totalIncome: number
  /** 成员收入 */
  incomes: MobileIncomeItem[]
  /** 参与分摊的有效收入 */
  effectiveIncomes: MobileIncomeItem[]
  /** 结论文本 */
  lines: string[]
  /** 成员名单 */
  members: { userId: string; name: string }[]
  /** 支出结构 */
  categories: {
    /** 全体合计 */
    all: MobileCategorySlice[]
    /** 按成员拆开 */
    members: MobileCategoryMember[]
  }
  /** 账本最早有数据的年份 */
  minYear: number
  /** 账本最晚有数据的年份 */
  maxYear: number
  /** 支出区间开始，毫秒时间戳 */
  expenseBeginDate: number
  /** 支出区间结束，毫秒时间戳 */
  expenseEndDate: number
  /** 收入区间开始，毫秒时间戳 */
  incomeBeginDate: number
  /** 收入区间结束，毫秒时间戳 */
  incomeEndDate: number
}

/** 近五年支出。只读账本编号 */
export interface FiveYearCostInput {
  /** 账本编号 */
  billId: string
}

/** 近五年支出里的一名成员 */
export interface FiveYearCostMember {
  /** 用户编号 */
  userId: string
  /** 显示名 */
  name: string
}

/** 近五年支出里的一年 */
export interface FiveYearCostPoint {
  /** 年份文本 */
  name: string
  /** 与 type 一一对应的分类金额，单位元 */
  datas: number[]
  /** 支出合计，单位元 */
  total: number
  /** 投资类支出，单位元 */
  investCost: number
  /** 消费类支出，单位元 */
  consumption: number
  /** 收入合计，单位元 */
  totalIncome: number
  /** 成员收入。键是用户编号 */
  memberIncomes: Record<string, number>
  /** 成员支出。键是用户编号 */
  memberExpenses: Record<string, number>
}

/** 近五年支出放进响应 data 的内容 */
export interface FiveYearCostResult {
  /** 支出类型名称，与每年的 datas 对齐 */
  type: string[]
  typeEn?: (string | null)[]
  /** 成员 */
  members: FiveYearCostMember[]
  /** 按年的数据 */
  datas: FiveYearCostPoint[]
}

/** 年度回顾入参。年份和时区校验前可能缺失 */
export interface AnnualReportInput {
  /** 账本编号 */
  billId: string
  /** 所选公历年，1900 至 2100。缺省时按时区取今年 */
  year?: number
  /** IANA 时区，只用于判断今年。缺省按 Asia/Shanghai */
  timezone?: string
}

/** 年度回顾里一个总量的同比。上一年没有记账或该项为 0 时对应字段为空 */
export interface AnnualYoyItem {
  /** 今年减去年，单位元。上一年没有任何未删除记账时为空 */
  delta: number | null
  /** 差额除以去年，保留四位小数。去年该项为 0 或上一年没有记账时为空 */
  ratio: number | null
}

/** 年度回顾的四个总量同比 */
export interface AnnualYoy {
  /** 总支出同比 */
  totalExpense: AnnualYoyItem
  /** 总投资同比 */
  investCost: AnnualYoyItem
  /** 总消费同比 */
  totalConsumption: AnnualYoyItem
  /** 总收入同比 */
  totalIncome: AnnualYoyItem
}

/** 年度回顾里的一个支出分类 */
export interface AnnualCategory {
  /** 支出类型编号 */
  costTypeId: string
  /** 当前使用的类型名称 */
  name: string
  /** 英文默认名称 */
  nameEn?: string | null
  /** 该年计入总支出的金额，单位元 */
  money: number
  /** 占当年总支出的百分数，保留两位 */
  share: number
  /** 与上一年占比的百分点差。上一年整体不可比，或当年总支出为 0 时为空 */
  shareDelta: number | null
  /** 仅当编号为 1015 时为真 */
  invest: boolean
  /** 该分类金额相对上一年的同比。上一年没有任何记账时都为空；上年该分类为 0 时只有差额 */
  yoy: AnnualYoyItem
  /** 上一年该分类金额。上一年没有任何未删除记账时为空，上一年没有该分类时为 0 */
  previousMoney: number | null
}

/** 年度回顾里的一名成员负担 */
export interface AnnualMember {
  /** 账本成员用户编号 */
  userId: string
  /** 显示名 */
  name: string
  /** 该年收入，单位元 */
  income: number
  /** 实付，单位元 */
  paid: number
  /** 应承担，单位元 */
  borne: number
  /** 净额，正数表示应收，单位元 */
  net: number
}

/** 年度回顾里的一个月 */
export interface AnnualMonth {
  /** 月份，1 到 12 */
  month: number
  /** 该月总支出，单位元 */
  totalExpense: number
  /** 该月总投资，单位元 */
  investCost: number
  /** 该月总消费，单位元 */
  totalConsumption: number
  /** 该月总收入，单位元 */
  totalIncome: number
}

/** 洞察编码 */
export type AnnualInsightCode =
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

/**
 * 洞察文字里的一个片段。
 * 变化数字的片段带 trend 与 side，页面据此着色；其余片段只有 text。
 */
export interface AnnualInsightSegment {
  /** 这一段文字 */
  text: string
  /** 上升或下降，仅表示变化数字的片段才有，与 side 同时出现 */
  trend?: 'up' | 'down'
  /** 指标所属的侧：expense 支出侧，income 收入与结余侧，与 trend 同时出现 */
  side?: 'expense' | 'income'
}

/** 异常月洞察附带的一笔大额支出 */
export interface AnnualInsightSample {
  /** 记账日，YYYY-MM-DD */
  date: string
  /** 支出类型名称 */
  typeName: string
  /** 金额，单位元 */
  money: number
}

/** 年度回顾里的一条规则洞察 */
export interface AnnualInsight {
  /** 洞察编码 */
  code: AnnualInsightCode
  /** warn 页面标「警示」，good 页面标「改善」。全部变化都朝有利方向时为 good */
  level: 'warn' | 'good'
  /** 关联分类名称（结构化字段，避免前端仅解析中文引号） */
  name?: string
  /** 关联分类英文默认名 */
  nameEn?: string | null
  /** 一句结论 */
  text: string
  /** 有序片段。所有片段 text 顺序拼接后恒等于 text，至少一个片段 */
  segments: AnnualInsightSegment[]
  /** 得出结论的原始数字。异常月另含 samples */
  evidence: Record<string, number | string | AnnualInsightSample[]>
}

/** 年度回顾放进响应 data 的内容。只含所选自然年，不含近五年序列 */
export interface AnnualReportResult {
  /** 所选公历年 */
  year: number
  /** 本次用来判断今年的 IANA 时区 */
  timezone: string
  /** 固定说明：该时区不改变已记账的归属年 */
  timezoneNote: string
  /** 总支出，单位元 */
  totalExpense: number
  /** 总投资，只含类型编号 1015，单位元 */
  investCost: number
  /** 总消费，总支出减总投资，单位元 */
  totalConsumption: number
  /** 总收入，单位元 */
  totalIncome: number
  /** 粗算结余，总收入减总消费，单位元 */
  surplus: number
  /** 四个总量的同比 */
  yoy: AnnualYoy
  /** 分类结构，按金额从高到低 */
  categories: AnnualCategory[]
  /** 成员负担 */
  members: AnnualMember[]
  /** 1 月至 12 月，长度固定为 12 */
  months: AnnualMonth[]
  /** 达到阈值的洞察，可以为空 */
  insights: AnnualInsight[]
}

