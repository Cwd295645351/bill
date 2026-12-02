import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import type { Pool } from 'mysql2/promise'
import { readMigrationFiles } from 'drizzle-orm/migrator'

/** 回滚后暂不自动重做的摘要。操作者设置 MIGRATE_FORWARD=1 再启动才会继续向前 */
const holdPath = (folder: string) => path.join(folder, 'hold.json')

/** 读出暂不自动执行的迁移摘要 */
export const readHeldHashes = (folder: string): string[] => {
  const file = holdPath(folder)
  if (!fs.existsSync(file)) return []
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as { hashes?: string[] }
  return Array.isArray(parsed.hashes) ? parsed.hashes : []
}

/** 记下一条回滚过的摘要，避免下次启动自动再执行 */
export const holdHash = (folder: string, hash: string) => {
  const hashes = new Set(readHeldHashes(folder))
  hashes.add(hash)
  fs.writeFileSync(holdPath(folder), JSON.stringify({ hashes: [...hashes] }, null, 2))
}

/** 与 Drizzle 迁移器相同：整份 SQL 的 sha256 */
export const migrationHash = (sqlText: string) => crypto.createHash('sha256').update(sqlText).digest('hex')

/** 保证迁移记录表存在 */
export const ensureMigrationTable = async (pool: Pool) => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS \`__drizzle_migrations\` (
      id serial primary key,
      hash text not null,
      created_at bigint
    )
  `)
}

/** 最近一条已应用的迁移。没有记录表或没有行时为空 */
export const latestMigration = async (pool: Pool) => {
  const [tables] = await pool.query(
    `SELECT 1 AS ok FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = '__drizzle_migrations' LIMIT 1`
  )
  if (!Array.isArray(tables) || !tables.length) return null
  const [rows] = await pool.query(
    'SELECT id, hash, created_at FROM `__drizzle_migrations` ORDER BY created_at DESC, id DESC LIMIT 1'
  )
  const list = rows as Array<{ id: number; hash: string; created_at: number | string }>
  return list[0] || null
}

/**
 * 执行尚未应用、且没有被回滚挂起的迁移。
 * 比较的是记录里的 created_at 和迁移日志里的 when，与 Drizzle 迁移器一致。
 */
export const runMigrations = async (pool: Pool, folder: string) => {
  await ensureMigrationTable(pool)
  const migrations = readMigrationFiles({ migrationsFolder: folder })
  const last = await latestMigration(pool)
  const held = new Set(process.env.MIGRATE_FORWARD === '1' ? [] : readHeldHashes(folder))
  for (const migration of migrations) {
    if (last && Number(last.created_at) >= migration.folderMillis) continue
    if (held.has(migration.hash)) {
      console.log('迁移已回滚，本次启动不自动重做。需要继续时设置 MIGRATE_FORWARD=1')
      continue
    }
    for (const statement of migration.sql) {
      if (!statement.trim()) continue
      await pool.query(statement)
    }
    await pool.query('INSERT INTO `__drizzle_migrations` (`hash`, `created_at`) VALUES (?, ?)', [
      migration.hash,
      migration.folderMillis
    ])
  }
}

/** 只把基线记为已应用，不执行建表语句 */
export const stampBaseline = async (pool: Pool, folder: string) => {
  await ensureMigrationTable(pool)
  const migrations = readMigrationFiles({ migrationsFolder: folder })
  const baseline = migrations[0]
  if (!baseline) throw new Error('没有基线迁移')
  const last = await latestMigration(pool)
  if (last && Number(last.created_at) >= baseline.folderMillis) return
  await pool.query('INSERT INTO `__drizzle_migrations` (`hash`, `created_at`) VALUES (?, ?)', [
    baseline.hash,
    baseline.folderMillis
  ])
}
