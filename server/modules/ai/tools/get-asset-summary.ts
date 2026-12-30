/**
 * 只读工具：家庭资产总览 + 四笔钱摘要。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getAssetOverview, getFourMoneySummary } from '../../asset/statistics-service'
import type { ToolBillContext } from './list-transactions'

const FOUR_KEYS = ['living', 'steady', 'longterm', 'insurance'] as const

export const createGetAssetSummaryTool = (ctx: ToolBillContext) =>
  tool({
    description:
      '查询当前账本家庭资产总览（净资产、总资产、总负债）与四笔钱摘要，口径与资产页一致，只读。不返回每笔资产明细，不得登记或改资产。',
    inputSchema: z.object({}),
    execute: async () => {
      const [overviewErr, overview] = await getAssetOverview({ billId: ctx.billId })
      if (overviewErr || !overview) return { ok: false, error: overviewErr || '查询失败' }
      const [fourErr, four] = await getFourMoneySummary({ billId: ctx.billId })
      if (fourErr || !four) return { ok: false, error: fourErr || '查询失败' }
      const fourMoney = FOUR_KEYS.map((key) => ({
        key,
        name: four[key]?.name || key,
        amount: Number(four[key]?.amount) || 0
      }))
      return {
        ok: true,
        netWorth: overview.netAmount,
        totalAssets: overview.assetAmount,
        totalLiabilities: overview.debtAmount,
        fourMoney
      }
    }
  })
