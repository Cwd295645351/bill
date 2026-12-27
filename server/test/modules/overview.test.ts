import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractErrorMessage } from '../../http/validate'
import {
  annualReportQuerySchema,
  balanceQuerySchema,
  categoryRecordsQuerySchema,
  fiveYearCostQuerySchema,
  mobileOverviewQuerySchema,
  settlementBodySchema
} from '../../modules/overview/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

describe('overview schema', () => {
  it('统一「账本id不能为空」、时间戳、分账布尔、精确归属与年报', () => {
    assert.equal(errOf(balanceQuerySchema, {}), '账本id不能为空')
    const bal = balanceQuerySchema.parse({ billId: 'b1', beginDate: '2026-01-01', endDate: '2026-01-31' })
    assert.equal(typeof bal.beginDate, 'number')

    assert.equal(
      errOf(settlementBodySchema, { billId: 'b1', beginDate: '2026-01-01', endDate: '2026-01-31', cumulativeIncome: 'true' }),
      '按累计收入分参数不正确'
    )
    assert.equal(
      settlementBodySchema.parse({ billId: 'b1', beginDate: '2026-01-01', endDate: '2026-01-31' }).cumulativeIncome,
      false
    )

    // belongExact 为 false 时不校验 belongUserIds
    const recOff = categoryRecordsQuerySchema.parse({
      billId: 'b1',
      beginDate: '2026-01-01',
      endDate: '2026-01-31',
      costTypeId: 'c1',
      belongExact: 'false',
      belongUserIds: ',,bad,,'
    })
    assert.equal(recOff.belongExact, false)
    assert.equal(recOff.belongUserIds, undefined)

    assert.equal(
      errOf(categoryRecordsQuerySchema, {
        billId: 'b1',
        beginDate: '2026-01-01',
        endDate: '2026-01-31',
        costTypeId: 'c1',
        belongExact: 'true',
        belongUserIds: 'u1,u1'
      }),
      '归属人列表无效'
    )

    assert.equal(
      errOf(mobileOverviewQuerySchema, {
        billId: 'b1',
        beginDate: '2026-01-01',
        endDate: '2026-01-31',
        cumulativeIncome: ''
      }),
      '按累计收入分参数不正确'
    )
    assert.equal(errOf(fiveYearCostQuerySchema, {}), '账本id不能为空')

    const ar = annualReportQuerySchema.parse({ billId: 'b1', year: '2026' })
    assert.equal(ar.year, 2026)
    assert.equal(ar.timezone, 'Asia/Shanghai')
    assert.equal(errOf(annualReportQuerySchema, { billId: 'b1', year: '9999' }), '年份不正确')
    assert.equal(errOf(annualReportQuerySchema, { billId: 'b1', timezone: 'Bad/Zone' }), '时区不正确')
  })
})
