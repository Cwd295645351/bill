/**
 * 智能解析的入参和成功结果。
 * 未确认的解析结果不会自动记成一笔账。
 */

/** 批量解析入参。只含原文、账本编号和时区。 */
export interface ParseBatchInput {
  /** 待解析的原文。一行一条 */
  text?: string
  /** 用来匹配类型的账本 */
  billId?: string | null
  /** 客户端时区。用来解释原文里的日期 */
  timezone?: string | null
}

/** 一句话解析入参。只含原文、账本编号和时区。 */
export interface ParseOneInput {
  /** 用来匹配类型的账本，必填 */
  billId?: string | null
  /** 一句话原文。去首尾空白后非空，最长 2000 字 */
  text?: string
  /** 客户端时区。可选 IANA 名，缺省东八区 */
  timezone?: string | null
}

/** 一条已解析、尚未入账的批量草稿。 */
export interface ParsedExpenseItem {
  /** 对应原文的行号，从 1 开始 */
  index: number
  /** 匹配到的支出类型编号。没匹配上或收入行时为空字符串 */
  costTypeId: string
  /** 匹配到的支出类型名称 */
  costTypeName: string
  /** 金额，单位元 */
  money: number
  /** 解析出的日期，YYYY-MM-DD。无法识别时为空字符串 */
  date: string
  /** 该行收支。1 支出，2 收入 */
  type: 1 | 2
  /** 匹配到的收入类型编号。没匹配上或支出行时为空字符串 */
  incomesTypeId: string
  /** 匹配到的收入类型名称 */
  incomesTypeName: string
}

/** 一句话解析得到的一条草稿。不含归属人和把握度。 */
export interface ParseDraftItem {
  /** 1 支出，2 收入 */
  type: 1 | 2
  /** 支出类型编号。收入草稿为空字符串 */
  costTypeId: string
  /** 支出类型名称。收入草稿为空字符串 */
  costTypeName: string
  /** 收入类型编号。支出草稿为空字符串 */
  incomesTypeId: string
  /** 收入类型名称。支出草稿为空字符串 */
  incomesTypeName: string
  /** 金额，单位元。无法解析时为 0 */
  money: number
  /** 预填日期，YYYY-MM-DD，不留空 */
  date: string
  /** 对应原文或片段 */
  remark: string
}

/** 一句话解析成功时放进 data 的对象。 */
export interface ParseOneResult {
  /** 草稿列表。成功时 1 到 20 条 */
  items: ParseDraftItem[]
}

/** 账单截图解析成功时放进 data 的对象。条数不设上限。 */
export interface ParseImageResult {
  /** 草稿列表。成功时至少 1 条，不做截断 */
  items: ParseDraftItem[]
}

/** 解析成功时放进 data 的列表。 */
export type ParseBatchResult = ParsedExpenseItem[]
