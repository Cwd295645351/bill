/**
 * 只读工具：流水明细。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getList } from '../../transaction/query-service'
import { resolveRelativeRange, DEFAULT_TZ } from '../relative-range'

export type ToolBillContext = {
  billId: string
  userId: string
  timeZone: string
}

/** 时间戳 → 账本时区的 YYYY-MM-DD；直接把毫秒数交给模型会诱发换算错误 */
const formatDay = (value: unknown, timeZone: string) => {
  const ts = typeof value === 'string' ? Number(value) : value
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return value
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(ts))
  } catch {
    return value
  }
}

/** 截断工具观察，避免过长正文 */
const scrubObservation = (data: unknown, timeZone: string, maxItems = 30) => {
  if (!data || typeof data !== 'object') return data
  const row = data as { total?: number; datas?: unknown[] }
  const datas = Array.isArray(row.datas) ? row.datas.slice(0, maxItems) : []
  return {
    total: row.total ?? datas.length,
    truncated: Array.isArray(row.datas) && row.datas.length > maxItems,
    items: datas.map((item) => {
      const r = item as Record<string, unknown>
      return {
        id: r.id,
        type: r.type,
        money: r.money,
        date: formatDay(r.date, timeZone),
        remark: r.remark,
        costTypeName: r.costTypeName,
        incomesTypeName: r.incomesTypeName,
        belongUserName: r.belongUserName
      }
    })
  }
}

export const createListTransactionsTool = (ctx: ToolBillContext) =>
  tool({
    description: '查询当前账本流水明细（只读）。可按相对时间、分类名关键字筛选。金额以返回结果为准。',
    inputSchema: z.object({
      relativeRange: z
        .string()
        .optional()
        .describe('查询时间，支持相对时间（今天、昨天、本周、上周、这个月、今年、近3月）或具体日期（如：12月31日、2026-12-31、去年12月31日）。账本可能含未来日期的记录，务必按用户给的日期如实查询，不要因为日期未到就判定无数据'),
      type: z.enum(['expense', 'income', 'all']).optional().describe('收支筛选'),
      remarkKeyword: z.string().optional().describe('备注关键字'),
      pageSize: z.number().int().min(1).max(50).optional()
    }),
    execute: async (input) => {
      const range = input.relativeRange
        ? resolveRelativeRange(input.relativeRange, ctx.timeZone || DEFAULT_TZ)
        : null
      const typeNum = input.type === 'expense' ? 1 : input.type === 'income' ? 2 : undefined
      const [err, res] = await getList(
        {
          billId: ctx.billId,
          viewerUserId: ctx.userId,
          beginDate: range?.beginDate ?? null,
          endDate: range?.endDate ?? null,
          type: typeNum,
          remark: input.remarkKeyword,
          pageIndex: 0,
          pageSize: input.pageSize ?? 30
        },
        { proto: 'https', host: '' }
      )
      if (err) return { ok: false, error: err, rangeLabel: range?.label ?? null }
      return {
        ok: true,
        rangeLabel: range?.label ?? null,
        beginDate: range?.beginDate ?? null,
        endDate: range?.endDate ?? null,
        data: scrubObservation(res, ctx.timeZone || DEFAULT_TZ)
      }
    }
  })
