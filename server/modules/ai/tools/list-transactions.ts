/**
 * 只读工具：流水明细。合计与记账页同样筛选（问支出含类型「基金」）。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getList, sumListMoney } from '../../transaction/query-service'
import { resolveRelativeRange, DEFAULT_TZ } from '../relative-range'
import { loadVisibleCatalog, matchBelongName, matchByName } from './match-catalog'
import { listKindToType, type ListKind } from './list-sum'
import type { Locale } from '../../../http/locale'

export type ToolBillContext = {
  billId: string
  userId: string
  timeZone: string
  locale?: Locale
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

const DEFAULT_PAGE = 30
const MAX_PAGE = 50

/** 截断工具观察，避免过长正文；合计不在此用列出条加总 */
const scrubItems = (data: unknown, timeZone: string, maxItems: number, locale: Locale = 'zh-CN') => {
  if (!data || typeof data !== 'object') return []
  const row = data as { datas?: unknown[] }
  const datas = Array.isArray(row.datas) ? row.datas.slice(0, maxItems) : []
  const isEn = locale === 'en-US'
  return datas.map((item) => {
    const r = item as Record<string, unknown>
    return {
      id: r.id,
      type: r.type,
      money: r.money,
      date: formatDay(r.date, timeZone),
      remark: r.remark,
      costTypeName: isEn ? (r.costTypeNameEn || r.costTypeName) : r.costTypeName,
      incomesTypeName: isEn ? (r.incomesTypeNameEn || r.incomesTypeName) : r.incomesTypeName,
      belongUserName: isEn && r.belongUserName === '全部' ? 'All' : r.belongUserName
    }
  })
}

export const createListTransactionsTool = (ctx: ToolBillContext) =>
  tool({
    description:
      '查询当前账本流水明细（只读）。可按相对时间、支出/收入类型名、归属人、金额阈值筛选。问支出与记账页「支出」一致（含类型「基金」）；问收入仅收入；未点明种类则列出全部可见流水。金额以返回的 total/sumMoney 为准，禁止把列出各条相加当作合计。花了多少请改用 get_overview_balance。问一包单价时：「N包M箱」= 每箱 N 包 × M 箱，总包数 N×M，单价 = money÷总包数；「抽」不是金额除数。不要声称账本没有单价就拒绝换算。',
    inputSchema: z.object({
      relativeRange: z
        .string()
        .optional()
        .describe(
          '查询时间，支持相对时间（今天、昨天、本周、上周、上个月、这个月、今年、去年、前年、近几个月、近3月）或具体日期（如：12月31日、2026-12-31、去年12月31日）。账本可能含未来日期的记录，务必按用户给的日期如实查询'
        ),
      type: z.enum(['expense', 'income', 'all']).optional().describe('收支筛选；缺省 all 表示未点明种类'),
      costTypeName: z.string().optional().describe('支出类型名，如餐饮、基金'),
      incomesTypeName: z.string().optional().describe('收入类型名'),
      belongName: z.string().optional().describe('归属人姓名；「我」表示当前登录用户'),
      minMoney: z.number().optional().describe('金额阈值，默认大于等于该金额'),
      remarkKeyword: z.string().optional().describe('备注关键字'),
      pageSize: z.number().int().min(1).max(50).optional()
    }),
    execute: async (input) => {
      const range = input.relativeRange
        ? resolveRelativeRange(input.relativeRange, ctx.timeZone || DEFAULT_TZ)
        : null
      const kind = (input.type || 'all') as ListKind
      const typeNum = listKindToType(kind)
      const pageSize = Math.min(MAX_PAGE, Math.max(1, input.pageSize ?? DEFAULT_PAGE))

      const catalog = await loadVisibleCatalog(ctx.billId)
      let costTypeId: string | undefined
      let incomesTypeId: string | undefined
      let belongUserId: string | undefined

      if (input.costTypeName) {
        const hit = matchByName(catalog.costTypes, input.costTypeName)
        if (!hit.ok) {
          return { ok: false, reason: hit.reason, candidates: hit.candidates, rangeLabel: range?.label ?? null }
        }
        costTypeId = hit.hit.id
      }
      if (input.incomesTypeName) {
        const hit = matchByName(catalog.incomesTypes, input.incomesTypeName)
        if (!hit.ok) {
          return { ok: false, reason: hit.reason, candidates: hit.candidates, rangeLabel: range?.label ?? null }
        }
        incomesTypeId = hit.hit.id
      }
      if (input.belongName) {
        const hit = matchBelongName(catalog.members, input.belongName, ctx.userId)
        if (!hit.ok) {
          return { ok: false, reason: hit.reason, candidates: hit.candidates, rangeLabel: range?.label ?? null }
        }
        belongUserId = hit.hit.id
      }

      const filter = {
        billId: ctx.billId,
        viewerUserId: ctx.userId,
        beginDate: range?.beginDate ?? null,
        endDate: range?.endDate ?? null,
        type: typeNum,
        costTypeId,
        incomesTypeId,
        belongUserIds: belongUserId ? [belongUserId] : undefined,
        rangeMoney: input.minMoney,
        condition: input.minMoney != null ? 'gte' : undefined,
        remark: input.remarkKeyword,
        pageIndex: 0,
        pageSize
      }

      const [err, res] = await getList(filter, { proto: 'https', host: '' })
      if (err) return { ok: false, error: err, rangeLabel: range?.label ?? null }
      const [sumErr, sumMoney] = await sumListMoney(filter)
      if (sumErr) return { ok: false, error: sumErr, rangeLabel: range?.label ?? null }

      const total = Number((res as { total?: number })?.total ?? 0)
      const items = scrubItems(res, ctx.timeZone || DEFAULT_TZ, pageSize, ctx.locale || 'zh-CN')
      return {
        ok: true,
        rangeLabel: range?.label ?? null,
        beginDate: range?.beginDate ?? null,
        endDate: range?.endDate ?? null,
        type: kind,
        costTypeId: costTypeId ?? null,
        incomesTypeId: incomesTypeId ?? null,
        belongUserId: belongUserId ?? null,
        data: {
          total,
          sumMoney,
          truncated: items.length < total,
          items
        }
      }
    }
  })

