import type { BuildColumns, BuildExtraConfigColumns } from 'drizzle-orm/column-builder'
import {
  pgTable,
  type PgColumnBuilderBase,
  type PgTableExtraConfigValue,
  type PgTableWithColumns
} from 'drizzle-orm/pg-core'

/**
 * 声明一张 PostgreSQL 表，并记下中文表注释。
 * 建表语句不写注释，启动时按这里的说明执行 COMMENT ON TABLE。
 */
export function defineTable<TName extends string, TColumns extends Record<string, PgColumnBuilderBase>>(
  name: TName,
  comment: string,
  columns: TColumns,
  extra?: (self: BuildExtraConfigColumns<TName, TColumns, 'pg'>) => PgTableExtraConfigValue[]
): PgTableWithColumns<{
  name: TName
  schema: undefined
  columns: BuildColumns<TName, TColumns, 'pg'>
  dialect: 'pg'
}> {
  tableComments[name] = comment
  if (extra) return pgTable(name, columns, extra)
  return pgTable(name, columns)
}

/** 表名到中文描述。必须与数据模型中的描述一致 */
export const tableComments: Record<string, string> = {}
