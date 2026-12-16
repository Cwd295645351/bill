import { char, index, integer, varchar } from 'drizzle-orm/pg-core'
import { createdAtMs, flag } from './columns'
import { defineTable } from './define-table'

/** 解析审计表 */
export const aiCallAudits = defineTable(
  'ai_call_audits',
  '解析审计表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    userId: char('user_id', { length: 36 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    capability: varchar('capability', { length: 64 }).notNull(),
    upstreamRequested: flag('upstream_requested'),
    outcome: varchar('outcome', { length: 16 }).notNull(),
    errorCategory: varchar('error_category', { length: 64 }).notNull(),
    durationMs: integer('duration_ms').notNull(),
    promptTokens: integer('prompt_tokens'),
    completionTokens: integer('completion_tokens'),
    totalTokens: integer('total_tokens'),
    dailyCount: integer('daily_count'),
    intent: varchar('intent', { length: 64 }),
    createdAt: createdAtMs()
  },
  (table) => [
    index('idx_ai_call_audits_created_at').on(table.createdAt),
    index('idx_ai_call_audits_user_created').on(table.userId, table.createdAt),
    index('idx_ai_call_audits_bill_created').on(table.billId, table.createdAt),
    index('idx_ai_call_audits_outcome_created').on(table.outcome, table.createdAt)
  ]
)
