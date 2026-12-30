/**
 * 记账各路由的入参和结果。
 * 列表与导出共用一份筛选入参，筛选不是流水记录。
 * 新增、编辑、批量各自一份，只保留记账会交给服务的字段。
 * 请求体在必填判断前可以缺字段；判断通过后，账本、日期、金额、收支类型和操作者是必填。
 * 日期是毫秒时间戳，金额是元，都是数字。
 */

/** 新增、编辑、批量在校验前都会带的记账内容。不含验证码、预算年份、养老计划。 */
interface TransactionWriteFields {
  /** 记账时间，毫秒时间戳。校验前可以不填 */
  date?: number | null
  /** 金额，单位元。校验前可以不填 */
  money?: number | null
  /** 收支类型。1 支出，2 收入 */
  type?: number | string
  /** 账本编号 */
  billId?: string
  /** 支出类型编号。收入或未选分类时为空 */
  costTypeId?: string | null
  /** 收入类型编号。支出时为空 */
  incomesTypeId?: string | null
  /** 支付方式编号 */
  payMethodId?: string | null
  /** 归属人。「全部」为空数组，一名或多名成员为对应 id */
  belongUserIds?: string[]
  /** 备注 */
  remark?: string
  /** 已上传、待挂接的照片编号 */
  imageIds?: string[]
  /** 报销标记。空或 0 表示计入支出 */
  reimbursement?: number | string | null
}

/**
 * 列表与导出共用的筛选。
 * 只含账本、收支类型、日期、金额比较、备注、分类、支付方式、记账人、归属人、分页和查看者。
 * 不是一笔流水：没有照片、报销标记，也不含验证码、预算年份、养老计划。
 */
export interface TransactionFilterInput {
  /** 账本编号 */
  billId?: string
  /** 收支类型。1 支出，2 收入 */
  type?: number | string
  /** 开始时间，毫秒时间戳。不传表示不限 */
  beginDate?: number | null
  /** 结束时间，毫秒时间戳。不传表示不限 */
  endDate?: number | null
  /** 金额比较符：gt、gte、lt、lte、eq */
  condition?: string
  /** 金额比较值，单位元 */
  rangeMoney?: number
  /** 备注关键字 */
  remark?: string
  /** 支出分类 */
  costTypeId?: string
  /** 收入分类 */
  incomesTypeId?: string
  /** 支付方式 */
  payMethodId?: string
  /** 记账人。一名成员为字符串，多名成员为字符串数组 */
  userId?: string | string[]
  /** 归属人筛选。空数组或不传表示不限 */
  belongUserIds?: string[]
  /** 页码。从 0 开始，游标查询不用 */
  pageIndex?: number | string
  /** 每页条数 */
  pageSize?: number | string
  /** 游标方向：latest、older、newer */
  direction?: string
  /** 定位日期，毫秒时间戳。按这一天拆开更新和更早 */
  anchorDate?: number | null
  /** 游标日期，毫秒时间戳。与 cursorId 一起翻页 */
  cursorDate?: number | null
  /** 游标流水编号 */
  cursorId?: string
  /** 是否同时返回按月汇总 */
  withMonthSummary?: boolean
  /** 当前查看者。路由从登录凭证写入，勿与记账人 userId 混淆 */
  viewerUserId?: string
}

/** 本月收支查询。日期由路由按当月算出，是毫秒时间戳 */
export interface CurrentMonthCostInput {
  /** 账本编号 */
  billId: string
  /** 本月开始，毫秒时间戳 */
  beginDate: number
  /** 当前时刻，毫秒时间戳 */
  endDate: number
}

/** 新增请求体。校验前字段可以缺失，操作者来自登录凭证 */
export interface AddTransactionBody extends TransactionWriteFields {
  /** 请求体里的用户编号。路由会改成登录用户 */
  userId?: string
}

