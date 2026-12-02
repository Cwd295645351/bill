import path from 'path'
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2'
import mysql from 'mysql2/promise'
import { MYSQL_CONF } from '../config/db'
import { resolveServerRoot } from '../config/serverRoot'
import * as schema from './schema'

const pool = mysql.createPool({
  host: MYSQL_CONF.host,
  port: MYSQL_CONF.port,
  user: MYSQL_CONF.username,
  password: MYSQL_CONF.password,
  database: MYSQL_CONF.database,
  connectionLimit: MYSQL_CONF.pool.max,
  decimalNumbers: true
})

/** Drizzle 客户端 */
const db = drizzle(pool, { schema, mode: 'default' })

/** 事务回调里的数据库连接 */
export type DbTransaction = Parameters<Parameters<MySql2Database<typeof schema>['transaction']>[0]>[0]

/** 迁移 SQL 目录。源码运行和 dist 运行都读 server/database/migrations */
export const migrationsFolder = path.join(resolveServerRoot(__dirname), 'database', 'migrations')

/** 若数据库不存在则自动创建 */
const ensureDatabase = async () => {
  const bootstrap = await mysql.createConnection({
    host: MYSQL_CONF.host,
    port: MYSQL_CONF.port,
    user: MYSQL_CONF.username,
    password: MYSQL_CONF.password
  })
  try {
    await bootstrap.query(
      `CREATE DATABASE IF NOT EXISTS \`${MYSQL_CONF.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    )
  } finally {
    await bootstrap.end()
  }
}

const usersTableExists = async () => {
  const [rows] = await pool.query(
    `SELECT 1 AS ok FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users' LIMIT 1`
  )
  return Array.isArray(rows) && rows.length > 0
}

/**
 * 启动顺序：建库、空库迁移或已有库对齐并记账、补密钥和默认分类、重算累计。
 * 已有迁移记录的库不再做对齐。
 */
const connectDB = async () => {
  try {
    await ensureDatabase()
    const { runMigrations, stampBaseline, latestMigration } = await import('./migrate')
    const hasUsers = await usersTableExists()
    const applied = hasUsers ? await latestMigration(pool) : null
    if (!hasUsers) {
      await runMigrations(pool, migrationsFolder)
    } else if (!applied) {
      const { adoptLegacy } = await import('./adopt-legacy')
      await adoptLegacy(pool, migrationsFolder)
      await stampBaseline(pool, migrationsFolder)
      await runMigrations(pool, migrationsFolder)
    } else {
      await runMigrations(pool, migrationsFolder)
    }
    const { ensureEncryptionKey } = await import('./ensureEncryption')
    const { seedCatalogDefaults } = await import('./seed-catalog')
    const { rebuildLedgerTotals } = await import('./rebuildTotals')
    await ensureEncryptionKey()
    await seedCatalogDefaults()
    await rebuildLedgerTotals()
    console.log('MySQL connect success')
  } catch (err) {
    console.error('MySQL connect failed:', err)
    throw err
  }
}

export { connectDB, db, pool, schema }
export * from './schema'
