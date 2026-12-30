import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'fs'
import path from 'path'
import { costTypes, incomesTypes, payMethods } from '../../database/initDatas'
import { resolveCatalogNameEn } from '../../modules/catalog/name-en'
import {
  adminCreateCatalogDefaultBodySchema,
  adminRenameCatalogDefaultBodySchema
} from '../../modules/admin/schema'

describe('catalog name_en seed, migration & validation', () => {
  it('initDatas 包含全部 31 条权威英文默认名', () => {
    assert.equal(costTypes.length, 19)
    assert.equal(incomesTypes.length, 7)
    assert.equal(payMethods.length, 5)
    for (const item of [...costTypes, ...incomesTypes, ...payMethods]) {
      assert.ok(item.id && item.name && item.nameEn && item.nameEn.trim().length > 0, `missing nameEn for ${item.id}`)
    }
    assert.equal(costTypes.find((i) => i.id === '1001')?.nameEn, 'Dining & Groceries')
    assert.equal(costTypes.find((i) => i.id === '1015')?.nameEn, 'Funds')
    assert.equal(incomesTypes.find((i) => i.id === '2001')?.nameEn, 'Salary')
    assert.equal(payMethods.find((i) => i.id === '3001')?.nameEn, 'Alipay')
    assert.equal(payMethods.find((i) => i.id === '3005')?.nameEn, 'Credit Card')
  })

  it('0004_catalog_name_en 正向/反向迁移与 journal 完整登记', () => {
    const migDir = path.resolve(__dirname, '../../database/migrations')
    const upSql = fs.readFileSync(path.join(migDir, '0004_catalog_name_en.sql'), 'utf8')
    const downSql = fs.readFileSync(path.join(migDir, '0004_catalog_name_en.down.sql'), 'utf8')
    const journal = JSON.parse(fs.readFileSync(path.join(migDir, 'meta/_journal.json'), 'utf8'))

    for (const table of ['catalog_defaults', 'bill_cost_types', 'bill_income_types', 'bill_pay_methods']) {
      assert.ok(upSql.includes(`ALTER TABLE "${table}" ADD COLUMN`), `missing ADD COLUMN for ${table}`)
      assert.ok(downSql.includes(`ALTER TABLE "${table}" DROP COLUMN IF EXISTS "name_en"`), `missing DROP COLUMN for ${table}`)
    }
    assert.ok(upSql.includes(`WHERE "id" = '1001' AND "name" = '餐饮买菜' AND "name_en" IS NULL`), 'missing conditional backfill')
    const entry = journal.entries.find((e: { tag: string }) => e.tag === '0004_catalog_name_en')
    assert.ok(entry)
    assert.equal(entry.idx, 4)
  })

  it('resolveCatalogNameEn: 仅在 ID 存在、nameEn 非空且历史名未偏离时返回英文名', () => {
    const map = new Map<string, { name: string; nameEn: string | null }>([
      ['1001', { name: '餐饮买菜', nameEn: 'Dining & Groceries' }],
      ['custom1', { name: '宠物', nameEn: null }]
    ])
    assert.equal(resolveCatalogNameEn(map, '1001', '餐饮买菜'), 'Dining & Groceries')
    assert.equal(resolveCatalogNameEn(map, '1001', '旧名称'), null)
    assert.equal(resolveCatalogNameEn(map, 'custom1', '宠物'), null)
    assert.equal(resolveCatalogNameEn(map, 'missing', '餐饮买菜'), null)
  })

  it('管理端默认分类 schema 允许字符串/null/省略 nameEn，拒绝非字符串非 null 类型', () => {
    assert.equal(adminCreateCatalogDefaultBodySchema.safeParse({ kind: 'cost', name: '测试', nameEn: 'Test' }).success, true)
    assert.equal(adminCreateCatalogDefaultBodySchema.safeParse({ kind: 'cost', name: '测试', nameEn: null }).success, true)
    assert.equal(adminCreateCatalogDefaultBodySchema.safeParse({ kind: 'cost', name: '测试' }).success, true)
    assert.equal(adminCreateCatalogDefaultBodySchema.safeParse({ kind: 'cost', name: '测试', nameEn: 123 }).success, false)
    assert.equal(adminRenameCatalogDefaultBodySchema.safeParse({ name: '测试', nameEn: true }).success, false)
    assert.equal(adminRenameCatalogDefaultBodySchema.safeParse({ name: '测试', nameEn: ['a'] }).success, false)
  })
})

