/**
 * 管理后台各能力的入参和成功结果。
 * 一份能力一份入参，结果只保留现在就会放进响应 data 的字段。
 */

/** 运营总览入参。30 表示近 30 日，其余按近 7 日。 */
export interface OverviewInput {
  /** 统计窗口天数 */
  range: 7 | 30
}

/** 记账趋势中的一天。 */
export interface OverviewTransactionDay {
  /** 自然日，YYYY-MM-DD */
  date: string
  /** 当天记账笔数 */
  count: number
  /** 当天支出合计，单位元 */
  expenseSum: number
  /** 当天收入合计，单位元 */
  incomeSum: number
}

/** 解析调用趋势中的一天。 */
export interface OverviewAiDay {
  /** 自然日，YYYY-MM-DD */
  date: string
  /** 当天调用次数 */
  total: number
  /** 当天成功次数 */
  success: number
  /** 当天消耗的 token */
  totalTokens: number
}

/** 运营总览。 */
export interface OverviewResult {
  /** 用户总数 */
  userCount: number
  /** 账本总数 */
  billCount: number
  /** 已绑定微信的用户数 */
  wechatBindCount: number
  /** 窗口内记账笔数 */
  transactionCount: number
  /** 窗口内支出合计，单位元 */
  expenseSum: number
  /** 窗口内收入合计，单位元 */
  incomeSum: number
  /** 窗口内新注册用户 */
  newUserCount: number
  /** 窗口内新建账本 */
  newBillCount: number
  /** 实际使用的窗口天数 */
  range: 7 | 30
  /** 按日的记账趋势 */
  transactionTrend: OverviewTransactionDay[]
  /** 窗口内解析调用次数 */
  aiTotal: number
  /** 窗口内解析成功次数 */
  aiSuccess: number
  /** 成功率。没有调用时为空 */
  successRate: number | null
  /** 提示词消耗的 token */
  promptTokens: number
  /** 补全消耗的 token */
  completionTokens: number
  /** 合计 token */
  totalTokens: number
  /** 按日的解析趋势 */
  aiTrend: OverviewAiDay[]
}

