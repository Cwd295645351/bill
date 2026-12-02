import path from 'path'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { PG_CONF } from '../config/db'
import { resolveServerRoot } from '../config/serverRoot'
import * as schema from './schema'
import { tableComments } from './schema'

const pool = new pg.Pool({
  host: PG_CONF.host,
  port: PG_CONF.port,
  user: PG_CONF.username,
  password: PG_CONF.password,
  database: PG_CONF.database,
  max: PG_CONF.pool.max,
  options: '-c timezone=Asia/Shanghai'
})

/** Drizzle 客户端 */
const db = drizzle(pool, { schema })

/** 事务回调里的数据库连接 */
export type DbTransaction = Parameters<Parameters<NodePgDatabase<typeof schema>['transaction']>[0]>[0]

/** 迁移 SQL 目录。源码运行和 dist 运行都读 server/database/migrations */
export const migrationsFolder = path.join(resolveServerRoot(__dirname), 'database', 'migrations')

/** 库名只允许字母、数字和下划线，避免拼进建库语句 */
const assertDatabaseName = (name: string) => {
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(`数据库名只允许字母、数字和下划线：${name}`)
  }
}

/** 若数据库不存在则自动创建。需要账号能连上维护库 postgres */
const ensureDatabase = async () => {
  assertDatabaseName(PG_CONF.database)
  const admin = new pg.Client({
    host: PG_CONF.host,
    port: PG_CONF.port,
    user: PG_CONF.username,
    password: PG_CONF.password,
    database: 'postgres'
  })
  await admin.connect()
  try {
    const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [PG_CONF.database])
    if (!existing.rows.length) {
      await admin.query(`CREATE DATABASE "${PG_CONF.database}" ENCODING 'UTF8'`)
    }
  } finally {
    await admin.end()
  }
}

/** 表名来自本仓库的表定义，只允许普通标识符 */
const quoteIdent = (name: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`非法表名：${name}`)
  }
  return `"${name}"`
}

/** 把中文表说明写上。已是同一句时再写一次也无害 */
const applyTableComments = async () => {
  for (const [table, comment] of Object.entries(tableComments)) {
    const text = String(comment).replace(/'/g, "''")
    await pool.query(`COMMENT ON TABLE ${quoteIdent(table)} IS '${text}'`)
  }
}

/**
 * 启动顺序：建库、按迁移记录执行尚未应用的迁移、写表注释、补密钥和默认分类、重算累计。
 * 不根据 users 是否存在选择另一条路径，也不再对齐旧表。
 */
const connectDB = async () => {
  try {
    await ensureDatabase()
    const { runMigrations } = await import('./migrate')
    await runMigrations(pool, migrationsFolder)
    await applyTableComments()
    const { ensureEncryptionKey } = await import('./ensureEncryption')
    const { seedCatalogDefaults } = await import('./seed-catalog')
    const { rebuildLedgerTotals } = await import('./rebuildTotals')
    await ensureEncryptionKey()
    await seedCatalogDefaults()
    await rebuildLedgerTotals()
    console.log('PostgreSQL connect success')
  } catch (err) {
    console.error('PostgreSQL connect failed:', err)
    throw err
  }
}

export { connectDB, db, pool, schema }
export * from './schema'
