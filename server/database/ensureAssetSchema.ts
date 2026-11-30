import { randomUUID } from 'crypto'
import { QueryTypes, type Sequelize } from 'sequelize'

/**
 * sequelize.sync() 不会给已有的 assets 加列。
 * 补上币种，并把四笔钱改为可空。可重复执行。
 * 不清理历史上仍带着四笔钱的负债。
 */
const ensureAssetSchema = async (db: Sequelize) => {
  const columns = await db.query("SHOW COLUMNS FROM assets LIKE 'currency'", { type: QueryTypes.SELECT })
  const list = Array.isArray(columns) ? columns : []
  if (!list.length) {
    await db.query("ALTER TABLE assets ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'CNY'")
  }
  await db.query('ALTER TABLE assets MODIFY COLUMN four_money_type VARCHAR(32) NULL')

  const channelColumns = await db.query("SHOW COLUMNS FROM assets LIKE 'channel'", { type: QueryTypes.SELECT })
  if (!(Array.isArray(channelColumns) && channelColumns.length)) {
    await db.query('ALTER TABLE assets ADD COLUMN channel VARCHAR(64) NULL')
  }

  const cycleColumns = await db.query("SHOW COLUMNS FROM assets LIKE 'turnaround_cycle'", { type: QueryTypes.SELECT })
  const cycleColumn = Array.isArray(cycleColumns) ? cycleColumns[0] as { Type?: string } : undefined
  if (!cycleColumn) {
    await db.query("ALTER TABLE assets ADD COLUMN turnaround_cycle VARCHAR(16) NOT NULL DEFAULT 'T+0'")
  } else {
    const match = /varchar\((\d+)\)/i.exec(cycleColumn.Type || '')
    if (!match || Number(match[1]) < 16) {
      await db.query("ALTER TABLE assets MODIFY COLUMN turnaround_cycle VARCHAR(16) NOT NULL DEFAULT 'T+0'")
    }
  }

  await ensureMemberAccounts(db)

  await db.query(`
    CREATE TABLE IF NOT EXISTS \`bill_overview_rule_years\` (
      \`id\` CHAR(36) NOT NULL,
      \`bill_id\` CHAR(36) NOT NULL,
      \`rule_id\` CHAR(36) NOT NULL,
      \`year\` INT NOT NULL,
      \`quantity\` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
      \`belong_user_id\` CHAR(36) NULL,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`idx_rule_year_unique\` (\`rule_id\`, \`year\`),
      KEY \`idx_rule_years_bill_year\` (\`bill_id\`, \`year\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `)
}

type SqlRow = Record<string, unknown>

/** 给资产成员补上账本账号，并回填当前账本成员。可重复执行 */
const ensureMemberAccounts = async (db: Sequelize) => {
  const columns = await db.query("SHOW COLUMNS FROM members LIKE 'user_id'", { type: QueryTypes.SELECT })
  if (!(Array.isArray(columns) && columns.length)) {
    await db.query('ALTER TABLE members ADD COLUMN user_id CHAR(36) NULL')
  }

  const billUsers = await db.query(
    'SELECT bill_id, user_id, user_name FROM bill_users ORDER BY id ASC',
    { type: QueryTypes.SELECT }
  ) as SqlRow[]

  for (const user of billUsers) {
    const billId = String(user.bill_id || '')
    const userId = String(user.user_id || '')
    const name = String(user.user_name || '').trim().slice(0, 64)
    if (!billId || !userId || !name) continue

    const linked = await db.query(
      'SELECT id, is_del FROM members WHERE bill_id = ? AND user_id = ? LIMIT 1',
      { replacements: [billId, userId], type: QueryTypes.SELECT }
    ) as SqlRow[]
    if (linked.length) {
      if (Number(linked[0].is_del)) {
        await db.query('UPDATE members SET is_del = 0, name = ? WHERE id = ?', {
          replacements: [name, String(linked[0].id)]
        })
      }
      continue
    }

    const sameName = await db.query(
      'SELECT id FROM members WHERE bill_id = ? AND user_id IS NULL AND is_del = 0 AND name = ?',
      { replacements: [billId, name], type: QueryTypes.SELECT }
    ) as SqlRow[]
    if (sameName.length === 1) {
      await db.query('UPDATE members SET user_id = ? WHERE id = ?', {
        replacements: [userId, String(sameName[0].id)]
      })
      continue
    }

    await db.query(
      'INSERT INTO members (id, bill_id, name, is_del, user_id) VALUES (?, ?, ?, 0, ?)',
      { replacements: [randomUUID(), billId, name, userId] }
    )
  }

  const indexes = await db.query('SHOW INDEX FROM members', { type: QueryTypes.SELECT }) as SqlRow[]
  const hasUnique = indexes.some((item) => item.Key_name === 'idx_members_bill_user')
  if (!hasUnique) {
    await db.query('ALTER TABLE members ADD UNIQUE KEY idx_members_bill_user (bill_id, user_id)')
  }
}

export { ensureAssetSchema }
