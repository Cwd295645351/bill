import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractErrorMessage } from '../../http/validate'
import {
  addTransactionBodySchema,
  batchAddTransactionBodySchema,
  currentMonthCostQuerySchema,
  deleteTransactionQuerySchema,
  editTransactionBodySchema,
  exportTransactionBodySchema,
  importTransactionBodySchema,
  transactionListBodySchema,
  uploadTransactionImageBodySchema
} from '../../modules/transaction/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

describe('transaction schema', () => {
  it('POST /list 分页、type、rangeMoney 归一化与额外筛选透传', () => {
    const d1 = transactionListBodySchema.parse({
      billId: 'b1',
      pageIndex: 0,
      pageSize: 5,
      type: 3,
      userId: ['u1', 'u2']
    })
    assert.equal(d1.pageIndex, 0)
    assert.equal(d1.pageSize, 10)
    assert.equal(d1.type, 1)
    assert.equal(d1.rangeMoney, 0)
    assert.deepEqual((d1 as Record<string, unknown>).userId, ['u1', 'u2'])

    const d2 = transactionListBodySchema.parse({
      billId: 'b1',
      pageIndex: 3,
      pageSize: 999,
      type: '2',
      rangeMoney: 50
    })
    assert.equal(d2.pageIndex, 2)
    assert.equal(d2.pageSize, 100)
    assert.equal(d2.type, 2)
    assert.equal(d2.rangeMoney, 50)
  })

  it('批量新增、上传照片、新增/编辑/删除/导出/导入校验', () => {
    assert.equal(errOf(batchAddTransactionBodySchema, { list: [] }), '批量数据不能为空')
    assert.equal(errOf(batchAddTransactionBodySchema, { list: 'bad' }), '批量数据不能为空')
    assert.equal(
      errOf(batchAddTransactionBodySchema, { list: Array.from({ length: 101 }, () => ({ billId: 'b1' })) }),
      '一次最多新增 100 条'
    )
    assert.equal(errOf(batchAddTransactionBodySchema, { list: [{}] }), '账本id不能为空')
    assert.equal(batchAddTransactionBodySchema.parse({ list: [{ billId: 'b1', money: 10 }] }).list.length, 1)

    // 上传照片缺 billId 统一为「账本id不能为空」
    assert.equal(errOf(uploadTransactionImageBodySchema, {}), '账本id不能为空')
    assert.equal(errOf(addTransactionBodySchema, { billId: 'b1', date: 1700000000000, money: 0, type: 1 }), '金额不能为空')
    assert.equal(errOf(editTransactionBodySchema, { billId: 'b1', date: 1700000000000, money: 10, type: 1 }), 'id不能为空')
    assert.equal(errOf(deleteTransactionQuerySchema, {}), 'id不能为空')
    assert.equal(errOf(currentMonthCostQuerySchema, {}), '账本id不能为空')
    assert.equal(errOf(exportTransactionBodySchema, { billId: 'b1' }), '类型不能为空')
    assert.equal(importTransactionBodySchema.parse({}).billId, '')
  })
})
