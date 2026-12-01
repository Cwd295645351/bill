/**
 * 智能解析的入参和成功结果。
 * 未确认的解析结果不会自动记成一笔账。
 */

/** 批量解析入参。只含原文、账本编号和时区。 */
export interface ParseBatchInput {
  /** 待解析的原文。一行一条 */
  text?: string
  /** 用来匹配支出类型的账本 */
  billId?: string | null
  /** 客户端时区。用来解释原文里的日期 */
  timezone?: string | null
}

/** 一条已解析、尚未入账的支出。 */
export interface ParsedExpenseItem {
  /** 对应原文的行号，从 1 开始 */
  index: number
  /** 匹配到的支出类型编号。没匹配上时为空字符串 */
  costTypeId: string
  /** 匹配到的支出类型名称 */
  costTypeName: string
  /** 金额，单位元 */
  money: number
  /** 解析出的日期，YYYY-MM-DD。无法识别时为空字符串 */
  date: string
}

/** 解析成功时放进 data 的列表。 */
export type ParseBatchResult = ParsedExpenseItem[]
