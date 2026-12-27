import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import Koa from 'koa'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { extractErrorMessage, validate, validated } from '../../http/validate'
import {
  createOverviewRuleBodySchema,
  createTypeBodySchema,
  editOverviewRuleBodySchema,
  editTypeBodySchema,
  idAndBillIdBodySchema,
  overviewRuleYearlyListQuerySchema,
  saveOverviewRuleYearlyBodySchema
} from '../../modules/catalog/schema'

function errOf(schema: Parameters<typeof extractErrorMessage>[1], input: unknown): string {
  const res = (schema as { safeParse: (v: unknown) => { success: boolean; error?: { issues: any[] } } }).safeParse(input)
  assert.equal(res.success, false, `expected failure for ${JSON.stringify(input)}`)
  return extractErrorMessage(res.error!.issues, schema)
}

async function withServer(setup: (app: Koa) => void, fn: (baseUrl: string) => Promise<void>) {
  const app = new Koa()
  app.use(async (ctx, next) => {
    if (ctx.method === 'POST' || ctx.method === 'PUT') {
      const chunks: Buffer[] = []
      for await (const chunk of ctx.req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
      const raw = Buffer.concat(chunks).toString('utf8')
      ;(ctx.request as { body?: unknown }).body = raw ? JSON.parse(raw) : {}
    }
    await next()
  })
  setup(app)
  const server = http.createServer(app.callback())
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const addr = server.address()
  assert.ok(addr && typeof addr === 'object')
  const baseUrl = `http://127.0.0.1:${addr.port}`
  try {
    await fn(baseUrl)
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

describe('catalog schema & routes', () => {
  it('非字符串名称被拦截不抛 500，统一提示顺序与文案', () => {
    assert.deepEqual(createTypeBodySchema.parse({ billId: 1, name: '  餐饮  ' }), { billId: '1', name: '餐饮' })
    assert.equal(errOf(createTypeBodySchema, {}), '账本id不能为空')
    assert.equal(errOf(createTypeBodySchema, { billId: 'b1', name: { bad: true } }), '类型名称不能为空')
    assert.equal(errOf(createTypeBodySchema, { billId: 'b1', name: 123 }), '类型名称不能为空')
    assert.equal(errOf(createTypeBodySchema, { billId: 'b1', name: '   ' }), '类型名称不能为空')

    assert.equal(errOf(editTypeBodySchema, {}), '账本id不能为空')
    assert.equal(errOf(editTypeBodySchema, { billId: 'b1' }), 'id不能为空')
    assert.equal(errOf(idAndBillIdBodySchema, { billId: 'b1' }), 'id不能为空')

    assert.equal(createOverviewRuleBodySchema.parse({ billId: 'b1', name: '房租' }).billId, 'b1')
    assert.equal(errOf(editOverviewRuleBodySchema, { billId: 'b1' }), 'id不能为空')
    assert.equal(overviewRuleYearlyListQuerySchema.parse({ billId: 'b1', ruleId: 2, year: 2026 }).ruleId, '2')

    assert.equal(errOf(saveOverviewRuleYearlyBodySchema, {}), '账本id不能为空')
    assert.equal(errOf(saveOverviewRuleYearlyBodySchema, { billId: 'b1' }), '规则ID不能为空')
    assert.equal(errOf(saveOverviewRuleYearlyBodySchema, { billId: 'b1', ruleId: 'r1' }), '年份不能为空')
    assert.equal(saveOverviewRuleYearlyBodySchema.parse({ billId: 'b1', ruleId: 'r1', year: 2026 }).year, 2026)
  })

  it('SC-002：畸形对象入参返回 HTTP 200 业务错误，不触发 500', async () => {
    const router = new KoaRouter({ prefix: '/api/v1/billtype' })
    router.post('/costType/create', validate({ body: createTypeBodySchema }), async (ctx) => {
      const { billId, name } = validated(ctx, { body: createTypeBodySchema }).body
      ctx.body = new ResModel({ billId, name }, '新增成功')
    })

    await withServer(
      (app) => app.use(router.routes()),
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/v1/billtype/costType/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ billId: 'b1', name: { unexpected: true } })
        })
        assert.equal(res.status, 200)
        const json = (await res.json()) as { retCode: number; message: string }
        assert.equal(json.retCode, 1)
        assert.equal(json.message, '类型名称不能为空')
      }
    )
  })
})
