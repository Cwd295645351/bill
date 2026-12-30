/**
 * 只读工具：分账建议（非累计收入口径）。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getSettlement } from '../../overview/settlement-route'
import { resolveRelativeRange, DEFAULT_TZ } from '../relative-range'
import type { ToolBillContext } from './list-transactions'

export const createGetSettlementTool = (ctx: ToolBillContext) =>
  tool({
    description:
      '查询当前账本某区间的分账建议（谁该转给谁），口径与概览页默认有效收入分摊一致，只读。回答必须标明「建议，以概览页为准」，不得改账。',
    inputSchema: z.object({
      relativeRange: z
        .string()
        .optional()
        .describe('查询时间；缺省这个月。支持上个月、今年、近几个月等')
    }),
    execute: async (input) => {
      const range = resolveRelativeRange(input.relativeRange || '这个月', ctx.timeZone || DEFAULT_TZ)
      if (!range) {
        return { ok: false, error: '无法解析时间范围，请说明这个月/上个月等' }
      }
      const [err, res] = await getSettlement(
        {
          billId: ctx.billId,
          beginDate: range.beginDate,
          endDate: range.endDate,
          cumulativeIncome: false
        },
        ctx.userId
      )
      if (err || !res) return { ok: false, error: err || '查询失败', rangeLabel: range.label }
      const transfers = (res.transfers || []).map((t) => ({
        fromName: t.fromName,
        toName: t.toName,
        amount: t.amount
      }))
      const memberNets = (res.members || []).map((m) => ({
        name: m.name,
        net: m.net
      }))
      return {
        ok: true,
        rangeLabel: range.label,
        beginDate: range.beginDate,
        endDate: range.endDate,
        transfers,
        lines: res.lines || [],
        memberNets
      }
    }
  })
