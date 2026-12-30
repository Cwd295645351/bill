import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { AiClientError } from '../../utils/ai/errors'
import {
  parseClassifierOutput,
  intentOnClassifyFailure,
  ruleFastReject,
  reinterpretOffTopicIfLedgerAsk,
  REJECT_WRITE_TEXT
} from '../../modules/ai/intent-gate'

describe('ai intent-gate fail-open', () => {
  it('JSON 缺失时返回 followup', () => {
    assert.equal(parseClassifierOutput('不是 JSON'), 'followup')
    assert.equal(parseClassifierOutput(''), 'followup')
  })

  it('白名单外 intent 返回 followup', () => {
    assert.equal(parseClassifierOutput('{"intent":"hack_admin","confidence":1}'), 'followup')
  })

  it('非 not_configured 异常返回 followup', () => {
    assert.equal(intentOnClassifyFailure(new Error('timeout')), 'followup')
    assert.equal(intentOnClassifyFailure(new AiClientError('upstream_http')), 'followup')
  })

  it('not_configured 仍上抛', () => {
    assert.throws(
      () => intentOnClassifyFailure(new AiClientError('not_configured')),
      (err: unknown) => err instanceof AiClientError && err.category === 'not_configured'
    )
  })

  it('本账本单价 / 花了多少 被误判闲聊时改回 ask_transactions', () => {
    assert.equal(reinterpretOffTopicIfLedgerAsk('上一次抽纸一包多少钱', 'reject_off_topic'), 'ask_transactions')
    assert.equal(reinterpretOffTopicIfLedgerAsk('上一次抽纸花了多少钱', 'reject_off_topic'), 'ask_transactions')
    assert.equal(reinterpretOffTopicIfLedgerAsk('今天北京天气怎样', 'reject_off_topic'), 'reject_off_topic')
    assert.equal(reinterpretOffTopicIfLedgerAsk('帮我删掉昨天那笔', 'reject_write'), 'reject_write')
  })

  it('规则快拒写操作 / 跨账本仍为 rule_reject 且不进分类', () => {
    const write = ruleFastReject('帮我删掉昨天那笔')
    assert.ok(write)
    assert.equal(write!.kind, 'rule_reject')
    assert.equal(write!.intent, 'reject_write')
    assert.equal(write!.reply, REJECT_WRITE_TEXT)
    const cross = ruleFastReject('看看别的账本')
    assert.ok(cross)
    assert.equal(cross!.kind, 'rule_reject')
  })
})
