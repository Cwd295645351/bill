import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import {
  VALIDATION_MSG,
  adminBoolSchema,
  billIdSchema,
  boolStringSchema,
  commaIdsSchema,
  extractErrorMessage,
  idSchema,
  moneyLikeSchema,
  numericOrStringSchema,
  optionalIdSchema,
  pageSchema,
  pageSizeSchema,
  parseOrFail,
  pickSingleUploadFile,
  pickUploadFiles,
  queryTextSchema,
  requiredTextSchema,
  timestampSchema,
  timezoneSchema,
  trimmedRequiredTextSchema,
  validate,
  validated,
  yearSchema
} from '../../http/validate'
import { ResModel } from '../../http/res-model'
import type { HttpContext } from '../../types/domain'

function createMockCtx(overrides: {
  body?: unknown
  query?: Record<string, unknown>
  params?: Record<string, unknown>
  files?: Record<string, unknown>
} = {}): HttpContext {
  const query = overrides.query ?? {}
  return {
    status: 200,
    body: undefined,
    query,
    params: overrides.params ?? {},
    request: {
      body: overrides.body,
      query,
      files: overrides.files
    }
  } as unknown as HttpContext
}

describe('server/http/validate/common', () => {
  it('idSchema / billIdSchema 接受非空字符串与有限非零数字，拒绝空值与畸形类型', () => {
    assert.equal(idSchema().parse('abc'), 'abc')
    assert.equal(idSchema().parse(12345), '12345')
    assert.equal(billIdSchema.parse(99), '99')

    for (const bad of ['', '   ', 0, NaN, Infinity, null, undefined, {}, [], true]) {
      const res = billIdSchema.safeParse(bad)
      assert.equal(res.success, false, `expected failure for ${JSON.stringify(bad)}`)
      if (!res.success) {
        assert.equal(extractErrorMessage(res.error.issues), VALIDATION_MSG.BILL_ID_REQUIRED)
      }
    }
  })

  it('optionalIdSchema 空值返回 undefined，数字转字符串，畸形类型报错', () => {
    const s = optionalIdSchema()
    assert.equal(s.parse(undefined), undefined)
    assert.equal(s.parse(null), undefined)
    assert.equal(s.parse(''), undefined)
    assert.equal(s.parse('u1'), 'u1')
    assert.equal(s.parse(42), '42')
    assert.equal(s.safeParse({ a: 1 }).success, false)
    assert.equal(s.safeParse(['1']).success, false)
  })

  it('requiredTextSchema 不 trim；trimmedRequiredTextSchema 先判字符串再 trim', () => {
    assert.equal(requiredTextSchema('必填').parse('  abc  '), '  abc  ')
    assert.equal(requiredTextSchema('必填').safeParse('').success, false)
    assert.equal(requiredTextSchema('必填').safeParse(123).success, false)

    assert.equal(trimmedRequiredTextSchema('名称不能为空').parse('  餐饮  '), '餐饮')
    assert.equal(trimmedRequiredTextSchema('名称不能为空').safeParse('   ').success, false)
    assert.equal(trimmedRequiredTextSchema('名称不能为空').safeParse({ a: 1 }).success, false)
    assert.equal(trimmedRequiredTextSchema('名称不能为空').safeParse(123).success, false)
  })

  it('yearSchema 区分缺失与格式错误', () => {
    const s = yearSchema()
    assert.equal(s.parse('2026'), '2026')
    assert.equal(s.parse(2026), '2026')

    const missing = s.safeParse('')
    assert.equal(missing.success, false)
    if (!missing.success) assert.equal(extractErrorMessage(missing.error.issues), '年份不能为空')

    for (const bad of ['202', '20266', 'abcd', {}, []]) {
      const invalid = s.safeParse(bad)
      assert.equal(invalid.success, false)
      if (!invalid.success) assert.equal(extractErrorMessage(invalid.error.issues), '年份不正确')
    }
  })

  it('timestampSchema 兼容秒/毫秒/数字串/日期串并区分缺失与非法', () => {
    const s = timestampSchema('开始时间不能为空', '开始时间不正确')
    assert.equal(s.parse(1700000000), 1700000000000)
    assert.equal(s.parse('1700000000000'), 1700000000000)
    assert.equal(typeof s.parse('2026-01-01'), 'number')

    const missing = s.safeParse(undefined)
    assert.equal(missing.success, false)
    if (!missing.success) assert.equal(extractErrorMessage(missing.error.issues), '开始时间不能为空')

    const invalid = s.safeParse('not-a-date')
    assert.equal(invalid.success, false)
    if (!invalid.success) assert.equal(extractErrorMessage(invalid.error.issues), '开始时间不正确')

    const objInvalid = s.safeParse({ a: 1 })
    assert.equal(objInvalid.success, false)
    if (!objInvalid.success) assert.equal(extractErrorMessage(objInvalid.error.issues), '开始时间不正确')
  })

  it('moneyLikeSchema 与 numericOrStringSchema 绝不把空串误转成 0', () => {
    const m = moneyLikeSchema('金额不能为空')
    assert.equal(m.parse(100), 100)
    assert.equal(m.parse('12.5'), '12.5')
    assert.equal(m.safeParse(0).success, false)
    assert.equal(m.safeParse('').success, false)
    assert.equal(m.safeParse({}).success, false)

    const n = numericOrStringSchema('年份不能为空')
    assert.equal(n.parse(0), 0)
    assert.equal(n.parse('2026'), '2026')
    assert.equal(n.safeParse('').success, false)
    assert.equal(n.safeParse(undefined).success, false)
  })

  it('pageSchema / pageSizeSchema / boolStringSchema / adminBoolSchema / queryTextSchema', () => {
    assert.equal(pageSchema(1, 1).parse('abc'), 1)
    assert.equal(pageSchema(1, 1).parse('-5'), 1)
    assert.equal(pageSchema(1, 1).parse('3'), 3)

    assert.equal(pageSizeSchema(20, 1, 100).parse('abc'), 20)
    assert.equal(pageSizeSchema(20, 1, 100).parse('500'), 100)
    assert.equal(pageSizeSchema(20, 1, 100).parse('50'), 50)

    assert.equal(boolStringSchema().parse('true'), true)
    assert.equal(boolStringSchema().parse('false'), false)
    assert.equal(boolStringSchema().parse(undefined), false)
    assert.equal(boolStringSchema('布尔错误').safeParse('yes').success, false)

    assert.equal(adminBoolSchema.parse(true), true)
    assert.equal(adminBoolSchema.parse('true'), true)
    assert.equal(adminBoolSchema.parse('1'), true)
    assert.equal(adminBoolSchema.parse('0'), false)
    assert.equal(adminBoolSchema.parse(undefined), false)

    assert.equal(queryTextSchema.parse('abc'), 'abc')
    assert.equal(queryTextSchema.parse(['a', 'b']), undefined)
  })

  it('timezoneSchema 与 commaIdsSchema', () => {
    const tz = timezoneSchema()
    assert.equal(tz.parse(undefined), 'Asia/Shanghai')
    assert.equal(tz.parse('America/New_York'), 'America/New_York')
    const badTz = tz.safeParse('Mars/Olympus')
    assert.equal(badTz.success, false)
    if (!badTz.success) assert.equal(extractErrorMessage(badTz.error.issues), '时区不正确')

    const c = commaIdsSchema()
    assert.deepEqual(c.parse(''), [])
    assert.deepEqual(c.parse('u1, u2'), ['u1', 'u2'])
    assert.equal(c.safeParse('u1,,u2').success, false)
    assert.equal(c.safeParse('u1,u1').success, false)
  })
})

