/** 归属人配置项 */
export interface BelongUser {
  /** 总支出 */
  totalCost: number
  /** 总收入 */
  totalIncomes: number
  /** 总投资支出 */
  investCost: number
  /** 总消费支出 */
  consumptionCost: number
  details: any[]
}

/** 数量型规则在概览查询中的输入 */
export interface QuantityRuleInput {
  /** 数量 */
  quantity: number | string
  /** 归属用户 id */
  belongUserId: string
}

/** 结算结果中的一名当前成员 */
export interface SettlementMember {
  userId: string
  name: string
  /** 归属到该成员的毛收入 */
  income: number
  /** 扣规则之后的有效收入，可以为负 */
  effectiveIncome: number
  /** 本次分摊权重。全体为 0 时为 1 */
  weight: number
  /** 作为记账人垫付的支出 */
  paid: number
  /** 应承担的支出 */
  borne: number
  /** 垫付减承担。正数表示应收 */
  net: number
}

/** 一笔建议转账 */
export interface SettlementTransfer {
  fromUserId: string
  fromName: string
  toUserId: string
  toName: string
  amount: number
}

/** 支出结构中的一类 */
export interface SettlementSlice {
  costTypeId: string
  name: string
  money: number
}

/** 点开分类后的一条原始记账 */
export interface CategoryRecord {
  id: string
  date: string
  payerName: string
  belongName: string
  money: number
  remark: string
}

/** 一名成员的支出结构。一名成员的账本不返回个人结构 */
export interface SettlementMemberPie {
  userId: string
  name: string
  slices: SettlementSlice[]
}

/** 结算接口 data */
export interface SettlementResult {
  /** 仅当前成员，按账本成员 id 升序 */
  members: SettlementMember[]
  /** 直接显示的文案 */
  lines: string[]
  transfers: SettlementTransfer[]
  pies: {
    all: SettlementSlice[]
    members: SettlementMemberPie[]
  }
  /** 支出区间开始，毫秒时间戳 */
  expenseBeginDate: number
  /** 支出区间结束，毫秒时间戳 */
  expenseEndDate: number
  /** 收入区间开始，毫秒时间戳 */
  incomeBeginDate: number
  /** 收入区间结束，毫秒时间戳 */
  incomeEndDate: number
}

/** 概览上的一行金额：名称和金额分开 */
export interface MoneyRow {
  userId: string
  name: string
  money: number
}

/** 某一记账归属组合下的一个支出类型 */
export interface CostTypeByBelongSlice {
  /** 支出类型编号 */
  costTypeId: string
  /** 支出类型名称 */
  name: string
  /** 金额，单位元 */
  money: number
}

/** 按归属人 id 拆开的支出分类，供堆叠柱使用 */
export interface CostTypeByBelong {
  /** 归属人编号。公共「全部」为空数组 */
  belongUserIds: string[]
  /** 归属人显示名 */
  belongUserName: string
  /** 该组合下有发生额的支出类型 */
  slices: CostTypeByBelongSlice[]
}

/** 打开分类明细弹窗的参数 */
export interface OpenCategoryRecordsOptions {
  /** 支出类型编号 */
  costTypeId: string
  /** 支出类型名称，用于标题 */
  categoryName: string
  /** 标题上的合计金额 */
  money: number | string
  /** 区间开始 */
  beginDate: number | ''
  /** 区间结束 */
  endDate: number | ''
  /** 饼图点击：触及该成员。与 belongExact 互斥 */
  memberId?: string
  /** 堆叠柱点击：按精确归属筛选 */
  belongExact?: boolean
  /** 精确归属名单。空数组表示公共「全部」 */
  belongUserIds?: string[]
  /** 标题里的归属人名。饼图点击不传 */
  belongName?: string
}

/** 比例 */
export interface BelongCondition {
  /** 开始时间（时间戳） */
  startDate: number | ''
  /** 结束时间（时间戳） */
  endDate: number | ''
  /** 数量型规则查询值，按规则 ID 索引 */
  quantityInputs: Record<string, QuantityRuleInput>
  /** 退款金额 */
  refundMoney: number
}
