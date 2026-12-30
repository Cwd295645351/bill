import { primaryKey, varchar } from 'drizzle-orm/pg-core'
import { flag } from './columns'
import { defineTable } from './define-table'

/** 默认分类表。主键是种类加编号 */
export const catalogDefaults = defineTable(
  'catalog_defaults',
  '默认分类表',
  {
    kind: varchar('kind', { length: 16 }).notNull(),
    id: varchar('id', { length: 32 }).notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    nameEn: varchar('name_en', { length: 64 }),
    isDel: flag('is_del')
  },
  (table) => [primaryKey({ columns: [table.kind, table.id] })]
)