describe('server/http/validate/parse & middleware & upload', () => {
  it('parseOrFail 按字段声明顺序挑选首条中文提示，并对英文默认报错做中文兜底', () => {
    const orderedSchema = z.looseObject({
      first: idSchema('第一个必填'),
      second: idSchema('第二个必填')
    })
    const ctx1 = createMockCtx()
    const out1 = parseOrFail(ctx1, orderedSchema, {})
    assert.equal(out1, null)
    assert.ok(ctx1.body instanceof ResModel)
    assert.equal((ctx1.body as ResModel).retCode, 1)
    assert.equal((ctx1.body as ResModel).message, '第一个必填')

    // Zod 默认英文报错兜底
    const englishSchema = z.looseObject({ count: z.number() })
    const ctx2 = createMockCtx()
    const out2 = parseOrFail(ctx2, englishSchema, { count: 'not-a-number' })
    assert.equal(out2, null)
    assert.equal((ctx2.body as ResModel).retCode, 1)
    assert.equal((ctx2.body as ResModel).message, '参数不正确')
  })

  it('validate 中间件：失败阻断 next() 且返回 HTTP 200 + retCode:1；成功保留未知字段并按选项执行 xss', async () => {
    const schema = z.looseObject({
      id: idSchema('id不能为空'),
      name: requiredTextSchema('名称不能为空')
    })

    // 失败场景：阻断 next
    let called = false
    const badCtx = createMockCtx({ body: { name: 'ok' } })
    await validate({ body: schema, xss: true })(badCtx, async () => {
      called = true
    })
    assert.equal(called, false)
    assert.equal(badCtx.status, 200)
    assert.equal((badCtx.body as ResModel).retCode, 1)
    assert.equal((badCtx.body as ResModel).message, 'id不能为空')

    // 成功场景 + xss: true + 未知字段透传
    let nextCalled = false
    const okCtx = createMockCtx({
      body: { id: 101, name: '<script>alert(1)</script>abc', extraField: 'keep-me' }
    })
    await validate({ body: schema, xss: true })(okCtx, async () => {
      nextCalled = true
      const { body } = validated(okCtx, { body: schema })
      assert.equal(body.id, '101')
      assert.equal((body as Record<string, unknown>).extraField, 'keep-me')
      assert.ok(!body.name.includes('<script>'))
    })
    assert.equal(nextCalled, true)

    // xss 关闭时保留原始内容
    const rawCtx = createMockCtx({ body: { id: '1', name: '<b>raw</b>' } })
    await validate({ body: schema })(rawCtx, async () => {
      const { body } = validated(rawCtx, { body: schema })
      assert.equal(body.name, '<b>raw</b>')
    })
  })

  it('upload 提取工具：单文件、多文件数组、缺失文件', () => {
    const f1 = { filepath: '/tmp/1.png', size: 100 }
    const f2 = { filepath: '/tmp/2.png', size: 200 }

    assert.deepEqual(pickSingleUploadFile(createMockCtx({ files: { file: f1 } })), f1)
    assert.deepEqual(pickSingleUploadFile(createMockCtx({ files: { file: [f1, f2] } })), f1)
    assert.equal(pickSingleUploadFile(createMockCtx()), undefined)

    assert.deepEqual(pickUploadFiles(createMockCtx({ files: { file: f1 } })), [f1])
    assert.deepEqual(pickUploadFiles(createMockCtx({ files: { file: [f1, f2] } })), [f1, f2])
    assert.deepEqual(pickUploadFiles(createMockCtx()), [])
  })
})