/** 新增。校验后账本、日期、金额、收支类型、操作者都已填上 */
export interface AddTransactionInput {
  /** 记账时间，毫秒时间戳 */
  date: number
  /** 金额，单位元 */
  money: number
  /** 收支类型。1 支出，2 收入 */
  type: number | string
  /** 账本编号 */
  billId: string
  /** 记账人，来自登录凭证 */
  userId: string
  /** 支出类型编号 */
  costTypeId?: string | null
  /** 收入类型编号 */
  incomesTypeId?: string | null
  /** 支付方式编号 */
  payMethodId?: string | null
  /** 归属人编号 */
  belongUserIds?: string[]
  /** 备注 */
  remark?: string
  /** 要挂接的照片编号 */
  imageIds?: string[]
  /** 报销标记。空或 0 表示计入支出 */
  reimbursement?: number | string | null
}

/** 编辑请求体。校验前编号和其余字段可以缺失 */
export interface EditTransactionBody extends TransactionWriteFields {
  /** 流水编号 */
  id?: string
  /** 请求体里的用户编号。路由会改成登录用户 */
  userId?: string
}

/** 编辑。校验后编号、账本、日期、金额、收支类型、操作者都已填上 */
export interface EditTransactionInput extends AddTransactionInput {
  /** 流水编号 */
  id: string
}

/** 批量中的一条请求。校验前各字段可以缺失 */
export interface BatchTransactionBody extends TransactionWriteFields {
  /** 请求体里的用户编号。路由会改成登录用户 */
  userId?: string
}

/** 批量新增的请求体 */
export interface BatchAddTransactionBody {
  /** 待写入的流水 */
  list?: BatchTransactionBody[]
}

/**
 * 批量中的一条。
 * 操作者由路由写入后必填；日期、金额、收支类型仍由服务逐条校验。
 */
export interface BatchTransactionItem extends TransactionWriteFields {
  /** 记账人，来自登录凭证 */
  userId: string
}

/** 删除。编号来自查询串，操作者来自登录凭证 */
export interface DeleteTransactionInput {
  /** 流水编号 */
  id: string
  /** 当前操作者 */
  operatorId: string
}

/** 写入归属人时 resolveBelongUsers 读取的字段 */
export interface TransactionBelongWrite {
  /** 归属人编号。「全部」为空数组 */
  belongUserIds?: string[]
}

/** 上传照片的请求体。文件来自 multipart，这里只取账本编号 */
export interface UploadTransactionImageBody {
  /** 账本编号 */
  billId?: string
}

/** 上传一张未挂接的记账照片 */
export interface UploadTransactionImageInput {
  /** 上传的文件。没有文件时为空 */
  file?: { filepath?: string; size?: number } | null
  /** 账本编号 */
  billId?: string | null
  /** 上传者 */
  userId?: string | null
}

/** 按签名打开照片的查询串。签名算法不在这份类型里 */
export interface TransactionImageFileQuery {
  /** 照片编号 */
  id?: string | string[]
  /** 签名过期时间 */
  exp?: string | string[]
  /** 签名 */
  sig?: string | string[]
}

/** 导入请求体。只取账本编号 */
export interface ImportTransactionBody {
  /** 账本编号 */
  billId?: string
}

/** 列表挂照片之前的一行。可能仍是数据库实例 */
export interface TransactionImageListSource {
  /** 流水编号 */
  id?: string
  /** 账本编号 */
  billId?: string
  /** 记账人 */
  userId?: string
  /** 记账时间，毫秒时间戳。读不出时为空 */
  date?: number | null
  /** 收支类型。1 支出，2 收入 */
  type?: number | string
  /** 金额，单位元 */
  money?: number
  /** 支出类型编号 */
  costTypeId?: string | null
  /** 支出类型名称 */
  costTypeName?: string | null
  /** 支付方式编号 */
  payMethodId?: string | null
  /** 支付方式名称 */
  payMethodName?: string | null
  /** 报销标记 */
  reimbursement?: number | string | null
  /** 收入类型编号 */
  incomesTypeId?: string | null
  /** 收入类型名称 */
  incomesTypeName?: string | null
  /** 归属人编号，多名以逗号分隔 */
  belongUserId?: string | null
  /** 归属人名称 */
  belongUserName?: string | null
  /** 备注 */
  remark?: string | null
  /** 是否已删除留档 */
  isDel?: boolean
  /** 按普通对象读出当前行 */
  get?(options?: { plain?: boolean }): TransactionImageListSource
}

