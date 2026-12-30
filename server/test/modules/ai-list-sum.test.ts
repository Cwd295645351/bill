import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  FUND_COST_TYPE_ID,
  filterRowsForKind,
  listKindToType,
  observeList,
  sumMoneyOf
} from '../../modules/ai/tools/list-sum'

const rows = [
  { type: 1, costTypeId: FUND_COST_TYPE_ID, money: 1000 },
  { type: 1, costTypeId: '1001', money: 50 },
  { type: 2, costTypeId: null, money: 200 },
  { type: 1, costTypeId: '1002', money: 30 }
]

describe('ai list-sum 口径', () => {
  it('问支出与记账页支出一致（含类型基金 1015）', () => {
    assert.equal(listKindToType('expense'), 1)
    const expense = filterRowsForKind(rows, 'expense')
    assert.equal(expense.length, 3)
    assert.ok(expense.some((r) => r.costTypeId === FUND_COST_TYPE_ID))
    assert.equal(sumMoneyOf(expense), 1080)
  })

  it('问收入仅收入', () => {
    assert.equal(listKindToType('income'), 2)
    const income = filterRowsForKind(rows, 'income')
    assert.equal(income.length, 1)
    assert.equal(sumMoneyOf(income), 200)
  })

  it('未点明种类含全部可见流水（含基金）', () => {
    assert.equal(listKindToType('all'), undefined)
    const all = filterRowsForKind(rows, 'all')
    assert.equal(all.length, 4)
    assert.ok(all.some((r) => r.costTypeId === FUND_COST_TYPE_ID))
    assert.equal(sumMoneyOf(all), 1280)
  })

  it('items / total / sumMoney 同一过滤；截断不得把列出条相加当作合计', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      type: 1 as const,
      costTypeId: i === 0 ? FUND_COST_TYPE_ID : '1001',
      money: 10
    }))
    const filtered = filterRowsForKind(many, 'expense')
    const obs = observeList(filtered, 30, sumMoneyOf(filtered))
    assert.equal(obs.total, 40)
    assert.equal(obs.items.length, 30)
    assert.equal(obs.truncated, true)
    assert.equal(obs.sumMoney, 400)
    assert.notEqual(sumMoneyOf(obs.items), obs.sumMoney)
  })
})
