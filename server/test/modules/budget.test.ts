import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractErrorMessage } from '../../http/validate'
import {
  addBudgetBodySchema,
  budgetListQuerySchema,
  deleteBudgetQuerySchema,
  editBudgetBodySchema
} from '../../modules/budget/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

describe('budget schema', () => {
  it('列表年份区分缺失与非法，新增/编辑/删除复刻 money=0 判定', () => {
    assert.deepEqual(budgetListQuerySchema.parse({ billId: 'b1', date: '2026' }), { billId: 'b1', date: 2026 })
    assert.equal(errOf(budgetListQuerySchema, { billId: 'b1' }), '年份不能为空')
    assert.equal(errOf(budgetListQuerySchema, { billId: 'b1', date: '26' }), '年份不正确')
    assert.equal(errOf(budgetListQuerySchema, {}), '账本id不能为空')

    const addOk = addBudgetBodySchema.parse({ billId: 'b1', date: 2026, costTypeId: 'c1', money: '500.5' })
    assert.equal(addOk.money, 500.5)
    assert.equal(errOf(addBudgetBodySchema, { billId: 'b1', date: 2026, costTypeId: 'c1', money: 0 }), '金额不能为空')
    assert.equal(errOf(addBudgetBodySchema, { billId: 'b1', date: 2026, costTypeId: 'c1', money: '' }), '金额不能为空')

    assert.equal(errOf(editBudgetBodySchema, { billId: 'b1', date: 2026, money: 10 }), 'id不能为空')
    assert.equal(deleteBudgetQuerySchema.parse({ id: '1', billId: 'b1', date: '2026' }).date, 2026)
  })
})
