import { bigint, char, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { createdAtMs, flag, money } from './columns'
import { defineTable } from './define-table'

/** 用户表 */
export const users = defineTable(
  'users',
  '用户表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    username: varchar('username', { length: 64 }).notNull(),
    password: varchar('password', { length: 255 }).notNull(),
    nickName: varchar('nick_name', { length: 64 }).notNull(),
    avatarUrl: varchar('avatar_url', { length: 512 }).default(''),
    incomes: money('incomes'),
    expenses: money('expenses'),
    isDel: flag('is_del'),
    createdAt: createdAtMs()
  }
)

/** 微信绑定表。用户编号与 openid 各自唯一 */
export const userWechats = defineTable(
  'user_wechats',
  '微信绑定表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    userId: char('user_id', { length: 36 }).notNull(),
    openid: varchar('openid', { length: 64 }).notNull(),
    unionid: varchar('unionid', { length: 64 }).default(''),
    createdAt: createdAtMs()
  },
  (table) => [
    uniqueIndex('user_wechats_user_id_unique').on(table.userId),
    uniqueIndex('user_wechats_openid_unique').on(table.openid)
  ]
)

/** 登录密钥表 */
export const encryptions = defineTable(
  'encryptions',
  '登录密钥表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    privateKey: text('private_key').notNull(),
    publicKey: text('public_key').notNull(),
    rotatedAt: bigint('rotated_at', { mode: 'number' }).notNull(),
    previousPrivateKey: text('previous_private_key'),
    previousUntil: bigint('previous_until', { mode: 'number' })
  }
)
