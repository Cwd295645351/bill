/**
 * 按表分开的业务记录。没有字符串通配，不同记录不能互相赋值。
 * 可空列保持可选。金额是 getter 读出后的数字，单位元。
 */

/** Sequelize 实例上转成普通对象的方法。 */
interface Persistable<T> {
  /** 按普通对象读出当前行 */
  get?(options?: { plain?: boolean }): T
  /** 转成可序列化的普通对象 */
  toJSON?(): T
}

/** 用户。公开结果不得下发口令，内部校验仍可读 password。 */
export interface UserRecord extends Persistable<UserRecord> {
  /** 用户编号 */
  id: string
  /** 登录账号 */
  username: string
  /** 口令密文。不得放进下发给客户端的资料 */
  password: string
  /** 昵称 */
  nickName: string
  /** 头像地址。没有头像时为空 */
  avatarUrl?: string | null
  /** 累计收入，单位元 */
  incomes: number
  /** 累计支出，单位元 */
  expenses: number
  /** 是否已删除留档 */
  isDel: boolean
  /** 注册时间 */
  createdAt?: Date | string | null
  /** 是否管理员。只出现在登录结果里，不是用户表的列 */
  isAdmin?: boolean
}

/** 微信绑定。一个账号只对应一个 openid。 */
export interface UserWechatRecord extends Persistable<UserWechatRecord> {
  /** 绑定编号 */
  id: string
  /** 用户编号 */
  userId: string
  /** 小程序 openid */
  openid: string
  /** 开放平台 unionid。没有时为空 */
  unionid?: string | null
  /** 绑定时间 */
  createdAt?: Date | string
}

/** 登录口令解密用的密钥行。 */
export interface EncryptionRecord extends Persistable<EncryptionRecord> {
  /** 密钥编号 */
  id: string
  /** 私钥。只在服务端解密登录口令 */
  privateKey: string
  /** 公钥。下发给登录页加密口令 */
  publicKey: string
}

/** 账本。 */
export interface BillRecord extends Persistable<BillRecord> {
  /** 账本编号 */
  id: string
  /** 账本名称 */
  name: string
  /** 创建者用户编号 */
  creator: string
  /** 是否已删除留档 */
  isDel: boolean
  /** 创建时间 */
  createdAt?: Date | string | null
}

/** 账本成员。不带资产字段。 */
export interface BillUserRecord extends Persistable<BillUserRecord> {
  /** 成员关系编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 用户编号 */
  userId: string
  /** 加入时的显示名 */
  userName: string
}

/** 流水。不含养老计划或汇率。 */
export interface TransactionRecord extends Persistable<TransactionRecord> {
  /** 流水编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 记账人用户编号。保存后不可改 */
  userId: string
  /** 记账时间，毫秒时间戳。读不出时为空 */
  date: number | null
  /** 收支类型。1 支出，2 收入 */
  type: number
  /** 金额，单位元 */
  money: number
  /** 支出类型编号。收入或未选分类时为空 */
  costTypeId?: string | null
  /** 支出类型名称 */
  costTypeName?: string | null
  /** 支付方式编号 */
  payMethodId?: string | null
  /** 支付方式名称 */
  payMethodName?: string | null
  /** 报销标记。空或 0 表示计入支出 */
  reimbursement?: number | null
  /** 收入类型编号。支出时为空 */
  incomesTypeId?: string | null
  /** 收入类型名称 */
  incomesTypeName?: string | null
  /** 归属人编号。多名成员以逗号分隔；「全部」为空 */
  belongUserId?: string | null
  /** 归属人名称。与归属人编号一一对应 */
  belongUserName?: string | null
  /** 备注 */
  remark?: string | null
  /** 是否已删除留档 */
  isDel: boolean
}

/** 流水照片。 */
export interface TransactionImageRecord extends Persistable<TransactionImageRecord> {
  /** 照片编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 所属流水。尚未挂接时为空 */
  transactionId?: string | null
  /** 上传者用户编号 */
  userId: string
  /** 对象存储中的键 */
  objectKey: string
  /** 同一笔流水里的显示顺序 */
  sort: number
  /** 文件大小，单位字节 */
  size: number
  /** 文件类型 */
  contentType: string
  /** 是否允许按签名打开 */
  viewable: boolean
  /** 上传时间 */
  createdAt?: Date | string
}

/** 支出类型。不与收入类型、支付方式混用。 */
export interface CostTypeRecord extends Persistable<CostTypeRecord> {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 类型名称 */
  name: string
  /** 是否已删除留档 */
  isDel: boolean
  /** 是否对记账隐藏 */
  hidden: boolean
}

/** 收入类型。 */
export interface IncomeTypeRecord extends Persistable<IncomeTypeRecord> {
  /** 类型编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 类型名称 */
  name: string
  /** 是否已删除留档 */
  isDel: boolean
  /** 是否对记账隐藏 */
  hidden: boolean
}

/** 支付方式。 */
export interface PayMethodRecord extends Persistable<PayMethodRecord> {
  /** 支付方式编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 支付方式名称 */
  name: string
  /** 是否已删除留档 */
  isDel: boolean
}

/** 概览规则。 */
export interface OverviewRuleRecord extends Persistable<OverviewRuleRecord> {
  /** 规则编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 规则名称 */
  name: string
  /** 规则类型，例如固定金额或按数量 */
  ruleType: string
  /** 是否启用 */
  enabled: boolean
  /** 数量单位。非数量型规则为空 */
  unitName?: string | null
  /** 单价，单位元 */
  unitPrice?: number | null
  /** 计入的支出类型编号 */
  costTypeId?: string | null
  /** 显示顺序 */
  sort: number
  /** 是否系统内置规则 */
  isBuiltin: boolean
  /** 内置规则键。自定义规则为空 */
  builtinKey?: string | null
}

