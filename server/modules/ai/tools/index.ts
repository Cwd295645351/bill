/**
 * 只读工具注册表。
 */
import type { ToolBillContext } from './list-transactions'
import { createListTransactionsTool } from './list-transactions'
import { createGetOverviewBalanceTool } from './get-overview-balance'
import { createGetAnnualReportTool } from './get-annual-report'
import { createGetBudgetStatusTool } from './get-budget-status'
import { createGetSettlementTool } from './get-settlement'
import { createGetAssetSummaryTool } from './get-asset-summary'
import { createGetOpenPlansTool } from './get-open-plans'

export const createReadonlyTools = (ctx: ToolBillContext) => ({
  list_transactions: createListTransactionsTool(ctx),
  get_overview_balance: createGetOverviewBalanceTool(ctx),
  get_annual_report: createGetAnnualReportTool(ctx),
  get_budget_status: createGetBudgetStatusTool(ctx),
  get_settlement: createGetSettlementTool(ctx),
  get_asset_summary: createGetAssetSummaryTool(ctx),
  get_open_plans: createGetOpenPlansTool(ctx)
})

export type { ToolBillContext }
