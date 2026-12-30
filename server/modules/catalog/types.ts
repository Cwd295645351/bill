/**
 * 分类与概览规则的入参、结果。
 * 一项路由一份入参，只保留该路由会交给服务的字段。
 * 支出类型与收入类型分开声明，不能互相代替。
 */

/** 新增支出类型。名称由路由去掉首尾空白后传入。 */
export interface CreateCostTypeInput {
  /** 账本编号 */
  billId: string
  /** 类型名称 */
  name: string
  /** 当前登录用户 */
  userId: string
}

/** 新增支出类型后放进响应 data 的内容。 */
export interface CreatedCostType {
  /** 类型编号 */
  id: string
  /** 类型名称 */
  name: string
  /** 英文默认名称 */
  nameEn: string | null
}

/** 编辑支出类型，并同步流水上的类型名称。 */
export interface EditCostTypeInput {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 新名称 */
  name: string
  /** 当前登录用户 */
  userId: string
}

/** 删除支出类型。 */
export interface DeleteCostTypeInput {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 切换支出类型显隐。 */
export interface ToggleCostTypeInput {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 支出类型显隐切换后放进响应 data 的内容。 */
export interface CostTypeVisibilityResult {
  /** 切换后是否隐藏 */
  hidden: boolean
}

/** 新增收入类型。不与支出类型共用。 */
export interface CreateIncomeTypeInput {
  /** 账本编号 */
  billId: string
  /** 类型名称 */
  name: string
  /** 当前登录用户 */
  userId: string
}

/** 新增收入类型后放进响应 data 的内容。 */
export interface CreatedIncomeType {
  /** 类型编号 */
  id: string
  /** 类型名称 */
  name: string
  /** 英文默认名称 */
  nameEn: string | null
}

/** 编辑收入类型，并同步流水上的类型名称。 */
export interface EditIncomeTypeInput {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 新名称 */
  name: string
  /** 当前登录用户 */
  userId: string
}

/** 删除收入类型。 */
export interface DeleteIncomeTypeInput {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 切换收入类型显隐。 */
export interface ToggleIncomeTypeInput {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 收入类型显隐切换后放进响应 data 的内容。 */
export interface IncomeTypeVisibilityResult {
  /** 切换后是否隐藏 */
  hidden: boolean
}

/** 新增概览规则。路由只保证账本编号，其余字段由服务校验。 */
export interface CreateOverviewRuleInput {
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 规则名称 */
  name?: string
  /** 规则类型，例如固定金额或按数量 */
  ruleType?: string
  /** 数量单位。非数量型规则为空 */
  unitName?: string | null
  /** 单价，单位元。服务会收成数字 */
  unitPrice?: number | string | null
  /** 计入的支出类型编号 */
  costTypeId?: string | null
}

/** 概览规则放进响应 data 的内容。新增、编辑和账本详情列表共用这一形状。 */
export interface OverviewRuleResult {
  /** 规则编号 */
  id: string | undefined
  /** 规则名称 */
  name: string | undefined
  /** 规则类型 */
  ruleType: string | undefined
  /** 是否启用 */
  enabled: boolean
  /** 数量单位。非数量型规则为空字符串 */
  unitName: string
  /** 单价，单位元 */
  unitPrice: number
  /** 计入的支出类型编号 */
  costTypeId: string
  /** 显示顺序 */
  sort: number
}

/** 编辑概览规则。 */
export interface EditOverviewRuleInput {
  /** 规则编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 规则名称 */
  name?: string
  /** 规则类型 */
  ruleType?: string
  /** 数量单位 */
  unitName?: string | null
  /** 单价，单位元。服务会收成数字 */
  unitPrice?: number | string | null
  /** 计入的支出类型编号 */
  costTypeId?: string | null
}

/** 切换概览规则启停。 */
export interface ToggleOverviewRuleInput {
  /** 规则编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 概览规则启停后放进响应 data 的内容。 */
export interface OverviewRuleEnabledResult {
  /** 切换后是否启用 */
  enabled: boolean
}

/** 删除概览规则。 */
export interface DeleteOverviewRuleInput {
  /** 规则编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 查询数量型规则的年度配置。年份来自查询串。 */
export interface ListOverviewRuleYearInput {
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 规则编号。不传则返回该账本下的配置 */
  ruleId?: string
  /** 年份，查询串里的四位文本 */
  year?: string
}

/** 年度数量配置放进响应 data 的内容。 */
export interface OverviewRuleYearResult {
  /** 配置编号 */
  id?: string
  /** 账本编号 */
  billId?: string
  /** 所属规则 */
  ruleId?: string
  /** 年份 */
  year?: number | string | null
  /** 当年数量 */
  quantity: number
  /** 数量归属的成员。未指定时为空字符串 */
  belongUserId: string
  /** 归属成员名称 */
  belongUserName: string
}

/** 保存某一年的数量。年份和数量仍接受数字或文本。 */
export interface SaveOverviewRuleYearInput {
  /** 账本编号 */
  billId: string
  /** 规则编号 */
  ruleId: string
  /** 年份 */
  year: number | string
  /** 当前登录用户 */
  userId: string
  /** 当年数量 */
  quantity?: number | string | null
  /** 数量归属的成员 */
  belongUserId?: string | null
}

/** 删除某一年的数量配置。 */
export interface DeleteOverviewRuleYearInput {
  /** 配置编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 账本详情中的支出类型。字段都会返回，值可能为空。类型别名让现有按行查找名称的代码仍能接住。 */
export type CostTypeListItem = {
  /** 类型编号 */
  id: string | undefined
  /** 类型名称 */
  name: string | undefined
  /** 英文默认名称 */
  nameEn: string | null
  /** 是否已删除留档 */
  isDel: boolean | undefined
  /** 是否对记账隐藏 */
  hidden: boolean | undefined
}

/** 账本详情中的收入类型。不与支出类型共用。 */
export type IncomeTypeListItem = {
  /** 类型编号 */
  id: string | undefined
  /** 类型名称 */
  name: string | undefined
  /** 英文默认名称 */
  nameEn: string | null
  /** 是否已删除留档 */
  isDel: boolean | undefined
  /** 是否对记账隐藏 */
  hidden: boolean | undefined
}

/** 账本详情中的支付方式。 */
export type PayMethodListItem = {
  /** 支付方式编号 */
  id: string | undefined
  /** 支付方式名称 */
  name: string | undefined
  /** 英文默认名称 */
  nameEn: string | null
  /** 是否已删除留档 */
  isDel: boolean | undefined
}

/** 支出类型、收入类型、支付方式列表。 */
export interface TypeListsResult {
  /** 支出类型 */
  costTypes: CostTypeListItem[]
  /** 收入类型 */
  incomesTypes: IncomeTypeListItem[]
  /** 支付方式 */
  payMethods: PayMethodListItem[]
}

