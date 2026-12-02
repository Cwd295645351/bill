import { randomUUID } from 'crypto'
import fs from 'fs'
import type { Pool, RowDataPacket } from 'mysql2/promise'
import { tableComments } from './schema'

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000
const CREATED_AT_TABLES = ['users', 'bills', 'user_wechats', 'transaction_images', 'ai_call_audits']

type SqlRow = RowDataPacket & Record<string, unknown>

/** 已有库第一次对齐。不建基线里已有的表，不合并、不删除预算行 */
export const adoptLegacy = async (pool: Pool, migrationsFolder: string) => {
  await ensureMissingTables(pool, migrationsFolder)
  await ensureAssetColumns(pool)
  const alignedAt = Date.now()
  for (const table of CREATED_AT_TABLES) {
    if (await tableExists(pool, table)) await convertCreatedAt(pool, table, alignedAt)
  }
  if (await columnExists(pool, 'bills', 'plan_buy_count')) {
    await pool.query('ALTER TABLE `bills` DROP COLUMN `plan_buy_count`')
  }
  for (const [table, comment] of Object.entries(tableComments)) {
    if (await tableExists(pool, table)) {
      await pool.query('ALTER TABLE ?? COMMENT = ?', [table, comment])
    }
  }
  await assertBudgetIntegrity(pool)
  await ensureUniqueIndexes(pool)
  await backfillMembers(pool)
}

const tableExists = async (pool: Pool, table: string) => {
  const [rows] = await pool.query<SqlRow[]>(
    `SELECT 1 AS ok FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1`,
    [table]
  )
  return rows.length > 0
}

const columnExists = async (pool: Pool, table: string, column: string) => {
  const [rows] = await pool.query<SqlRow[]>(
    `SELECT DATA_TYPE AS dataType FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ? LIMIT 1`,
    [table, column]
  )
  return rows[0] || null
}

const indexExists = async (pool: Pool, table: string, indexName: string) => {
  const [rows] = await pool.query<SqlRow[]>(`SHOW INDEX FROM \`${table}\``)
  return rows.some((row) => String(row.Key_name) === indexName)
}

/** 基线里有、当前库没有的表才建。已有表不执行 CREATE */
const ensureMissingTables = async (pool: Pool, folder: string) => {
  const journal = JSON.parse(fs.readFileSync(`${folder}/meta/_journal.json`, 'utf8')) as {
    entries: Array<{ tag: string }>
  }
  const tag = journal.entries[0]?.tag
  if (!tag) return
  const sqlText = fs.readFileSync(`${folder}/${tag}.sql`, 'utf8')
  const created = new Set<string>()
  for (const statement of sqlText.split('--> statement-breakpoint')) {
    const create = /CREATE TABLE `(\w+)`/.exec(statement)
    if (create && !(await tableExists(pool, create[1]))) {
      await pool.query(statement)
      created.add(create[1])
      continue
    }
    const index = /CREATE INDEX .+ ON `(\w+)`/.exec(statement)
    if (index && created.has(index[1])) await pool.query(statement)
  }
}

/** 补资产币种、渠道、周转和成员账号。不改已有金额和记账时间 */
const ensureAssetColumns = async (pool: Pool) => {
  if (!(await columnExists(pool, 'assets', 'currency'))) {
    await pool.query("ALTER TABLE assets ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'CNY'")
  }
  await pool.query('ALTER TABLE assets MODIFY COLUMN four_money_type VARCHAR(32) NULL')
  if (!(await columnExists(pool, 'assets', 'channel'))) {
    await pool.query('ALTER TABLE assets ADD COLUMN channel VARCHAR(64) NULL')
  }
  const cycle = await columnExists(pool, 'assets', 'turnaround_cycle')
  if (!cycle) {
    await pool.query("ALTER TABLE assets ADD COLUMN turnaround_cycle VARCHAR(16) NOT NULL DEFAULT 'T+0'")
  }
  if (!(await columnExists(pool, 'members', 'user_id'))) {
    await pool.query('ALTER TABLE members ADD COLUMN user_id CHAR(36) NULL')
  }
}

/**
 * 日期时间按东八区墙上时间换成同一时刻的毫秒，不读取会话时区。
 * 空值写成这次对齐的毫秒，再收成非空。
 */
const convertCreatedAt = async (pool: Pool, table: string, alignedAt: number) => {
  const column = await columnExists(pool, table, 'created_at')
  if (!column) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN created_at BIGINT NOT NULL`)
    await pool.query(`UPDATE \`${table}\` SET created_at = ?`, [alignedAt])
    return
  }
  const dataType = String(column.dataType || '').toLowerCase()
  if (dataType === 'bigint') {
    await pool.query(`UPDATE \`${table}\` SET created_at = ? WHERE created_at IS NULL`, [alignedAt])
    await pool.query(`ALTER TABLE \`${table}\` MODIFY created_at BIGINT NOT NULL`)
    return
  }
  await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN created_at_ms BIGINT NULL`)
  await pool.query(
    `UPDATE \`${table}\` SET created_at_ms = (TIMESTAMPDIFF(SECOND, '1970-01-01 00:00:00', created_at) * 1000 - ?) WHERE created_at IS NOT NULL`,
    [SHANGHAI_OFFSET_MS]
  )
  await pool.query(`UPDATE \`${table}\` SET created_at_ms = ? WHERE created_at_ms IS NULL`, [alignedAt])
  await pool.query(`ALTER TABLE \`${table}\` DROP COLUMN created_at`)
  await pool.query(`ALTER TABLE \`${table}\` CHANGE created_at_ms created_at BIGINT NOT NULL`)
}

