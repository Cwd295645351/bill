/**
 * 只读工具：区间汇总（与概览同源）。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getBlance } from '../../overview/query-service'
import { resolveRelativeRange, DEFAULT_TZ } from '../relative-range'
import type { ToolBillContext } from './list-transactions'

const BELONG_EN_MAP: Record<string, string> = {
  全部: 'All',
  共同: 'Shared',
  公共: 'Public',
  未指定: 'Unspecified',
  其他: 'Other'
}

const localizeOverviewForEn = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(localizeOverviewForEn)
  if (!value || typeof value !== 'object') return value
  const rec = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(rec)) {
    if ((k === 'belongUserName' || k === 'belongName' || k === 'userName') && typeof v === 'string' && BELONG_EN_MAP[v]) {
      out[k] = BELONG_EN_MAP[v]
    } else if (k === 'name' && typeof v === 'string' && BELONG_EN_MAP[v]) {
      out[k] = BELONG_EN_MAP[v]
    } else if (k === 'name' && typeof rec.nameEn === 'string' && rec.nameEn.trim()) {
      out[k] = rec.nameEn.trim()
    } else {
      out[k] = localizeOverviewForEn(v)
    }
  }
  return out
}

export const createGetOverviewBalanceTool = (ctx: ToolBillContext) =>
  tool({
    description:
      '查询当前账本某时间区间的收支汇总（总消费/总支出/总收入等），口径与概览页一致，只读。问「花了多少」必须用本工具，不得用明细加总代替。总消费已扣类型「基金」。支持上个月、去年、前年、近几个月。',
    inputSchema: z.object({
      relativeRange: z
        .string()
        .describe('查询时间，支持相对时间（今天、昨天、本周、上周、上个月、这个月、今年、去年、前年、近几个月、近3月、近1年）或具体日期（如：12月31日、2026-12-31、去年12月31日）。账本可能含未来日期的记录，务必按用户给的日期如实查询，不要因为日期未到就判定无数据')
    }),
    execute: async (input) => {
      const range = resolveRelativeRange(input.relativeRange, ctx.timeZone || DEFAULT_TZ)
      if (!range) {
        return { ok: false, error: '无法解析时间范围，请说明今天/本周/这个月等' }
      }
      const [err, res] = await getBlance(
        { billId: ctx.billId, beginDate: range.beginDate, endDate: range.endDate },
        ctx.userId
      )
      if (err) return { ok: false, error: err, rangeLabel: range.label }
      return {
        ok: true,
        rangeLabel: range.label,
        beginDate: range.beginDate,
        endDate: range.endDate,
        data: ctx.locale === 'en-US' ? localizeOverviewForEn(res) : res
      }
    }
  })