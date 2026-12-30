/**
 * 预算入参与列表结果。
 * 列表、新增、编辑、删除各用各的入参，只保留该路由会交给服务的字段。
 * 年份和金额进服务之后都是数字。查询串里的年份由路由先转成数字。
 */

/** 查询某年预算。 */
export interface BudgetListInput {
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 预算年份，四位数字 */
  date: number
}

/** 预算明细里现在会返回的字段。 */
export interface BudgetDetailResult {
  /** 明细编号。尚未落库时没有 */
  id?: string
  /** 支出类型编号 */
  costTypeId?: string | null
  /** 支出类型名称 */
  costTypeName?: string | null
  /** 支出类型英文默认名 */
  costTypeNameEn?: string | null
  /** 该分类的预算金额，单位元 */
  budget: number
  /** 该分类已计入的支出，单位元 */
  cost: number
}

/**
 * 预算列表放进响应 data 的内容。
 * 该年还没有预算行时，不带 id 和 date。
 */
export interface BudgetListResult {
  /** 年度预算编号 */
  id?: string
  /** 预算年份 */
  date?: number
  /** 当年预算合计，单位元 */
  totalBudget: number
  /** 当年已计入支出，单位元 */
  currCost: number
  /** 按支出类型拆开的明细 */
  details: BudgetDetailResult[]
}

/** 新增一条分类预算。 */
export interface AddBudgetInput {
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 预算年份，四位数字 */
  date: number
  /** 支出类型编号 */
  costTypeId: string
  /** 预算金额，单位元 */
  money: number
}

/** 编辑一条分类预算。 */
export interface EditBudgetInput {
  /** 预算明细编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 预算年份，四位数字 */
  date: number
  /** 修改后的预算金额，单位元 */
  money: number
}

/** 删除一条分类预算。 */
export interface DeleteBudgetInput {
  /** 预算明细编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 当前登录用户 */
  userId: string
  /** 预算年份，四位数字 */
  date: number
}

