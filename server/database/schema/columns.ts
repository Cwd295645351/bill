import { bigint, boolean, decimal } from 'drizzle-orm/mysql-core'

/** 金额：精度 14、小数 2，读出是元 */
export const money = (name: string) =>
  decimal(name, { precision: 14, scale: 2, mode: 'number' }).notNull().default(0)

/** 可空金额，仍按元读出 */
export const moneyNullable = (name: string) =>
  decimal(name, { precision: 14, scale: 2, mode: 'number' })

/** 非空毫秒时间戳 */
export const createdAtMs = () => bigint('created_at', { mode: 'number' }).notNull()

/** 是否留档等布尔列，库内为 tinyint */
export const flag = (name: string, defaultValue = false) =>
  boolean(name).notNull().default(defaultValue)
