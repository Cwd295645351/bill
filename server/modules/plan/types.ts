/**
 * 计划各路由的入参和结果。
 * 请求体在必填判断前可以缺字段；判断通过后交给服务的已检查字段是必填字符串。
 */

/** 计划列表。校验后操作者和账本编号都是必填字符串 */
export interface PlanListInput {
  /** 当前登录用户 */
  userId: string
  /** 账本编号 */
  billId: string
}

/** 新增计划。校验后各字段都是必填字符串 */
export interface AddPlanInput {
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 计划内容 */
  context: string
  /** 优先级。数字越小越靠前，请求里按文本读取 */
  priority: string
  /** 标题 */
  title: string
}

/** 新增请求体。校验前字段可以缺失，操作者来自登录凭证 */
export type AddPlanBody = Partial<Pick<AddPlanInput, 'billId' | 'context' | 'priority' | 'title'>>

/** 编辑计划。校验后各字段都是必填字符串 */
export interface EditPlanInput {
  /** 计划编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 计划内容 */
  context: string
  /** 优先级。数字越小越靠前，请求里按文本读取 */
  priority: string
  /** 标题 */
  title: string
}

/** 编辑请求体。校验前字段可以缺失，操作者来自登录凭证 */
export type EditPlanBody = Partial<Pick<EditPlanInput, 'id' | 'billId' | 'context' | 'priority' | 'title'>>

/** 删除计划。校验后计划编号、账本编号和操作者都是必填字符串 */
export interface DeletePlanInput {
  /** 计划编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
}

/** 计划列表中的一条。只含现在会返回的字段 */
export interface PlanListItem {
  /** 计划编号 */
  id: string | undefined
  /** 标题 */
  title: string | undefined
  /** 内容 */
  context: string | undefined
  /** 优先级。数字越小越靠前 */
  priority: number | string | undefined
  /** 是否已买 */
  isBuy: boolean
  /** 是否已删除留档 */
  isDel: boolean
}

/** 计划列表结果。只含条数和明细 */
export interface PlanListResult {
  /** 条数 */
  count: number
  /** 计划明细 */
  details: PlanListItem[]
}