/** 预算不干净就拒绝启动，不改这些行 */
const assertBudgetIntegrity = async (pool: Pool) => {
  const [illegal] = await pool.query<SqlRow[]>(
    'SELECT id, bill_id, date FROM bill_budgets WHERE date < 1971 OR date > 9999 LIMIT 5'
  )
  if (illegal.length) {
    const sample = illegal.map((row) => `billId=${row.bill_id}, year=${row.date}, budgetId=${row.id}`).join('; ')
    throw new Error(`预算年份不在 1971 到 9999：${sample}`)
  }

  const [dupYears] = await pool.query<SqlRow[]>(
    `SELECT bill_id, date, COUNT(*) AS cnt, MIN(id) AS id
     FROM bill_budgets GROUP BY bill_id, date HAVING COUNT(*) > 1 LIMIT 5`
  )
  if (dupYears.length) {
    const sample = dupYears.map((row) => `billId=${row.bill_id}, year=${row.date}, budgetId=${row.id}`).join('; ')
    throw new Error(`同一账本同一年有多行预算：${sample}`)
  }

  const [dupDetails] = await pool.query<SqlRow[]>(
    `SELECT d.budget_id, d.cost_type_id, b.bill_id, b.date, MIN(d.id) AS id
     FROM bill_budget_details d
     INNER JOIN bill_budgets b ON b.id = d.budget_id
     GROUP BY d.budget_id, d.cost_type_id, b.bill_id, b.date
     HAVING COUNT(*) > 1 LIMIT 5`
  )
  if (dupDetails.length) {
    const sample = dupDetails
      .map((row) => `billId=${row.bill_id}, year=${row.date}, budgetId=${row.budget_id}, costTypeId=${row.cost_type_id}, id=${row.id}`)
      .join('; ')
    throw new Error(`同一预算同一支出类型有多行明细：${sample}`)
  }

  const [mismatches] = await pool.query<SqlRow[]>(
    `SELECT b.id, b.bill_id, b.date, b.total_budget, COALESCE(SUM(d.budget), 0) AS detail_sum
     FROM bill_budgets b
     LEFT JOIN bill_budget_details d ON d.budget_id = b.id
     GROUP BY b.id, b.bill_id, b.date, b.total_budget
     HAVING ROUND(b.total_budget, 2) <> ROUND(COALESCE(SUM(d.budget), 0), 2)
     LIMIT 5`
  )
  if (mismatches.length) {
    const sample = mismatches
      .map((row) => `billId=${row.bill_id}, year=${row.date}, budgetId=${row.id}, total=${row.total_budget}, detail=${row.detail_sum}`)
      .join('; ')
    throw new Error(`预算总额与明细之和不一致：${sample}`)
  }
}

const ensureUniqueIndexes = async (pool: Pool) => {
  const uniques: Array<[string, string, string]> = [
    ['bill_budgets', 'idx_bill_budgets_bill_date_unique', '(`bill_id`, `date`)'],
    ['bill_budget_details', 'idx_bill_budget_details_budget_type_unique', '(`budget_id`, `cost_type_id`)'],
    ['members', 'idx_members_bill_user', '(`bill_id`, `user_id`)'],
    ['bill_overview_rule_years', 'idx_rule_year_unique', '(`rule_id`, `year`)']
  ]
  for (const [table, name, columns] of uniques) {
    if (!(await tableExists(pool, table))) continue
    if (await indexExists(pool, table, name)) continue
    await pool.query(`ALTER TABLE \`${table}\` ADD UNIQUE KEY \`${name}\` ${columns}`)
  }
}

/** 尚未对应账号的账本成员补资产成员。已对应的不重复插入 */
const backfillMembers = async (pool: Pool) => {
  const [billUsers] = await pool.query<SqlRow[]>(
    'SELECT bill_id, user_id, user_name FROM bill_users ORDER BY id ASC'
  )
  for (const user of billUsers) {
    const billId = String(user.bill_id || '')
    const userId = String(user.user_id || '')
    const name = String(user.user_name || '').trim().slice(0, 64)
    if (!billId || !userId || !name) continue

    const [linked] = await pool.query<SqlRow[]>(
      'SELECT id, is_del FROM members WHERE bill_id = ? AND user_id = ? LIMIT 1',
      [billId, userId]
    )
    if (linked.length) {
      if (Number(linked[0].is_del)) {
        await pool.query('UPDATE members SET is_del = 0, name = ? WHERE id = ?', [name, String(linked[0].id)])
      }
      continue
    }

    const [sameName] = await pool.query<SqlRow[]>(
      'SELECT id FROM members WHERE bill_id = ? AND user_id IS NULL AND is_del = 0 AND name = ?',
      [billId, name]
    )
    if (sameName.length === 1) {
      await pool.query('UPDATE members SET user_id = ? WHERE id = ?', [userId, String(sameName[0].id)])
      continue
    }

    await pool.query('INSERT INTO members (id, bill_id, name, is_del, user_id) VALUES (?, ?, ?, 0, ?)', [
      randomUUID(),
      billId,
      name,
      userId
    ])
  }
}