/** 数量型规则的年度配置。 */
export interface OverviewRuleYearRecord extends Persistable<OverviewRuleYearRecord> {
  /** 年度配置编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 所属概览规则 */
  ruleId: string
  /** 年份 */
  year: number
  /** 当年数量 */
  quantity: number
  /** 数量归属的成员。未指定时为空 */
  belongUserId?: string | null
}

/** 某年预算合计。 */
export interface BudgetRecord extends Persistable<BudgetRecord> {
  /** 年度预算编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 预算年份 */
  date: number
  /** 当年预算合计，单位元 */
  totalBudget: number
  /** 当年已计入支出，单位元 */
  currCost: number
}

/** 预算明细。 */
export interface BudgetDetailRecord extends Persistable<BudgetDetailRecord> {
  /** 明细编号 */
  id: string
  /** 所属年度预算 */
  budgetId: string
  /** 支出类型编号 */
  costTypeId: string
  /** 支出类型名称 */
  costTypeName: string
  /** 该分类的预算金额，单位元 */
  budget: number
  /** 该分类已计入的支出，单位元 */
  cost: number
}

/** 计划。 */
export interface PlanRecord extends Persistable<PlanRecord> {
  /** 计划编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 标题 */
  title: string
  /** 内容 */
  context: string
  /** 优先级。数字越小越靠前 */
  priority: number
  /** 是否已买 */
  isBuy: boolean
  /** 是否已删除留档 */
  isDel: boolean
}

/** 资产成员。不是账本成员表。 */
export interface MemberRecord extends Persistable<MemberRecord> {
  /** 资产成员编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 显示名 */
  name: string
  /** 对应的账本账号。自定义成员为空 */
  userId?: string | null
  /** 是否已停用或隐藏 */
  isDel: boolean
}

/** 资产。不是流水。 */
export interface AssetRecord extends Persistable<AssetRecord> {
  /** 资产编号 */
  id: string
  /** 资产名称 */
  name: string
  /** 账本编号 */
  billId: string
  /** 所属资产成员 */
  memberId: string
  /** 资产类型 */
  type: string
  /** 币种，例如 CNY */
  currency: string
  /** 四笔钱分类。未归类时为空 */
  fourMoneyType?: string | null
  /** 渠道或机构 */
  channel?: string | null
  /** 周转周期，例如 T+0 */
  turnaroundCycle: string
  /** 是否计入负债 */
  isDebt: boolean
  /** 最新金额，单位元 */
  latestAmount: number
  /** 保险类别。非保险资产为空 */
  insuranceCategory?: string | null
  /** 年缴保费，单位元 */
  annualPremium?: number | null
  /** 最近一次盘点或更新的时间，毫秒时间戳 */
  lastUpdatedDate?: number | null
  /** 是否已删除留档 */
  isDel: boolean
  /** 联查到的资产成员名称 */
  member?: { name?: string }
}

/** 资产盘点。 */
export interface AssetSnapshotRecord extends Persistable<AssetSnapshotRecord> {
  /** 盘点编号 */
  id: string
  /** 所属资产 */
  assetId: string
  /** 盘点金额，单位元 */
  amount: number
  /** 盘点时间，毫秒时间戳 */
  date: number
  /** 是否已删除留档 */
  isDel: boolean
}

/** 账本汇率。 */
export interface ExchangeRateRecord extends Persistable<ExchangeRateRecord> {
  /** 账本编号。一账本一行 */
  billId: string
  /** 港币对人民币的汇率 */
  hkdRate: number
  /** 美元对人民币的汇率 */
  usdRate: number
}

/** 养老计划。不写入流水记录。 */
export interface RetirePlanRecord extends Persistable<RetirePlanRecord> {
  /** 计划编号 */
  id: string
  /** 账本编号 */
  billId: string
  /** 资产成员。空表示「全部」 */
  memberId?: string | null
  /** 目标金额，单位元 */
  amount: number
  /** 开始月份，YYYY-MM */
  startMonth: string
  /** 目标月份，YYYY-MM。未填时为空 */
  targetMonth?: string | null
}

/** 新建账本时的默认分类。 */
export interface CatalogDefaultRecord extends Persistable<CatalogDefaultRecord> {
  /** 分类种类：支出、收入或支付方式 */
  kind: string
  /** 默认分类编号 */
  id: string
  /** 默认分类名称 */
  name: string
  /** 是否已停用 */
  isDel: boolean
}

/** 智能解析审计。 */
export interface AiAuditRecord extends Persistable<AiAuditRecord> {
  /** 审计编号 */
  id: string
  /** 调用者用户编号 */
  userId: string
  /** 当时选择的账本 */
  billId: string
  /** 能力名称，例如批量解析 */
  capability: string
  /** 是否真正请求了上游 */
  upstreamRequested: boolean
  /** 结果：成功或失败 */
  outcome: string
  /** 失败类别。成功时为 none */
  errorCategory: string
  /** 耗时，单位毫秒 */
  durationMs: number
  /** 提示词消耗的 token */
  promptTokens?: number | null
  /** 补全消耗的 token */
  completionTokens?: number | null
  /** 合计 token */
  totalTokens?: number | null
  /** 当日已用次数 */
  dailyCount?: number | null
  /** 记录时间 */
  createdAt?: Date | string
}
