import type { AiErrorCategory } from '../../utils/ai'
import { AiClientError, chatCompletions, DEFAULT_TIMEOUT_MS, messageFor } from '../../utils/ai'
import { resolveTimeZone } from '../../utils/timezone'
import type { ParseDraftItem } from './types'

/**
 * 解析批量解析使用的 IANA 时区。
 * 空值回落到东八区；非法时区返回失败，由路由按输入错误拒绝。
 * 校验逻辑已抽到公共工具，这里保留原名对外导出。
 */
const resolveParseTimeZone = resolveTimeZone

/** 按指定时区取当天日期，格式 YYYY-MM-DD */
const getCurrentDate = (timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

/** 判断是否为真实存在的 YYYY-MM-DD 日期 */
const isValidDate = (value: unknown) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** 从模型回复中提取 JSON 数组 */
const parseModelResponse = (content: unknown) => {
  const normalized = String(content || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
  const parsed = JSON.parse(normalized)
  if (!Array.isArray(parsed)) {
    throw new Error('模型未返回 JSON 数组')
  }
  return parsed
}

type TypeItem = { id?: string | number; name?: string }

/** 按编号或名称在未隐藏名单里找类型。对不上时返回空 */
const matchType = (list: TypeItem[], id: unknown, name: unknown) => {
  const idText = id == null ? '' : String(id).trim()
  if (idText) {
    const byId = list.find((item) => String(item.id) === idText)
    if (byId) return { id: String(byId.id), name: String(byId.name || '') }
  }
  const nameText = typeof name === 'string' ? name.trim() : ''
  if (nameText) {
    const byName = list.find((item) => String(item.name || '').trim() === nameText)
    if (byName) return { id: String(byName.id), name: String(byName.name || '') }
  }
  return { id: '', name: '' }
}

type BatchRawItem = {
  index?: number | string
  type?: number | string
  costTypeId?: string | number
  costTypeName?: string
  incomesTypeId?: string | number
  incomesTypeName?: string
  money?: number | string
  date?: unknown
}

/** 校验并收敛模型输出，避免返回未定义的类型 */
const normalizeParsedResults = (
  parsed: BatchRawItem[],
  lines: string[],
  costTypes: TypeItem[],
  incomeTypes: TypeItem[]
) => {
  const resultMap = new Map<
    number,
    {
      index: number
      type: 1 | 2
      costTypeId: string
      costTypeName: string
      incomesTypeId: string
      incomesTypeName: string
      money: number
      date: string
    }
  >()

  parsed.forEach((item) => {
    const index = Number(item?.index)
    if (!Number.isInteger(index) || index < 1 || index > lines.length || resultMap.has(index)) {
      return
    }

    const inferredIncome = !item?.type && (item?.incomesTypeId || item?.incomesTypeName)
    const type: 1 | 2 = Number(item?.type) === 2 || inferredIncome ? 2 : 1
    const money = Number(item.money)
    const date = isValidDate(item.date) ? item.date : ''
    if (type === 2) {
      const matched = matchType(incomeTypes, item.incomesTypeId, item.incomesTypeName)
      resultMap.set(index, {
        index,
        type,
        costTypeId: '',
        costTypeName: '',
        incomesTypeId: matched.id,
        incomesTypeName: matched.name,
        money: Number.isFinite(money) ? money : 0,
        date: typeof date === 'string' ? date : ''
      })
      return
    }
    const matched = matchType(costTypes, item.costTypeId, item.costTypeName)
    resultMap.set(index, {
      index,
      type: 1,
      costTypeId: matched.id,
      costTypeName: matched.name,
      incomesTypeId: '',
      incomesTypeName: '',
      money: Number.isFinite(money) ? money : 0,
      date: typeof date === 'string' ? date : ''
    })
  })

  return Array.from(resultMap.values()).sort((a, b) => a.index - b.index)
}

/** 构造批量收支解析提示词 */
const buildBatchPrompt = (lines: string[], costTypes: TypeItem[], incomeTypes: TypeItem[], timeZone: string) => {
  const numberedLines = lines.map((line, index) => `${index + 1}. ${line}`).join('\n')
  return `
有多条记账内容如下，每行开头的数字是 index。一行可以是支出，也可以是收入：
${numberedLines}

请严格按以下 JSON 数组格式输出，每条输入对应一个对象：
[
  {
    "index": 1,
    "type": 1,
    "costTypeId": "支出类型id",
    "costTypeName": "支出类型名称",
    "incomesTypeId": "",
    "incomesTypeName": "",
    "money": 0,
    "date": "YYYY-MM-DD"
  }
]

## 解析规则：
1. 所有内容都从对应行文本中获取，index 必须与行首编号一致。
2. type 为 1 表示支出，2 表示收入。工资、到账、报销入账等按收入。
3. 支出行从以下支出类型中选择最匹配的一项，收入侧留空：
${JSON.stringify(costTypes)}
4. 收入行从以下收入类型中选择最匹配的一项，支出侧留空：
${JSON.stringify(incomeTypes)}
5. 金额从每行文本末尾获取，并输出数字。
6. 日期使用 YYYY-MM-DD 格式。当前日期是 ${getCurrentDate(timeZone)}（时区 ${timeZone}），日期缺少年份或月份时据此补全。
7. 无法确定的字段使用空字符串，不得编造类型。
---
只输出 JSON 数组，不要添加解释、Markdown 标记或其他内容。
`.trim()
}

type ParseBatchSuccess = {
  ok: true
  data: {
    index: number
    type: 1 | 2
    costTypeId: string
    costTypeName: string
    incomesTypeId: string
    incomesTypeName: string
    money: number
    date: string
  }[]
  usage: unknown
  errorCategory: 'none'
  upstreamRequested: true
}

type ParseBatchFailure = {
  ok: false
  message: string
  usage: unknown
  errorCategory: AiErrorCategory
  upstreamRequested: boolean
}

type ParseBatchOutcome = ParseBatchSuccess | ParseBatchFailure

/**
 * 经统一 AiClient 调用上游批量解析支出记录。
 * 调用方须已完成未配置检测与日额度占用；本函数假定将请求上游。
 */
const parseBatch = async (
  lines: string[],
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
): Promise<ParseBatchOutcome> => {
  try {
    const { content, usage } = await chatCompletions({
      messages: [{ role: 'user', content: buildBatchPrompt(lines, costTypes, incomeTypes, timeZone) }],
      timeoutMs: DEFAULT_TIMEOUT_MS
    })
    const parsed = parseModelResponse(content)
    return {
      ok: true,
      data: normalizeParsedResults(parsed, lines, costTypes, incomeTypes),
      usage,
      errorCategory: 'none',
      upstreamRequested: true
    }
  } catch (err: unknown) {
    if (err instanceof AiClientError) {
      return {
        ok: false,
        message: err.message,
        usage: null,
        errorCategory: err.category,
        upstreamRequested: err.category !== 'not_configured'
      }
    }
    console.error('批量 AI 解析失败：', err instanceof Error ? err.message : err)
    return {
      ok: false,
      message: messageFor('upstream_invalid'),
      usage: null,
      errorCategory: 'upstream_invalid',
      upstreamRequested: true
    }
  }
}

/** 一句话最多拆出的草稿条数 */
const MAX_PARSE_ONE_ITEMS = 20

type ParseOneSuccess = {
  ok: true
  data: ParseDraftItem[]
  usage: unknown
  errorCategory: 'none'
  upstreamRequested: true
}

type ParseOneFailure = {
  ok: false
  message: string
  usage: unknown
  errorCategory: AiErrorCategory
  upstreamRequested: boolean
}

type ParseOneOutcome = ParseOneSuccess | ParseOneFailure

/** 从模型回复中提取 JSON。数组原样返回；单个对象收成一项 */
const parseOneModelResponse = (content: unknown) => {
  const normalized = String(content || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
  const parsed = JSON.parse(normalized)
  if (Array.isArray(parsed)) return parsed
  if (parsed && typeof parsed === 'object') return [parsed]
  throw new Error('模型未返回 JSON 数组')
}

/** 构造一句话解析提示词。日期由模型按提示词给出，服务端只校验格式 */
const buildParseOnePrompt = (
  text: string,
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
) => {
  const today = getCurrentDate(timeZone)
  return `
请把下面这一段记账描述按语义拆成一条或多条草稿。一句里可以同时有支出和收入。
原文：
${text}

请严格按以下 JSON 数组格式输出：
[
  {
    "type": 1,
    "costTypeId": "支出类型id",
    "costTypeName": "支出类型名称",
    "incomesTypeId": "",
    "incomesTypeName": "",
    "money": 0,
    "date": "YYYY-MM-DD",
    "remark": "对应原句或片段"
  }
]

## 解析规则：
1. type 为 1 表示支出，2 表示收入。
2. 支出从以下支出类型中选择最匹配的一项，收入侧留空：
${JSON.stringify(costTypes)}
3. 收入从以下收入类型中选择最匹配的一项，支出侧留空：
${JSON.stringify(incomeTypes)}
4. 金额只取该条自己的数字，不要把其他条的金额加总或挪用。无法确定时用 0。
5. 每条草稿单独判断日期，date 必须是 YYYY-MM-DD，不得留空。当前日期是 ${today}（时区 ${timeZone}）。
6. 该条自己写了日期时用该条日期。例如 12.6、12月6日、12-06 表示今年 12 月 6 日；今天、今日用当前日期；昨天、昨日用当前日期的前一天；前天用当前日期的前两天；上周五、本周三这类相对星期按当前日期换算。只写了月日、没有年份时，年份用当前日期的今年。
7. 该条自己没写日期时：如果整段原文开头写了日期，用整段开头的日期；否则用当前日期。
8. 后一条已经写了「今天」或其他日期时，必须用后一条自己的日期，不得把前一条的日期套过来。例如「12.6午餐40，今天打车30」应拆成两条：第一条 date 为今年 12 月 6 日、金额 40；第二条 date 为当前日期、金额 30。
9. remark 用对应原句或片段。不要编造归属人，不要输出把握度。
10. 无法确定的类型使用空字符串，不得编造类型。
11. 最多输出 20 条。
---
只输出 JSON 数组，不要添加解释、Markdown 标记或其他内容。
`.trim()
}

/** 收敛一句话草稿：类型走白名单；日期采用模型结果，格式不合法时回落当天 */
const normalizeParseOneItems = (
  parsed: Array<Record<string, unknown>>,
  text: string,
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
): ParseDraftItem[] => {
  const today = getCurrentDate(timeZone)
  const usable = parsed.filter((raw) => raw && typeof raw === 'object').slice(0, MAX_PARSE_ONE_ITEMS)
  const items: ParseDraftItem[] = []
  usable.forEach((raw) => {
    const inferredIncome = raw.type == null && (raw.incomesTypeId || raw.incomesTypeName)
    const type: 1 | 2 = Number(raw.type) === 2 || inferredIncome ? 2 : 1
    const money = Number(raw.money)
    const remarkRaw = typeof raw.remark === 'string' ? raw.remark.trim() : ''
    const remark = remarkRaw || text
    const date = isValidDate(raw.date) ? String(raw.date) : today
    if (type === 2) {
      const matched = matchType(incomeTypes, raw.incomesTypeId, raw.incomesTypeName)
      items.push({
        type,
        costTypeId: '',
        costTypeName: '',
        incomesTypeId: matched.id,
        incomesTypeName: matched.name,
        money: Number.isFinite(money) ? money : 0,
        date,
        remark
      })
      return
    }
    const matched = matchType(costTypes, raw.costTypeId, raw.costTypeName)
    items.push({
      type: 1,
      costTypeId: matched.id,
      costTypeName: matched.name,
      incomesTypeId: '',
      incomesTypeName: '',
      money: Number.isFinite(money) ? money : 0,
      date,
      remark
    })
  })
  return items
}

/**
 * 经统一 AiClient 调用上游做一句话解析。
 * 调用方须已完成未配置检测与日额度占用；本函数假定将请求上游。
 */
const parseOne = async (
  text: string,
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
): Promise<ParseOneOutcome> => {
  try {
    const { content, usage } = await chatCompletions({
      messages: [{ role: 'user', content: buildParseOnePrompt(text, costTypes, incomeTypes, timeZone) }],
      timeoutMs: DEFAULT_TIMEOUT_MS
    })
    const parsed = parseOneModelResponse(content)
    const items = normalizeParseOneItems(parsed, text, costTypes, incomeTypes, timeZone)
    if (!items.length) {
      return {
        ok: false,
        message: messageFor('upstream_invalid'),
        usage,
        errorCategory: 'upstream_invalid',
        upstreamRequested: true
      }
    }
    return {
      ok: true,
      data: items,
      usage,
      errorCategory: 'none',
      upstreamRequested: true
    }
  } catch (err: unknown) {
    if (err instanceof AiClientError) {
      return {
        ok: false,
        message: err.message,
        usage: null,
        errorCategory: err.category,
        upstreamRequested: err.category !== 'not_configured'
      }
    }
    console.error('一句话 AI 解析失败：', err instanceof Error ? err.message : err)
    return {
      ok: false,
      message: messageFor('upstream_invalid'),
      usage: null,
      errorCategory: 'upstream_invalid',
      upstreamRequested: true
    }
  }
}

/** 账单列表 OCR 文本结构化提示词（忽略汇总/划线价/顶栏） */
const buildBillListPrompt = (
  ocrText: string,
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
) => {
  const today = getCurrentDate(timeZone)
  return `
请把下面这段「账单列表截图」经 OCR 得到的文字，整理成记账草稿数组。
文字可能来自一张或多张截图按阅读顺序拼接；请抽出每一笔明细行，忽略月汇总、划线价、顶栏控件、余额、筛选栏等非明细。

OCR 文本：
${ocrText}

请严格按以下 JSON 数组格式输出：
[
  {
    "type": 1,
    "costTypeId": "支出类型id",
    "costTypeName": "支出类型名称",
    "incomesTypeId": "",
    "incomesTypeName": "",
    "money": 0,
    "date": "YYYY-MM-DD",
    "remark": "对应行摘要"
  }
]

## 解析规则：
1. type 为 1 表示支出，2 表示收入。
2. 支出从以下支出类型中选择最匹配的一项，收入侧留空：
${JSON.stringify(costTypes)}
3. 收入从以下收入类型中选择最匹配的一项，支出侧留空：
${JSON.stringify(incomeTypes)}
4. 金额只取该条自己的数字。无法确定时用 0。
5. 每条草稿的 date 必须是 YYYY-MM-DD，不得留空。当前日期是 ${today}（时区 ${timeZone}）。只写了月日时年份用今年。
6. remark 用对应行摘要（商家名/说明），不要编造归属人，不要输出把握度。
7. 无法确定的类型使用空字符串，不得编造类型。
8. 有多少条合法明细就输出多少条，不要人为截断条数。
---
只输出 JSON 数组，不要添加解释、Markdown 标记或其他内容。
`.trim()
}

/** 收敛账单列表草稿：与 parse-one 同源字段规则，但**不截断条数** */
const normalizeBillListItems = (
  parsed: Array<Record<string, unknown>>,
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
): ParseDraftItem[] => {
  const today = getCurrentDate(timeZone)
  const usable = parsed.filter((raw) => raw && typeof raw === 'object')
  const items: ParseDraftItem[] = []
  usable.forEach((raw) => {
    const inferredIncome = raw.type == null && (raw.incomesTypeId || raw.incomesTypeName)
    const type: 1 | 2 = Number(raw.type) === 2 || inferredIncome ? 2 : 1
    const money = Number(raw.money)
    const remarkRaw = typeof raw.remark === 'string' ? raw.remark.trim() : ''
    const remark = remarkRaw || ''
    const date = isValidDate(raw.date) ? String(raw.date) : today
    if (type === 2) {
      const matched = matchType(incomeTypes, raw.incomesTypeId, raw.incomesTypeName)
      items.push({
        type,
        costTypeId: '',
        costTypeName: '',
        incomesTypeId: matched.id,
        incomesTypeName: matched.name,
        money: Number.isFinite(money) ? money : 0,
        date,
        remark
      })
      return
    }
    const matched = matchType(costTypes, raw.costTypeId, raw.costTypeName)
    items.push({
      type: 1,
      costTypeId: matched.id,
      costTypeName: matched.name,
      incomesTypeId: '',
      incomesTypeName: '',
      money: Number.isFinite(money) ? money : 0,
      date,
      remark
    })
  })
  return items
}

/**
 * 对 OCR 拼接全文做账单列表结构化。
 * 调用方须已完成未配置检测与日额度占用；本函数假定将请求上游。
 * 与 parse-one 差异：不做 20 条截断。
 */
const parseBillListText = async (
  ocrText: string,
  costTypes: TypeItem[],
  incomeTypes: TypeItem[],
  timeZone: string
): Promise<ParseOneOutcome> => {
  try {
    const { content, usage } = await chatCompletions({
      messages: [{ role: 'user', content: buildBillListPrompt(ocrText, costTypes, incomeTypes, timeZone) }],
      timeoutMs: DEFAULT_TIMEOUT_MS
    })
    const parsed = parseOneModelResponse(content)
    const items = normalizeBillListItems(parsed, costTypes, incomeTypes, timeZone)
    if (!items.length) {
      return {
        ok: false,
        message: messageFor('upstream_invalid'),
        usage,
        errorCategory: 'upstream_invalid',
        upstreamRequested: true
      }
    }
    return {
      ok: true,
      data: items,
      usage,
      errorCategory: 'none',
      upstreamRequested: true
    }
  } catch (err: unknown) {
    if (err instanceof AiClientError) {
      return {
        ok: false,
        message: err.message,
        usage: null,
        errorCategory: err.category,
        upstreamRequested: err.category !== 'not_configured'
      }
    }
    console.error('账单列表 AI 解析失败：', err instanceof Error ? err.message : err)
    return {
      ok: false,
      message: messageFor('upstream_invalid'),
      usage: null,
      errorCategory: 'upstream_invalid',
      upstreamRequested: true
    }
  }
}

export type { ParseBatchOutcome, ParseOneOutcome }
export { parseBatch, parseOne, parseBillListText, resolveParseTimeZone }
