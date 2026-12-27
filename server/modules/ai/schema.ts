import { z } from 'zod'
import type { UIMessage } from 'ai'
import { billIdSchema, idSchema, optionalIdSchema, timezoneSchema, VALIDATION_MSG } from '../../http/validate'
import { resolveTimeZone } from '../../utils/timezone'

const isValidReportYear = (year: unknown): year is number => typeof year === 'number' && Number.isInteger(year) && year >= 1900 && year <= 2100
import type * as preferenceStore from './preference-store'

/** 待解析原文总字符上限 */
export const MAX_TEXT_LENGTH = 20000
/** 单次最多解析的非空行数 */
export const MAX_LINE_COUNT = 100
/** 单行记录字符上限 */
export const MAX_LINE_LENGTH = 500
/** 一句话原文去空白后的长度上限 */
export const MAX_PARSE_ONE_LENGTH = 2000
/** 助手问数单条问题字符上限（按 Unicode 码点计） */
export const MAX_CHAT_TEXT_LENGTH = 2000

/** 从 UIMessage 数组中提取最后一条用户提问文本 */
export const extractLastUserText = (messages: UIMessage[]): string => {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (!m || m.role !== 'user') continue
    const parts = Array.isArray(m.parts) ? m.parts : []
    const texts = parts
      .filter((p): p is { type: 'text'; text: string } => p?.type === 'text' && typeof (p as { text?: string }).text === 'string')
      .map((p) => p.text)
    if (texts.length) return texts.join('\n').trim()
    // 兼容旧 content 字段
    const content = (m as { content?: unknown }).content
    if (typeof content === 'string') return content.trim()
  }
  return ''
}

/** 批量解析 ① 输入校验（严格保持：非空 → 总长度 → 时区 → 行数 → 单行长度） */
export const parseBatchInputSchema = z
  .looseObject({
    text: z.unknown().optional(),
    timezone: z.unknown().optional()
  })
  .transform((val, ctx) => {
    const text = val.text
    if (typeof text !== 'string' || !text.trim()) {
      ctx.addIssue({ code: 'custom', message: '解析内容不能为空' })
      return z.NEVER
    }
    if (text.length > MAX_TEXT_LENGTH) {
      ctx.addIssue({ code: 'custom', message: `解析内容不能超过 ${MAX_TEXT_LENGTH} 个字符` })
      return z.NEVER
    }
    const tz = resolveTimeZone(val.timezone)
    if (!tz.ok) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.TIMEZONE_INVALID })
      return z.NEVER
    }
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length > MAX_LINE_COUNT) {
      ctx.addIssue({ code: 'custom', message: `每次最多解析 ${MAX_LINE_COUNT} 条记录` })
      return z.NEVER
    }
    if (lines.some((line) => line.length > MAX_LINE_LENGTH)) {
      ctx.addIssue({ code: 'custom', message: `每条记录不能超过 ${MAX_LINE_LENGTH} 个字符` })
      return z.NEVER
    }
    return { lines, timeZone: tz.timeZone }
  })

/** 一句话解析 ① 输入校验（严格保持：trim 后非空 → 长度 ≤2000 → 时区） */
export const parseOneInputSchema = z
  .looseObject({
    text: z.unknown().optional(),
    timezone: z.unknown().optional()
  })
  .transform((val, ctx) => {
    const trimmed = typeof val.text === 'string' ? val.text.trim() : ''
    if (!trimmed) {
      ctx.addIssue({ code: 'custom', message: '解析内容不能为空' })
      return z.NEVER
    }
    if (trimmed.length > MAX_PARSE_ONE_LENGTH) {
      ctx.addIssue({ code: 'custom', message: `解析内容不能超过 ${MAX_PARSE_ONE_LENGTH} 个字符` })
      return z.NEVER
    }
    const tz = resolveTimeZone(val.timezone)
    if (!tz.ok) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.TIMEZONE_INVALID })
      return z.NEVER
    }
    return { trimmed, timeZone: tz.timeZone }
  })

/** 年度文字 ① 输入校验 */
export const annualNarrativeBodySchema = z.looseObject({
  billId: billIdSchema,
  year: z.unknown().optional().transform((val, ctx): number => {
    const text = val === undefined || val === null ? '' : String(val)
    const num = Number(text)
    if (!/^\d{4}$/.test(text) || !isValidReportYear(num)) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.YEAR_INVALID })
      return z.NEVER
    }
    return num
  }),
  timezone: timezoneSchema(VALIDATION_MSG.TIMEZONE_INVALID)
})

/** 助手问数入参校验（严格保持：billId → userText 非空 → Unicode 长度 ≤2000 → 时区） */
export const chatBodySchema = z
  .looseObject({
    billId: z.unknown().optional(),
    sessionId: optionalIdSchema().transform((v) => v ?? ''),
    timezone: z.unknown().optional(),
    messages: z.unknown().optional()
  })
  .transform((val, ctx) => {
    const billRes = billIdSchema.safeParse(val.billId)
    if (!billRes.success) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.BILL_ID_REQUIRED })
      return z.NEVER
    }
    const messages = Array.isArray(val.messages) ? (val.messages as UIMessage[]) : []
    const userText = extractLastUserText(messages)
    if (!userText) {
      ctx.addIssue({ code: 'custom', message: '请输入问题' })
      return z.NEVER
    }
    if ([...userText].length > MAX_CHAT_TEXT_LENGTH) {
      ctx.addIssue({ code: 'custom', message: `问题不能超过 ${MAX_CHAT_TEXT_LENGTH} 字` })
      return z.NEVER
    }
    const tzRes = timezoneSchema(VALIDATION_MSG.TIMEZONE_INVALID).safeParse(val.timezone)
    if (!tzRes.success) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.TIMEZONE_INVALID })
      return z.NEVER
    }
    return {
      billId: billRes.data,
      sessionId: val.sessionId,
      timeZone: tzRes.data,
      messages,
      userText
    }
  })

/** 助手中止流：保留「账本和会话不能为空」 */
export const chatAbortBodySchema = z.looseObject({
  billId: idSchema('账本和会话不能为空'),
  sessionId: idSchema('账本和会话不能为空')
})

/** 仅校验 billId 的会话/偏好请求 */
export const chatBillIdSchema = z.looseObject({
  billId: billIdSchema
})

/** 会话路径参数 */
export const chatSessionParamsSchema = z.looseObject({
  sessionId: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

/** 偏好更新字段校验（至少提供一项；非法枚举继续透传由 store 静默忽略） */
export const putPreferencesFieldsSchema = z
  .looseObject({
    answerStyle: z.unknown().optional(),
    amountFocus: z.unknown().optional(),
    note: z.unknown().optional()
  })
  .superRefine((val, ctx) => {
    if (val.answerStyle === undefined && val.amountFocus === undefined && val.note === undefined) {
      ctx.addIssue({ code: 'custom', message: '请至少提供一项偏好' })
    }
  })
  .transform((val) => ({
    answerStyle: val.answerStyle as preferenceStore.AnswerStyle | undefined,
    amountFocus: val.amountFocus as preferenceStore.AmountFocus | undefined,
    note: val.note as string | null | undefined
  }))