/** 用户列表入参。查询串已整理成关键字、是否包含已删除、页码和每页条数。 */
export interface UserListInput {
  /** 账号或昵称关键字 */
  keyword: string
  /** 是否包含已删除用户 */
  includeDeleted: boolean
  /** 页码，从 1 开始 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 用户列表中的一行。 */
export interface UserListItem {
  /** 用户编号 */
  id: string
  /** 登录账号 */
  username: string
  /** 昵称 */
  nickName: string
  /** 是否已绑定微信 */
  wechatBound: boolean
  /** 注册时间 */
  createdAt: Date | string | null
  /** 参与的账本数 */
  billCount: number
  /** 累计收入，单位元 */
  incomes: number
  /** 累计支出，单位元 */
  expenses: number
  /** 是否已删除留档 */
  isDel: boolean
}

/** 用户列表。 */
export interface UserListResult {
  /** 当前页 */
  list: UserListItem[]
  /** 总条数 */
  total: number
  /** 页码 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 用户详情入参。只读路径里的用户编号。 */
export interface UserDetailInput {
  /** 用户编号 */
  id: string
}

/** 用户参与的账本。 */
export interface UserDetailBill {
  /** 账本编号 */
  id: string
  /** 账本名称 */
  name: string
  /** 该用户是否为创建者 */
  isCreator: boolean
}

/** 用户最近的解析记录。 */
export interface UserDetailRecentAi {
  /** 审计编号 */
  id: string
  /** 调用时间 */
  createdAt: Date | string
  /** 当时选择的账本 */
  billId: string
  /** 能力名称 */
  capability: string
  /** 结果：成功或失败 */
  outcome: string
  /** 失败类别。成功时为 none */
  errorCategory: string
  /** 耗时，单位毫秒 */
  durationMs: number
  /** 提示词消耗的 token */
  promptTokens: number | null
  /** 补全消耗的 token */
  completionTokens: number | null
  /** 合计 token */
  totalTokens: number | null
  /** 当日已用次数 */
  dailyCount: number | null
  /** 是否真正请求了上游 */
  upstreamRequested: boolean
}

/** 用户详情。 */
export interface UserDetailResult {
  /** 用户编号 */
  id: string
  /** 登录账号 */
  username: string
  /** 昵称 */
  nickName: string
  /** 是否已绑定微信 */
  wechatBound: boolean
  /** 注册时间 */
  createdAt: Date | string | null
  /** 参与的账本数 */
  billCount: number
  /** 累计收入，单位元 */
  incomes: number
  /** 累计支出，单位元 */
  expenses: number
  /** 是否已删除留档 */
  isDel: boolean
  /** 参与的账本 */
  bills: UserDetailBill[]
  /** 最近的解析记录 */
  recentAi: UserDetailRecentAi[]
}

/** 账本列表入参。查询串已整理成名称关键字、是否包含已删除、页码和每页条数。 */
export interface BillListInput {
  /** 账本名称关键字 */
  keyword: string
  /** 是否包含已删除账本 */
  includeDeleted: boolean
  /** 页码，从 1 开始 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 账本列表中的一行。 */
export interface BillListItem {
  /** 账本编号 */
  id: string
  /** 账本名称 */
  name: string
  /** 创建者用户编号 */
  creatorId: string
  /** 创建者名称 */
  creatorName: string
  /** 成员数 */
  memberCount: number
  /** 流水笔数 */
  transactionCount: number
  /** 支出合计，单位元 */
  expenseSum: number
  /** 收入合计，单位元 */
  incomeSum: number
  /** 创建时间 */
  createdAt: Date | string | null
  /** 是否已删除留档 */
  isDel: boolean
}

/** 账本列表。 */
export interface BillListResult {
  /** 当前页 */
  list: BillListItem[]
  /** 总条数 */
  total: number
  /** 页码 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 账本详情入参。只读路径里的账本编号。 */
export interface BillDetailInput {
  /** 账本编号 */
  id: string
}

/** 账本成员。不含流水正文。 */
export interface BillDetailMember {
  /** 用户编号 */
  userId: string
  /** 加入时的显示名 */
  userName: string
}

/** 账本详情。 */
export interface BillDetailResult {
  /** 账本编号 */
  id: string
  /** 账本名称 */
  name: string
  /** 创建者用户编号 */
  creatorId: string
  /** 创建者名称 */
  creatorName: string
  /** 成员数 */
  memberCount: number
  /** 流水笔数 */
  transactionCount: number
  /** 支出合计，单位元 */
  expenseSum: number
  /** 收入合计，单位元 */
  incomeSum: number
  /** 创建时间 */
  createdAt: Date | string | null
  /** 是否已删除留档 */
  isDel: boolean
  /** 成员 */
  members: BillDetailMember[]
}

/** 解析记录入参。查询串已整理成用户关键字、结果和分页。 */
export interface AiAuditListInput {
  /** 用户关键字 */
  keyword: string
  /** 结果筛选。空表示不限 */
  outcome: string
  /** 页码，从 1 开始 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 解析记录中的一行。不含原文、回复和密钥。 */
export interface AiAuditListItem {
  /** 审计编号 */
  id: string
  /** 调用时间 */
  createdAt: Date | string
  /** 调用者用户编号 */
  userId: string
  /** 调用者名称 */
  userName: string
  /** 当时选择的账本 */
  billId: string
  /** 账本名称 */
  billName: string
  /** 能力名称 */
  capability: string
  /** 结果：成功或失败 */
  outcome: string
  /** 失败类别。成功时为 none */
  errorCategory: string
  /** 耗时，单位毫秒 */
  durationMs: number
  /** 提示词消耗的 token */
  promptTokens: number | null
  /** 补全消耗的 token */
  completionTokens: number | null
  /** 合计 token */
  totalTokens: number | null
  /** 当日已用次数 */
  dailyCount: number | null
  /** 是否真正请求了上游 */
  upstreamRequested: boolean
}

/** 解析记录列表。 */
export interface AiAuditListResult {
  /** 当前页 */
  list: AiAuditListItem[]
  /** 总条数 */
  total: number
  /** 页码 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 默认分类列表入参。只读种类和是否包含已删除。 */
export interface CatalogDefaultListInput {
  /** 分类种类：支出、收入或支付方式 */
  kind: string
  /** 是否包含已停用项 */
  includeDeleted: boolean
}

/** 默认分类中的一项。 */
export interface CatalogDefaultListItem {
  /** 分类种类 */
  kind: string
  /** 默认分类编号 */
  id: string
  /** 默认分类名称 */
  name: string
  /** 是否已停用 */
  isDel: boolean
}

/** 默认分类列表。 */
export type CatalogDefaultListResult = CatalogDefaultListItem[]

/** 新增默认分类入参。只读种类和名称。 */
export interface CreateCatalogDefaultInput {
  /** 分类种类 */
  kind?: string
  /** 名称 */
  name?: string
}

/** 新增成功后放进 data 的默认分类。 */
export interface CreateCatalogDefaultResult {
  /** 分类种类 */
  kind: string
  /** 编号 */
  id: string
  /** 名称 */
  name: string
  /** 是否已停用。新建时为 false */
  isDel: boolean
}

/** 改名默认分类入参。种类和编号来自路径，名称来自请求体。 */
export interface RenameCatalogDefaultInput {
  /** 分类种类 */
  kind: string
  /** 编号 */
  id: string
  /** 新名称 */
  name: string
}

/** 改名成功时 data 只有 true。 */
export type RenameCatalogDefaultResult = true

/** 删除默认分类入参。只读路径里的种类和编号。 */
export interface DeleteCatalogDefaultInput {
  /** 分类种类 */
  kind: string
  /** 编号 */
  id: string
}

/** 删除成功时 data 只有 true。 */
export type DeleteCatalogDefaultResult = true
