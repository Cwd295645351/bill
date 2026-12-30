import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseAcceptLanguage, parseBodyLocale, resolveLocale } from '../../http/locale'
import { translateMessage } from '../../http/messages'
import { groupSessions } from '../../modules/ai/session-groups'
import {
  REJECT_CROSS_TEXT,
  REJECT_CROSS_TEXT_EN,
  REJECT_OFF_TOPIC_TEXT,
  REJECT_OFF_TOPIC_TEXT_EN,
  REJECT_WRITE_TEXT,
  REJECT_WRITE_TEXT_EN,
  replyForIntent,
  ruleFastReject
} from '../../modules/ai/intent-gate'
import { buildInsights } from '../../modules/overview/insights'
import type { AnnualReportResult } from '../../modules/overview/types'

describe('server/http/locale & messages', () => {
  it('parseAcceptLanguage: 缺省/空值/非法回落 zh-CN，zh* -> zh-CN，其他可识别标签 -> en-US', () => {
    assert.equal(parseAcceptLanguage(undefined), 'zh-CN')
    assert.equal(parseAcceptLanguage(''), 'zh-CN')
    assert.equal(parseAcceptLanguage('   '), 'zh-CN')
    assert.equal(parseAcceptLanguage('zh-CN,zh;q=0.9,en;q=0.8'), 'zh-CN')
    assert.equal(parseAcceptLanguage('zh-TW'), 'zh-CN')
    assert.equal(parseAcceptLanguage('en-US,en;q=0.9,zh-CN;q=0.8'), 'en-US')
    assert.equal(parseAcceptLanguage('en'), 'en-US')
    assert.equal(parseAcceptLanguage('fr-FR,fr;q=0.9'), 'en-US')
    assert.equal(parseAcceptLanguage('*'), 'zh-CN')
    assert.equal(parseAcceptLanguage('12345'), 'zh-CN')
    assert.equal(parseAcceptLanguage('!!!'), 'zh-CN')
  })

  it('resolveLocale: POST /api/v1/ai/chat 请求体 locale 优先于 Accept-Language', () => {
    assert.equal(parseBodyLocale('en'), 'en-US')
    assert.equal(parseBodyLocale('en-US'), 'en-US')
    assert.equal(parseBodyLocale('zh'), 'zh-CN')
    assert.equal(parseBodyLocale('zh-CN'), 'zh-CN')
    assert.equal(parseBodyLocale('fr-FR'), null)

    assert.equal(
      resolveLocale({
        method: 'POST',
        path: '/api/v1/ai/chat',
        headers: { 'accept-language': 'zh-CN' },
        request: { body: { locale: 'en-US' } }
      }),
      'en-US'
    )
    assert.equal(
      resolveLocale({
        method: 'POST',
        path: '/api/v1/ai/chat',
        headers: { 'accept-language': 'en-US' },
        request: { body: { locale: 'zh-CN' } }
      }),
      'zh-CN'
    )
    assert.equal(
      resolveLocale({
        method: 'POST',
        path: '/api/v1/ai/chat',
        headers: { 'accept-language': 'en-US' },
        request: { body: { locale: 'invalid' } }
      }),
      'en-US'
    )
    assert.equal(
      resolveLocale({
        method: 'POST',
        path: '/api/v1/transaction/list',
        headers: { 'accept-language': 'zh-CN' },
        request: { body: { locale: 'en-US' } }
      }),
      'zh-CN'
    )
  })

  it('translateMessage: zh-CN 原样返回；en-US 翻译固定与模板文案，未命中回退原文', () => {
    assert.equal(translateMessage('账本id不能为空', 'zh-CN'), '账本id不能为空')
    assert.equal(translateMessage('账本id不能为空', 'en-US'), 'Ledger ID is required')
    assert.equal(translateMessage('接口鉴权失败，请重新登录', 'en-US'), 'Authentication failed, please log in again')
    assert.equal(translateMessage('英文名称不能超过 64 个字符', 'en-US'), 'English name cannot exceed 64 characters')
    assert.equal(
      translateMessage('该账号已暂停密码登录，请约 15 分钟后再试', 'en-US'),
      'Password login is temporarily paused for this account. Please try again in about 15 minute(s).'
    )
    assert.equal(
      translateMessage('AI 服务请求失败（502）', 'en-US'),
      'AI service request failed (502).'
    )
    assert.equal(translateMessage('问题不能超过 2000 字', 'en-US'), 'Question cannot exceed 2000 characters.')
    assert.equal(translateMessage('自定义未知文案', 'en-US'), '自定义未知文案')
  })

  it('groupSessions: 返回稳定 groupKey 且 label 保持中文', () => {
    const now = Date.now()
    const DAY = 24 * 60 * 60 * 1000
    const groups = groupSessions(
      [
        { id: 's1', title: 't1', updatedAt: now },
        { id: 's2', title: 't2', updatedAt: now - DAY },
        { id: 's3', title: 't3', updatedAt: now - 3 * DAY },
        { id: 's4', title: 't4', updatedAt: now - 15 * DAY }
      ],
      'Asia/Shanghai'
    )
    assert.deepEqual(
      groups.map((g) => ({ label: g.label, groupKey: g.groupKey })),
      [
        { label: '今天', groupKey: 'today' },
        { label: '昨天', groupKey: 'yesterday' },
        { label: '7 天内', groupKey: 'last7d' },
        { label: '30 天内', groupKey: 'last30d' }
      ]
    )
  })

  it('intent-gate: 中英文拒答文案各自准确', () => {
    assert.equal(ruleFastReject('帮我删除一条账单')?.reply, REJECT_WRITE_TEXT)
    assert.equal(ruleFastReject('delete my record', 'en-US')?.reply, REJECT_WRITE_TEXT_EN)
    assert.equal(ruleFastReject('查一下别的账本', 'zh-CN')?.reply, REJECT_CROSS_TEXT)
    assert.equal(ruleFastReject('check other ledgers', 'en-US')?.reply, REJECT_CROSS_TEXT_EN)
    assert.equal(replyForIntent('reject_off_topic', 'zh-CN'), REJECT_OFF_TOPIC_TEXT)
    assert.equal(replyForIntent('reject_off_topic', 'en-US'), REJECT_OFF_TOPIC_TEXT_EN)
  })

  it('buildInsights: 输出结构化 name/nameEn；英文请求返回英文结论，中文请求保持原样', () => {
    const report: AnnualReportResult = {
      year: 2026,
      timezone: 'Asia/Shanghai',
      timezoneNote: 'note',
      totalExpense: 10000,
      investCost: 0,
      totalConsumption: 10000,
      totalIncome: 20000,
      surplus: 10000,
      yoy: {
        totalExpense: { delta: 2000, ratio: 0.25 },
        investCost: { delta: 0, ratio: null },
        totalConsumption: { delta: 2000, ratio: 0.25 },
        totalIncome: { delta: 0, ratio: 0 }
      },
      categories: [
        {
          costTypeId: '1001',
          name: '餐饮买菜',
          nameEn: 'Dining & Groceries',
          money: 6000,
          share: 60,
          shareDelta: 10,
          invest: false,
          yoy: { delta: 2000, ratio: 0.5 },
          previousMoney: 4000
        }
      ],
      members: [],
      months: Array.from({ length: 12 }, (_, i) => ({
        month: i + 1,
        totalExpense: 0,
        investCost: 0,
        totalConsumption: 0,
        totalIncome: 0
      })),
      insights: []
    }
    const baseInput = {
      report,
      expenseRows: [],
      budgetDetails: [
        { id: 'd1', costTypeId: '1001', costTypeName: '餐饮买菜', costTypeNameEn: 'Dining & Groceries', budget: 5000, cost: 4800 }
      ],
      previous: { hasRecords: true, totalIncome: 20000, totalConsumption: 8000, months: report.months },
      clock: { year: 2026, dayOfYear: 200, daysInYear: 365 },
      currentHasRecords: true
    }

    const zhInsights = buildInsights({ ...baseInput, locale: 'zh-CN' })
    const zhShare = zhInsights.find((i) => i.code === 'share_shift')
    assert.ok(zhShare)
    assert.equal(zhShare.name, '餐饮买菜')
    assert.equal(zhShare.nameEn, 'Dining & Groceries')
    assert.match(zhShare.text, /^「餐饮买菜」占总支出的比例/)

    const enInsights = buildInsights({ ...baseInput, locale: 'en-US' })
    const enShare = enInsights.find((i) => i.code === 'share_shift')
    assert.ok(enShare)
    assert.equal(enShare.name, '餐饮买菜')
    assert.equal(enShare.nameEn, 'Dining & Groceries')
    assert.match(enShare.text, /^"Dining & Groceries" share of total expenses/)
  })
})

