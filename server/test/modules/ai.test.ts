import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { extractErrorMessage } from '../../http/validate'
import {
  annualNarrativeBodySchema,
  chatAbortBodySchema,
  chatBillIdSchema,
  chatBodySchema,
  parseBatchInputSchema,
  parseOneInputSchema,
  putPreferencesFieldsSchema
} from '../../modules/ai/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

describe('ai schema', () => {
  it('parse-batch 与 parse-one 校验顺序与边界', () => {
    assert.equal(errOf(parseBatchInputSchema, { text: '   ' }), '解析内容不能为空')
    assert.equal(errOf(parseBatchInputSchema, { text: 'a'.repeat(20001) }), '解析内容不能超过 20000 个字符')
    assert.equal(errOf(parseBatchInputSchema, { text: '午饭 30', timezone: 'Bad/Zone' }), '时区不正确')
    assert.equal(
      errOf(parseBatchInputSchema, { text: Array.from({ length: 101 }, (_, i) => `项${i}`).join('\n') }),
      '每次最多解析 100 条记录'
    )
    assert.equal(errOf(parseBatchInputSchema, { text: 'a'.repeat(501) }), '每条记录不能超过 500 个字符')
    const batchOk = parseBatchInputSchema.parse({ text: '午饭 30\n打车 20' })
    assert.deepEqual(batchOk.lines, ['午饭 30', '打车 20'])

    assert.equal(errOf(parseOneInputSchema, { text: '' }), '解析内容不能为空')
    assert.equal(errOf(parseOneInputSchema, { text: 'a'.repeat(2001) }), '解析内容不能超过 2000 个字符')
    assert.equal(parseOneInputSchema.parse({ text: '  午饭 30  ' }).trimmed, '午饭 30')
  })

  it('annual-narrative / chat / abort / preferences', () => {
    assert.equal(errOf(annualNarrativeBodySchema, { year: 2026 }), '账本id不能为空')
    assert.equal(errOf(annualNarrativeBodySchema, { billId: 'b1', year: '1899' }), '年份不正确')
    assert.equal(annualNarrativeBodySchema.parse({ billId: 'b1', year: 2026 }).year, 2026)

    // chat：统一「账本id不能为空」、Unicode 码点长度、旧 content 兼容
    assert.equal(errOf(chatBodySchema, { messages: [] }), '账本id不能为空')
    assert.equal(errOf(chatBodySchema, { billId: 'b1', messages: [] }), '请输入问题')
    const over2000Emoji = '😀'.repeat(2001)
    assert.equal(
      errOf(chatBodySchema, {
        billId: 'b1',
        messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: over2000Emoji }] }]
      }),
      '问题不能超过 2000 字'
    )
    const ok2000Emoji = '😀'.repeat(2000)
    const chatOk = chatBodySchema.parse({
      billId: 'b1',
      messages: [{ id: '1', role: 'user', content: ok2000Emoji }]
    })
    assert.equal(chatOk.userText, ok2000Emoji)
    assert.equal(chatOk.timeZone, 'Asia/Shanghai')

    // abort 保留「账本和会话不能为空」
    assert.equal(errOf(chatAbortBodySchema, { billId: 'b1' }), '账本和会话不能为空')
    assert.equal(errOf(chatBillIdSchema, {}), '账本id不能为空')
    // quota 查询复用 chatBillIdSchema：缺 billId → 账本id不能为空
    assert.equal(errOf(chatBillIdSchema, { billId: '' }), '账本id不能为空')

    // preferences 保留「请至少提供一项偏好」，透传非法枚举
    assert.equal(errOf(putPreferencesFieldsSchema, {}), '请至少提供一项偏好')
    const prefOk = putPreferencesFieldsSchema.parse({ answerStyle: 'unknown_enum' })
    assert.equal(prefOk.answerStyle, 'unknown_enum')
  })
})
