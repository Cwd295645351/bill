/**
 * 账本各路由的入参和结果。
 * 请求体在必填判断前可以缺字段；判断通过后交给服务的已检查字段是必填字符串。
 */

/** 账本列表。只按当前登录用户查询 */
export interface BillListInput {
  /** 当前登录用户 */
  userId: string
}

/** 新建账本。校验后名称和操作者都是必填字符串 */
export interface CreateBillInput {
  /** 账本名称 */
  name: string
  /** 创建者 */
  userId: string
}

/** 新建请求体。校验前名称可以缺失 */
export type CreateBillBody = Partial<Pick<CreateBillInput, 'name'>>

/**
 * 修改账本名称。
 * 只含账本编号、名称和操作者，不含口令、验证码、汇率或资产金额。
 */
export interface RenameBillInput {
  /** 账本编号 */
  id: string
  /** 新名称 */
  name: string
  /** 当前登录用户 */
  userId: string
}

/** 改名请求体。校验前编号和名称可以缺失 */
export type RenameBillBody = Partial<Pick<RenameBillInput, 'id' | 'name'>>

/** 删除账本。校验后编号和操作者都是必填字符串 */
export interface DeleteBillInput {
  /** 账本编号 */
  id: string
  /** 当前登录用户 */
  userId: string
}

/** 账本详情。校验后编号和操作者都是必填字符串 */
export interface BillDetailInput {
  /** 账本编号 */
  id: string
  /** 当前登录用户 */
  userId: string
}

/** 生成邀请码。校验后编号和操作者都是必填字符串 */
export interface InviteBillInput {
  /** 账本编号 */
  id: string
  /** 当前登录用户 */
  userId: string
}

/** 邀请请求体。校验前账本编号可以缺失 */
export type InviteBillBody = Partial<Pick<InviteBillInput, 'id'>>

/** 加入账本。校验后操作者和邀请码都是必填字符串 */
export interface JoinBillInput {
  /** 当前登录用户 */
  userId: string
  /** 邀请码 */
  code: string
}

/** 加入请求体。校验前邀请码可以缺失 */
export type JoinBillBody = Partial<Pick<JoinBillInput, 'code'>>

/**
 * 退出或移出的请求体。
 * 两条分支都要读账本编号和用户编号，校验前可以缺失。
 */
export interface QuitBillBody {
  /** 账本编号 */
  id?: string
  /** 被移出的用户。退出自己时由路由改成当前用户 */
  userId?: string
}

/** 退出账本。校验后只含操作者和账本编号 */
export interface QuitBillInput {
  /** 当前操作者 */
  operatorId: string
  /** 账本编号 */
  id: string
}

/** 移出成员。校验后只含操作者、被移出的人和账本编号 */
export interface RemoveMemberInput {
  /** 当前操作者 */
  operatorId: string
  /** 被移出的用户 */
  userId: string
  /** 账本编号 */
  id: string
}

/** 账本列表的一项。只含编号、创建者和名称 */
export interface BillListItem {
  /** 账本编号 */
  id: string | undefined
  /** 创建者用户编号 */
  creator: string | undefined
  /** 账本名称 */
  name: string | undefined
}

/** 账本列表结果 */
export type BillListResult = BillListItem[]

/** 详情里的成员。只含编号和名称 */
export interface BillDetailMember {
  /** 用户编号 */
  id: string | undefined
  /** 显示名 */
  name: string | undefined
}

/** 详情里的支出类型。不与收入类型混用 */
export interface BillDetailCostType {
  /** 类型编号 */
  id?: string
  /** 类型名称 */
  name?: string
  /** 是否已删除留档 */
  isDel?: boolean
  /** 是否对记账隐藏 */
  hidden?: boolean
}

/** 详情里的收入类型。不与支出类型混用 */
export interface BillDetailIncomeType {
  /** 类型编号 */
  id?: string
  /** 类型名称 */
  name?: string
  /** 是否已删除留档 */
  isDel?: boolean
  /** 是否对记账隐藏 */
  hidden?: boolean
}

/** 详情里的支付方式。没有显隐字段 */
export interface BillDetailPayMethod {
  /** 支付方式编号 */
  id?: string
  /** 支付方式名称 */
  name?: string
  /** 是否已删除留档 */
  isDel?: boolean
}

/** 详情里的概览规则 */
export interface BillDetailOverviewRule {
  /** 规则编号 */
  id?: string
  /** 规则名称 */
  name?: string
  /** 规则类型，例如固定金额或按数量 */
  ruleType?: string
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

/** 详情里的计划条目 */
export interface BillDetailPlanItem {
  /** 计划编号 */
  id: string | undefined
  /** 标题 */
  title: string | undefined
  /** 内容 */
  context: string | undefined
  /** 优先级。数字越小越靠前 */
  priority: number | string | undefined
  /** 是否已买 */
  isBuy: boolean | undefined
  /** 是否已删除留档 */
  isDel: boolean | undefined
}

/** 详情里的预算明细 */
export interface BillDetailBudgetDetail {
  /** 明细编号 */
  id?: string
  /** 支出类型编号 */
  costTypeId?: string | null
  /** 支出类型名称 */
  costTypeName?: string | null
  /** 该分类的预算金额，单位元 */
  budget: number
  /** 该分类已计入的支出，单位元 */
  cost: number
}

/** 详情里的年度预算 */
export interface BillDetailBudgetYear {
  /** 年度预算编号 */
  id?: string
  /** 预算年份，四位数字 */
  date?: number
  /** 当年预算合计，单位元 */
  totalBudget: number
  /** 当年已计入支出，单位元 */
  currCost: number
  /** 按支出类型拆开的明细 */
  details: BillDetailBudgetDetail[]
}

/** 账本详情结果。只含现在会返回的字段 */
export interface BillDetailResult {
  /** 账本编号 */
  id: string
  /** 账本名称 */
  name: string
  /** 创建者用户编号 */
  creator: string
  /** 是否已删除留档。详情只返回未删除的账本，因此这里是 false */
  isDel: boolean
  /** 成员 */
  users: BillDetailMember[]
  /** 支出类型 */
  costTypes: BillDetailCostType[]
  /** 收入类型 */
  incomesTypes: BillDetailIncomeType[]
  /** 支付方式 */
  payMethods: BillDetailPayMethod[]
  /** 概览规则 */
  overviewRules: BillDetailOverviewRule[]
  /** 计划 */
  planBuy: { details: BillDetailPlanItem[] }
  /** 各年预算 */
  budget: BillDetailBudgetYear[]
}
