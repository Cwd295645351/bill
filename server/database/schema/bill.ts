import { char, varchar } from 'drizzle-orm/mysql-core'
import { createdAtMs, flag } from './columns'
import { defineTable } from './define-table'

/** 账本表。最终结构不含已废弃的计划购买次数 */
export const bills = defineTable(
  'bills',
  '账本表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    name: varchar('name', { length: 128 }).notNull(),
    creator: varchar('creator', { length: 36 }).notNull(),
    isDel: flag('is_del'),
    createdAt: createdAtMs()
  }
)

/** 账本成员表 */
export const billUsers = defineTable(
  'bill_users',
  '账本成员表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    userName: varchar('user_name', { length: 64 }).notNull()
  }
)
