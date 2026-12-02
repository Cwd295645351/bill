import { bigint, char, uniqueIndex, varchar } from 'drizzle-orm/mysql-core'
import { flag, money, moneyNullable } from './columns'
import { defineTable } from './define-table'

/** 资产成员表。同一账本同一账号至多一行，账号可空 */
export const members = defineTable(
  'members',
  '资产成员表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    userId: char('user_id', { length: 36 }),
    isDel: flag('is_del')
  },
  (table) => [uniqueIndex('idx_members_bill_user').on(table.billId, table.userId)]
)

/** 资产表 */
export const assets = defineTable(
  'assets',
  '资产表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    name: varchar('name', { length: 128 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    memberId: char('member_id', { length: 36 }).notNull(),
    type: varchar('type', { length: 32 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('CNY'),
    fourMoneyType: varchar('four_money_type', { length: 32 }),
    channel: varchar('channel', { length: 64 }),
    turnaroundCycle: varchar('turnaround_cycle', { length: 16 }).notNull().default('T+0'),
    isDebt: flag('is_debt'),
    latestAmount: money('latest_amount'),
    insuranceCategory: varchar('insurance_category', { length: 32 }),
    annualPremium: moneyNullable('annual_premium'),
    lastUpdatedDate: bigint('last_updated_date', { mode: 'number' }),
    isDel: flag('is_del')
  }
)

/** 盘点表。时间是毫秒 */
export const assetRecords = defineTable(
  'asset_records',
  '盘点表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    assetId: char('asset_id', { length: 36 }).notNull(),
    amount: money('amount'),
    date: bigint('date', { mode: 'number' }).notNull(),
    isDel: flag('is_del')
  }
)

/** 汇率表。主键是账本 */
export const billExchangeRates = defineTable(
  'bill_exchange_rates',
  '汇率表',
  {
    billId: char('bill_id', { length: 36 }).primaryKey(),
    hkdRate: money('hkd_rate'),
    usdRate: money('usd_rate')
  }
)

/** 养老计划表。月份是 YYYY-MM */
export const assetRetirePlans = defineTable(
  'asset_retire_plans',
  '养老计划表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    memberId: char('member_id', { length: 36 }),
    amount: money('amount'),
    startMonth: varchar('start_month', { length: 7 }).notNull(),
    targetMonth: varchar('target_month', { length: 7 })
  }
)
