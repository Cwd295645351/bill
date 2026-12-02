import { bigint, char, index, integer, varchar } from 'drizzle-orm/pg-core'
import { createdAtMs, flag, money } from './columns'
import { defineTable } from './define-table'

/** 流水表。记账时间是非空毫秒 */
export const transactions = defineTable(
  'transactions',
  '流水表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: varchar('bill_id', { length: 36 }).notNull(),
    userId: varchar('user_id', { length: 36 }).notNull(),
    date: bigint('date', { mode: 'number' }).notNull(),
    type: integer('type').notNull().default(1),
    costTypeId: varchar('cost_type_id', { length: 32 }),
    costTypeName: varchar('cost_type_name', { length: 64 }),
    payMethodId: varchar('pay_method_id', { length: 32 }),
    payMethodName: varchar('pay_method_name', { length: 64 }),
    reimbursement: integer('reimbursement'),
    incomesTypeId: varchar('incomes_type_id', { length: 32 }),
    incomesTypeName: varchar('incomes_type_name', { length: 64 }),
    belongUserId: varchar('belong_user_id', { length: 1024 }),
    belongUserName: varchar('belong_user_name', { length: 2048 }),
    remark: varchar('remark', { length: 512 }),
    money: money('money'),
    isDel: flag('is_del')
  },
  (table) => [index('idx_transactions_date').on(table.date)]
)

/** 流水照片表。未挂接时流水编号可空 */
export const transactionImages = defineTable(
  'transaction_images',
  '流水照片表',
  {
    id: char('id', { length: 36 }).primaryKey(),
    billId: char('bill_id', { length: 36 }).notNull(),
    transactionId: char('transaction_id', { length: 36 }),
    userId: char('user_id', { length: 36 }).notNull(),
    objectKey: varchar('object_key', { length: 512 }).notNull(),
    sort: integer('sort').notNull().default(0),
    size: integer('size').notNull(),
    contentType: varchar('content_type', { length: 64 }).notNull(),
    viewable: flag('viewable', true),
    createdAt: createdAtMs()
  },
  (table) => [
    index('idx_transaction_images_transaction_id').on(table.transactionId),
    index('idx_transaction_images_bill_user').on(table.billId, table.userId)
  ]
)
