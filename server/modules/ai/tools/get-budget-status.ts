/**
 * 只读工具：预算进度。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getList } from '../../budget/service'
import { resolveNaturalYear, DEFAULT_TZ } from '../relative-range'
import type { ToolBillContext } from './list-transactions'

export const createGetBudgetStatusTool = (ctx: ToolBillContext) =>
  tool({
    description: '查询当前账本某年预算与实际进度，口径与预算页一致，只读。',
    inputSchema: z.object({
      yearHint: z.string().optional().describe('如 2025、今年；缺省为今年')
    }),
    execute: async (input) => {
      const year =
        resolveNaturalYear(input.yearHint || '今年', ctx.timeZone || DEFAULT_TZ) ??
        new Date().getFullYear()
      const [err, res] = await getList({
        billId: ctx.billId,
        userId: ctx.userId,
        date: year
      })
      if (err) return { ok: false, error: err, year }
      return { ok: true, year, data: res }
    }
  })
