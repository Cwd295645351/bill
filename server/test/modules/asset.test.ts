import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  addAssetRecordBodySchema,
  addMemberBodySchema,
  assetListQuerySchema,
  assetRecordsQuerySchema,
  editAssetBodySchema,
  retirePlanQuerySchema
} from '../../modules/asset/schema'

describe('asset schema', () => {
  it('asset 接受数字/字符串编号并透传业务字段', () => {
    const m = addMemberBodySchema.parse({ billId: 88, name: 'Wade' })
    assert.equal(m.billId, '88')
    assert.equal((m as Record<string, unknown>).name, 'Wade')
    assert.equal(editAssetBodySchema.parse({ id: 9, name: '招商银行' }).id, '9')
    assert.equal(addAssetRecordBodySchema.parse({ assetId: 10, amount: 1000 }).assetId, '10')
    assert.equal(assetRecordsQuerySchema.parse({ assetId: 'a1' }).page, undefined)
    assert.equal(assetListQuerySchema.parse({ billId: 'b1', memberId: 2 }).memberId, '2')
    assert.equal(retirePlanQuerySchema.parse({ billId: 'b1', skipIdle: 'true' }).skipIdle, 'true')
  })
})
