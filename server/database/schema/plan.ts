import { char, integer, text, varchar } from 'drizzle-orm/pg-core'
import { flag } from './columns'
import { defineTable } from './define-table'

/** 计划表 */
export const billPlanBuys = defineTable(
  'bill_plan_buys',
  '计划表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    context: text('context').notNull(),
    priority: integer('priority').notNull(),
    isBuy: flag('is_buy'),
    isDel: flag('is_del')
  }
)
