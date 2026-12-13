/**
 * 只读工具：自然年年报指标（与年报页同源）。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getAnnualReport, isValidReportYear } from '../../overview'
import { resolveNaturalYear, DEFAULT_TZ } from '../relative-range'
import type { ToolBillContext } from './list-transactions'

export const createGetAnnualReportTool = (ctx: ToolBillContext) =>
  tool({
    description: '查询当前账本某自然年的年报类汇总指标，口径与年报页一致，禁止另算，只读。',
    inputSchema: z.object({
      yearHint: z.string().optional().describe('如 2025、今年、去年；缺省为今年')
    }),
    execute: async (input) => {
      const year =
        resolveNaturalYear(input.yearHint || '今年', ctx.timeZone || DEFAULT_TZ) ??
        new Date().getFullYear()
      if (!isValidReportYear(year)) {
        return { ok: false, error: '年份不合法' }
      }
      const [err, res] = await getAnnualReport(
        { billId: ctx.billId, year, timezone: ctx.timeZone || DEFAULT_TZ },
        ctx.userId
      )
      if (err) return { ok: false, error: err, year }
      // 只回传摘要字段，避免整包过大
      const report = res as unknown as Record<string, unknown>
      return {
        ok: true,
        year,
        data: {
          year: report.year,
          totalExpense: report.totalExpense,
          totalConsumption: report.totalConsumption,
          totalIncome: report.totalIncome,
          rawKeys: Object.keys(report).slice(0, 40)
        },
        snapshot: {
          year: report.year,
          totalExpense: report.totalExpense,
          totalConsumption: report.totalConsumption,
          totalIncome: report.totalIncome
        }
      }
    }
  })
