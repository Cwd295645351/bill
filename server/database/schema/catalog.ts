import { char, index, integer, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { flag, money, moneyNullable } from './columns'
import { defineTable } from './define-table'

/** 支出类型表。主键是类型编号加账本 */
export const billCostTypes = defineTable(
  'bill_cost_types',
  '支出类型表',
  {
    id: varchar('id', { length: 32 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    nameEn: varchar('name_en', { length: 64 }),
    isDel: flag('is_del'),
    hidden: flag('hidden')
  },
  (table) => [primaryKey({ columns: [table.id, table.billId] })]
)

/** 收入类型表。主键是类型编号加账本 */
export const billIncomeTypes = defineTable(
  'bill_income_types',
  '收入类型表',
  {
    id: varchar('id', { length: 32 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    nameEn: varchar('name_en', { length: 64 }),
    isDel: flag('is_del'),
    hidden: flag('hidden')
  },
  (table) => [primaryKey({ columns: [table.id, table.billId] })]
)

/** 支付方式表。主键是方式编号加账本 */
export const billPayMethods = defineTable(
  'bill_pay_methods',
  '支付方式表',
  {
    id: varchar('id', { length: 32 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    nameEn: varchar('name_en', { length: 64 }),
    isDel: flag('is_del')
  },
  (table) => [primaryKey({ columns: [table.id, table.billId] })]
)

/** 概览规则表 */
export const billOverviewRules = defineTable(
  'bill_overview_rules',
  '概览规则表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    ruleType: varchar('rule_type', { length: 32 }).notNull(),
    enabled: flag('enabled', true),
    unitName: varchar('unit_name', { length: 32 }),
    unitPrice: moneyNullable('unit_price').default(0),
    costTypeId: varchar('cost_type_id', { length: 32 }),
    sort: integer('sort').notNull().default(0),
    isBuiltin: flag('is_builtin'),
    builtinKey: varchar('builtin_key', { length: 64 })
  }
)

/** 概览年度表。同一规则同一年一行 */
export const billOverviewRuleYears = defineTable(
  'bill_overview_rule_years',
  '概览年度表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    ruleId: char('rule_id', { length: 36 }).notNull(),
    year: integer('year').notNull(),
    quantity: money('quantity'),
    belongUserId: char('belong_user_id', { length: 36 })
  },
  (table) => [
    uniqueIndex('idx_rule_year_unique').on(table.ruleId, table.year),
    index('idx_rule_years_bill_year').on(table.billId, table.year)
  ]
)

