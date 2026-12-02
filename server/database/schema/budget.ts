import { char, integer, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { money } from './columns'
import { defineTable } from './define-table'

/** 年度预算表。同一账本同一年一行，年份是整数 */
export const billBudgets = defineTable(
  'bill_budgets',
  '年度预算表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    date: integer('date').notNull(),
    totalBudget: money('total_budget'),
    currCost: money('curr_cost')
  },
  (table) => [uniqueIndex('idx_bill_budgets_bill_date_unique').on(table.billId, table.date)]
)

/** 预算明细表。同一年度同一支出类型一行 */
export const billBudgetDetails = defineTable(
  'bill_budget_details',
  '预算明细表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    budgetId: char('budget_id', { length: 36 }).notNull(),
    costTypeId: varchar('cost_type_id', { length: 32 }).notNull(),
    costTypeName: varchar('cost_type_name', { length: 64 }).notNull(),
    budget: money('budget'),
    cost: money('cost')
  },
  (table) => [uniqueIndex('idx_bill_budget_details_budget_type_unique').on(table.budgetId, table.costTypeId)]
)