/** 列表里返回的一张照片 */
export interface TransactionListImage {
  /** 照片编号 */
  id?: string
  /** 同一笔流水里的显示顺序 */
  sort?: number
  /** 按签名打开的地址 */
  viewUrl: string
}

/** 换成 belongUserIds 之前、已经挂上照片的一行 */
export interface TransactionListedRow {
  /** 流水编号 */
  id?: string
  /** 账本编号 */
  billId?: string
  /** 记账人 */
  userId?: string
  /** 记账时间，毫秒时间戳。读不出时为空 */
  date?: number | null
  /** 收支类型。1 支出，2 收入 */
  type?: number | string
  /** 金额，单位元 */
  money?: number
  /** 支出类型编号 */
  costTypeId?: string | null
  /** 支出类型名称 */
  costTypeName?: string | null
  /** 支付方式编号 */
  payMethodId?: string | null
  /** 支付方式名称 */
  payMethodName?: string | null
  /** 报销标记 */
  reimbursement?: number | string | null
  /** 收入类型编号 */
  incomesTypeId?: string | null
  /** 收入类型名称 */
  incomesTypeName?: string | null
  /** 归属人编号，多名以逗号分隔 */
  belongUserId?: string | null
  /** 归属人名称 */
  belongUserName?: string | null
  /** 备注 */
  remark?: string | null
  /** 是否已删除留档 */
  isDel?: boolean
  /** 已挂接的照片 */
  images: TransactionListImage[]
}

/** 列表中的一条。只含现在会返回的字段，归属人是 belongUserIds */
export type TransactionListItem = Omit<TransactionListedRow, 'belongUserId'> & {
  /** 归属人编号 */
  belongUserIds: string[]
  /** 支出类型英文默认名 */
  costTypeNameEn?: string | null
  /** 收入类型英文默认名 */
  incomesTypeNameEn?: string | null
  /** 支付方式英文默认名 */
  payMethodNameEn?: string | null
}

/** 按月汇总。只在游标查询且要求汇总时返回 */
export interface TransactionMonthSummary {
  /** 月份，YYYY-MM */
  month: string
  /** 该月笔数 */
  count: number
  /** 该月金额合计，单位元 */
  money: number
}

/**
 * 流水列表。
 * 页码分页只有 total 和 datas；游标分页另有 hasOlder、hasNewer，需要时带 monthSummaries。
 */
export interface TransactionListResult {
  /** 符合筛选的总笔数 */
  total: number
  /** 当前这一页 */
  datas: TransactionListItem[]
  /** 是否还有更早的流水 */
  hasOlder?: boolean
  /** 是否还有更新的流水 */
  hasNewer?: boolean
  /** 按月汇总 */
  monthSummaries?: TransactionMonthSummary[]
}

/** 本月支出里一个归属人的金额 */
export interface CurrentMonthBelongCost {
  /** 归属人编号 */
  belongUserIds: string[]
  /** 归属人名称 */
  belongUserName?: string | null
  /** 对应的账本账号。自定义归属人为空 */
  userId?: string | null
  /** 金额，单位元 */
  money: number
}

/** 本月支出里一个分类的金额 */
export interface CurrentMonthCostType {
  /** 分类编号 */
  type?: string | number | null
  /** 分类名称 */
  name?: string | null
  /** 分类英文默认名 */
  nameEn?: string | null
  /** 金额，单位元 */
  money: number
}

/** 本月收支。只含合计、归属人支出和分类支出 */
export interface CurrentMonthCostResult {
  /** 本月支出合计，单位元 */
  totalCost: number
  /** 按归属人拆开的支出 */
  belongUserCosts: CurrentMonthBelongCost[]
  /** 按支出类型拆开的支出 */
  costTypeCost: CurrentMonthCostType[]
}

/** 导入成功时放进响应 data 的内容。现在就是这句说明 */
export type TransactionImportResult = '导入成功'

