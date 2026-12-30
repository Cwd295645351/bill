/**
 * 只读工具：未完成计划。
 */
import { tool } from 'ai'
import { z } from 'zod'
import { getList } from '../../plan/service'
import type { ToolBillContext } from './list-transactions'

export const createGetOpenPlansTool = (ctx: ToolBillContext) =>
  tool({
    description:
      '查询当前账本未完成计划的标题与优先级，口径与计划页一致，只读。不得改计划状态或新增计划。',
    inputSchema: z.object({}),
    execute: async () => {
      const [err, res] = await getList({ userId: ctx.userId, billId: ctx.billId })
      if (err || !res) return { ok: false, error: err || '查询失败' }
      const items = (res.details || []).map((item) => ({
        title: item.title,
        priority: item.priority
      }))
      return {
        ok: true,
        count: res.count,
        items
      }
    }
  })
