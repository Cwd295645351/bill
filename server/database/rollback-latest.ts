import fs from 'fs'
import path from 'path'
import mysql from 'mysql2/promise'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { MYSQL_CONF } from '../config/db'
import { resolveServerRoot } from '../config/serverRoot'
import { holdHash, latestMigration } from './migrate'

/**
 * 撤销最近一次已应用的迁移，包括基线。
 * 不由 connectDB 调用。回滚后写入 hold.json，下次启动不会自动再执行，除非 MIGRATE_FORWARD=1。
 */
export const rollbackLatest = async () => {
  const folder = path.join(resolveServerRoot(__dirname), 'database', 'migrations')
  const pool = mysql.createPool({
    host: MYSQL_CONF.host,
    port: MYSQL_CONF.port,
    user: MYSQL_CONF.username,
    password: MYSQL_CONF.password,
    database: MYSQL_CONF.database
  })
  try {
    const last = await latestMigration(pool)
    if (!last) throw new Error('没有可回滚的迁移记录')
    const migrations = readMigrationFiles({ migrationsFolder: folder })
    const journal = JSON.parse(fs.readFileSync(path.join(folder, 'meta', '_journal.json'), 'utf8')) as {
      entries: Array<{ tag: string }>
    }
    const index = migrations.findIndex((item) => item.hash === String(last.hash))
    const tag = journal.entries[index]?.tag
    if (index < 0 || !tag) throw new Error('迁移记录对不上本地 SQL，已停止回滚')
    const downFile = path.join(folder, `${tag}.down.sql`)
    if (!fs.existsSync(downFile)) throw new Error(`缺少反向 SQL：${tag}.down.sql`)
    const downSql = fs.readFileSync(downFile, 'utf8')
    for (const statement of downSql.split('--> statement-breakpoint')) {
      if (!statement.trim()) continue
      await pool.query(statement)
    }
    await pool.query('DELETE FROM `__drizzle_migrations` WHERE id = ?', [last.id])
    holdHash(folder, String(last.hash))
    console.log(`已回滚 ${tag}`)
  } finally {
    await pool.end()
  }
}
