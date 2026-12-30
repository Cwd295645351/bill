import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  assembleCitations,
  buildChartFromToolResults,
  stripUnsafeAssistantText,
  validateCitations,
  type ToolObservation
} from '../../modules/ai/citations'

const annualObs = (categories: { name: string; money: number }[], extra?: Record<string, unknown>): ToolObservation => ({
  toolName: 'get_annual_report',
  output: { ok: true, year: 2026, data: { year: 2026, categories, months: [], ...extra } }
})

describe('ai citations', () => {
  it('items.length < 2 不出图', () => {
    const chart = buildChartFromToolResults([annualObs([{ name: '餐饮', money: 10 }])])
    assert.equal(chart, null)
  })

  it('明细清单 / 单笔数字 chart 为 null', () => {
    const list: ToolObservation = {
      toolName: 'list_transactions',
      output: {
        ok: true,
        data: { total: 40, sumMoney: 900, items: [{ id: '1', money: 10 }] }
      }
    }
    assert.equal(buildChartFromToolResults([list]), null)
    const one: ToolObservation = {
      toolName: 'get_overview_balance',
      output: { ok: true, rangeLabel: '这个月', data: { consumptionCost: 100 } }
    }
    assert.equal(buildChartFromToolResults([one]), null)
  })

  it('一轮一张且优先级为分类结构 > 近几月对比 > 成员净额 > 四笔钱', () => {
    const mixed: ToolObservation[] = [
      {
        toolName: 'get_asset_summary',
        output: {
          ok: true,
          fourMoney: [
            { name: '活钱', amount: 1 },
            { name: '稳健', amount: 2 }
          ]
        }
      },
      {
        toolName: 'get_settlement',
        output: {
          ok: true,
          rangeLabel: '这个月',
          memberNets: [
            { name: '甲', net: 10 },
            { name: '乙', net: -10 }
          ]
        }
      },
      {
        toolName: 'get_overview_balance',
        output: { ok: true, rangeLabel: '10月', data: { consumptionCost: 1 } }
      },
      {
        toolName: 'get_overview_balance',
        output: { ok: true, rangeLabel: '11月', data: { consumptionCost: 2 } }
      },
      annualObs([
        { name: '餐饮', money: 100 },
        { name: '交通', money: 40 }
      ])
    ]
    const chart = buildChartFromToolResults(mixed)
    assert.ok(chart)
    assert.equal(chart!.kind, 'structure')
    assert.equal(chart!.title, '支出分类')
  })

  it('非法 kind / 非有限数字丢弃图；version 必须为 1', () => {
    const bad = validateCitations({
      version: 9,
      chart: { kind: 'pie', title: 'x', timeLabel: 'y', items: [{ name: 'a', amount: NaN }] },
      sources: []
    })
    assert.equal(bad.version, 1)
    assert.equal(bad.chart, null)
  })

  it('用户消息或助手正文中的 mermaid 不得进入 chart', () => {
    const fromText: ToolObservation = {
      toolName: 'user',
      output: { ok: true, mermaid: '```mermaid\npie\n```' }
    }
    assert.equal(buildChartFromToolResults([fromText]), null)
    const stripped = stripUnsafeAssistantText('说明\n```mermaid\npie title x\n```\n尾')
    assert.equal(stripped.includes('mermaid'), false)
    assert.ok(stripped.includes('说明'))
  })

  it('assemble 出图但不生成核对入口', () => {
    const payload = assembleCitations([
      annualObs([
        { name: '餐饮', money: 100 },
        { name: '交通', money: 40 }
      ]),
      {
        toolName: 'list_transactions',
        output: { ok: true, beginDate: Date.now(), type: 'expense', belongUserId: 'u1', data: { total: 1 } }
      },
      {
        toolName: 'get_open_plans',
        output: { ok: true, count: 1 }
      }
    ])
    assert.equal(payload.version, 1)
    assert.ok(payload.chart)
    assert.equal(payload.sources.length, 0)
  })

  it('任何工具结果都不生成核对入口', () => {
    const payload = assembleCitations([
      {
        toolName: 'get_overview_balance',
        output: { ok: true, beginDate: 10, endDate: 20, data: { consumptionCost: 1 } }
      },
      { toolName: 'get_budget_status', output: { ok: true, year: 2026 } },
      { toolName: 'get_open_plans', output: { ok: true, count: 1 } }
    ])
    assert.equal(payload.sources.length, 0)
  })

  it('历史 citations 中的核对入口在校验时丢弃', () => {
    const payload = validateCitations({
      version: 1,
      chart: null,
      sources: [
        { page: 'overview', label: '去概览核对' },
        { page: 'record', label: '去记账核对', beginDate: '2026-12-01' }
      ]
    })
    assert.equal(payload.sources.length, 0)
  })
})
