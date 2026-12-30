/**
 * 只读工具：自然年年报指标（与年报页同源）。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getAnnualReport, isValidReportYear } from '../../overview'
import { resolveNaturalYear, DEFAULT_TZ } from '../relative-range'
import type { ToolBillContext } from './list-transactions'

const TOP = 12

export const createGetAnnualReportTool = (ctx: ToolBillContext) =>
  tool({
    description:
      '查询当前账本某自然年的年报结构（总量、同比、分类、成员负担、各月、洞察），口径与电脑端年度回顾页一致，禁止另算或用少量明细拼凑，只读。',
    inputSchema: z.object({
      yearHint: z.string().optional().describe('如 2025、今年、去年、前年；缺省为今年')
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
        ctx.userId,
        ctx.locale || 'zh-CN'
      )
      if (err || !res) return { ok: false, error: err || '查询失败', year }
      const isEn = ctx.locale === 'en-US'
      const categoriesAll = res.categories || []
      const membersAll = res.members || []
      const categories = categoriesAll.slice(0, TOP).map((c) => ({
        name: isEn ? (c.nameEn || c.name) : c.name,
        money: c.money,
        share: c.share,
        invest: c.invest
      }))
      const members = membersAll.slice(0, TOP).map((m) => ({
        name: m.name,
        income: m.income,
        paid: m.paid,
        borne: m.borne,
        net: m.net
      }))
      return {
        ok: true,
        year,
        data: {
          year: res.year,
          totalExpense: res.totalExpense,
          totalConsumption: res.totalConsumption,
          totalIncome: res.totalIncome,
          investCost: res.investCost,
          surplus: res.surplus,
          yoy: res.yoy,
          categories,
          categoriesTruncated: categoriesAll.length > TOP,
          members,
          membersTruncated: membersAll.length > TOP,
          months: res.months || [],
          insights: (res.insights || []).map((item) => item.text)
        }
      }
    }
  })

