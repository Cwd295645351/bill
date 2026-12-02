import type { BuildColumns } from 'drizzle-orm/column-builder'
import { mysqlTable, type MySqlColumnBuilderBase, type MySqlTableExtraConfigValue } from 'drizzle-orm/mysql-core'

/**
 * 声明一张 MySQL 表，并记下中文表注释。
 * 当前 drizzle-orm 的 mysqlTable 不会把注释写进建表语句，生成 SQL 后由迁移目录补上。
 */
export function defineTable<
  TName extends string,
  TColumns extends Record<string, MySqlColumnBuilderBase>
>(
  name: TName,
  comment: string,
  columns: TColumns,
  extra?: (self: BuildColumns<TName, TColumns, 'mysql'>) => MySqlTableExtraConfigValue[]
) {
  tableComments[name] = comment
  return extra ? mysqlTable(name, columns, extra) : mysqlTable(name, columns)
}

/** 表名到中文描述。必须与数据模型中的描述一致 */
export const tableComments: Record<string, string> = {}
