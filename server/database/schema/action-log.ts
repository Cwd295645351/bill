import { char, index, varchar } from 'drizzle-orm/pg-core'
import { createdAtMs } from './columns'
import { defineTable } from './define-table'

/** 操作记录表 */
export const actionLogs = defineTable(
  'action_logs',
  '操作记录表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    createdAt: createdAtMs(),
    scope: varchar('scope', { length: 16 }).notNull(),
    action: varchar('action', { length: 32 }).notNull(),
    actorUserId: char('actor_user_id', { length: 36 }).notNull(),
    billId: char('bill_id', { length: 36 }),
    targetUserId: char('target_user_id', { length: 36 }),
    targetKind: varchar('target_kind', { length: 16 }),
    targetId: varchar('target_id', { length: 32 }),
    summary: varchar('summary', { length: 256 })
  },
  (table) => [
    index('idx_action_logs_created_at').on(table.createdAt),
    index('idx_action_logs_scope_created').on(table.scope, table.createdAt),
    index('idx_action_logs_bill_created').on(table.billId, table.createdAt)
  ]
)
