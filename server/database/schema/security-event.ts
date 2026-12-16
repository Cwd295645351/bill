import { char, index, varchar } from 'drizzle-orm/pg-core'
import { createdAtMs } from './columns'
import { defineTable } from './define-table'

/** 安全事件表 */
export const securityEvents = defineTable(
  'security_events',
  '安全事件表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    createdAt: createdAtMs(),
    action: varchar('action', { length: 32 }).notNull(),
    outcome: varchar('outcome', { length: 16 }).notNull(),
    loginName: varchar('login_name', { length: 64 }),
    userId: char('user_id', { length: 36 }),
    channel: varchar('channel', { length: 16 }).notNull(),
    source: varchar('source', { length: 128 }).notNull(),
    detail: varchar('detail', { length: 128 })
  },
  (table) => [
    index('idx_security_events_created_at').on(table.createdAt),
    index('idx_security_events_user_created').on(table.userId, table.createdAt),
    index('idx_security_events_action_created').on(table.action, table.createdAt),
    index('idx_security_events_login_created').on(table.loginName, table.createdAt)
  ]
)
