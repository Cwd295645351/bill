import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractErrorMessage } from '../../http/validate'
import {
  addPlanBodySchema,
  deletePlanQuerySchema,
  editPlanBodySchema,
  planListQuerySchema
} from '../../modules/plan/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

describe('plan schema', () => {
  it('支持三端数字与字符串 priority，拒绝 0/空串/缺失/畸形类型', () => {
    assert.equal(planListQuerySchema.parse({ billId: 12 }).billId, '12')
    const added = addPlanBodySchema.parse({ billId: 'b1', title: '买电脑', context: '预算8000', priority: 1, extra: 'x' })
    assert.equal(added.priority, '1')
    assert.equal((added as Record<string, unknown>).extra, 'x')

    assert.equal(errOf(addPlanBodySchema, { billId: 'b1', title: 't', context: 'c', priority: 0 }), '优先级不能为空')
    assert.equal(errOf(addPlanBodySchema, { billId: 'b1', title: 't', context: 'c', priority: '' }), '优先级不能为空')
    assert.equal(errOf(addPlanBodySchema, { billId: 'b1', title: 't', context: 'c', priority: '0' }), '优先级不能为空')
    assert.equal(errOf(addPlanBodySchema, {}), '账本id不能为空')
    assert.equal(errOf(editPlanBodySchema, { billId: 'b1' }), '计划id不能为空')
    assert.equal(errOf(deletePlanQuerySchema, { id: 'p1' }), '账本id不能为空')
  })
})
