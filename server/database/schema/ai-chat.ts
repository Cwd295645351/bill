import { bigint, char, index, jsonb, primaryKey, text, varchar } from 'drizzle-orm/pg-core'
import { createdAtMs, flag } from './columns'
import { defineTable } from './define-table'

/** 助手会话表 */
export const aiChatSessions = defineTable(
  'ai_chat_sessions',
  '助手会话表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    userId: char('user_id', { length: 36 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    title: varchar('title', { length: 128 }).notNull(),
    createdAt: createdAtMs(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
    isDel: flag('is_del')
  },
  (table) => [index('idx_ai_chat_sessions_user_bill_updated').on(table.userId, table.billId, table.updatedAt)]
)

/** 助手消息表 */
export const aiChatMessages = defineTable(
  'ai_chat_messages',
  '助手消息表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    sessionId: char('session_id', { length: 36 }).notNull(),
    role: varchar('role', { length: 16 }).notNull(),
    content: text('content').notNull(),
    citationsJson: jsonb('citations_json'),
    createdAt: createdAtMs()
  },
  (table) => [index('idx_ai_chat_messages_session_created').on(table.sessionId, table.createdAt)]
)

/** 助手偏好表（按用户+账本） */
export const aiChatPreferences = defineTable(
  'ai_chat_preferences',
  '助手偏好表',
  {
    userId: char('user_id', { length: 36 }).notNull(),
    billId: char('bill_id', { length: 36 }).notNull(),
    answerStyle: varchar('answer_style', { length: 32 }).notNull().default('concise'),
    amountFocus: varchar('amount_focus', { length: 32 }).notNull().default('consumption'),
    note: varchar('note', { length: 100 }),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull()
  },
  (table) => [primaryKey({ columns: [table.userId, table.billId], name: 'pk_ai_chat_preferences' })]
)
