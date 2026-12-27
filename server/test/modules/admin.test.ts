import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import Koa from 'koa'
import KoaRouter from 'koa-router'
import { z } from 'zod'
import { ResModel } from '../../http/res-model'
import { billIdSchema, extractErrorMessage, idSchema, parseOrFail } from '../../http/validate'
import type { HttpContext } from '../../types/domain'
import {
  adminAiAuditListQuerySchema,
  adminCatalogDefaultParamsSchema,
  adminCreateCatalogDefaultBodySchema,
  adminIdParamsSchema,
  adminOverviewQuerySchema,
  adminPagedKeywordQuerySchema,
  adminSecurityEventListQuerySchema
} from '../../modules/admin/schema'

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

describe('admin schema & routes', () => {
  it('admin 分页/布尔/时间戳归一化，且拦截畸形对象类型', () => {
    assert.equal(adminOverviewQuerySchema.parse({ range: '30' }).range, 30)
    assert.equal(adminOverviewQuerySchema.parse({ range: '99' }).range, 7)

    const paged = adminPagedKeywordQuerySchema.parse({ includeDeleted: '1', page: 'abc', pageSize: '999' })
    assert.equal(paged.includeDeleted, true)
    assert.equal(paged.page, 1)
    assert.equal(paged.pageSize, 100)

    const sec = adminSecurityEventListQuerySchema.parse({ beginDate: 'not-num', endDate: '1700000000000' })
    assert.equal(sec.beginDate, undefined)
    assert.equal(sec.endDate, 1700000000000)

    const aud = adminAiAuditListQuerySchema.parse({ page: '0', pageSize: '0' })
    assert.equal(aud.page, 1)
    assert.equal(aud.pageSize, 20)

    assert.equal(errOf(adminIdParamsSchema, {}), 'id不能为空')
    assert.equal(errOf(adminCatalogDefaultParamsSchema, { kind: 'cost' }), 'id不能为空')
    assert.equal(adminCreateCatalogDefaultBodySchema.parse({}).kind, '')
    assert.equal(errOf(adminCreateCatalogDefaultBodySchema, { kind: { bad: 1 } }), '参数不正确')
    assert.equal(errOf(adminCreateCatalogDefaultBodySchema, { kind: 'cost', name: ['bad'] }), '参数不正确')
  })

  it('FR-007：顺序敏感接口先鉴权再执行 parseOrFail', async () => {
    const order: string[] = []
    const router = new KoaRouter({ prefix: '/api/v1/admin' })
    const schema = z.looseObject({ billId: billIdSchema, id: idSchema() })

    router.post('/protected', async (ctx: HttpContext) => {
      order.push('guard')
      const isAdmin = ctx.headers['x-admin'] === '1'
      if (!isAdmin) {
        ctx.body = new ResModel(null, '无权访问', 'error')
        return
      }
      order.push('validate')
      const parsed = parseOrFail(ctx, schema, ctx.request.body ?? {})
      if (!parsed) return
      ctx.body = new ResModel(parsed, 'ok')
    })

    await withServer(
      (app) => app.use(router.routes()),
      async (baseUrl) => {
        const res1 = await fetch(`${baseUrl}/api/v1/admin/protected`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        })
        assert.equal(res1.status, 200)
        const json1 = (await res1.json()) as { retCode: number; message: string }
        assert.equal(json1.retCode, 1)
        assert.equal(json1.message, '无权访问')
        assert.deepEqual(order, ['guard'])

        order.length = 0
        const res2 = await fetch(`${baseUrl}/api/v1/admin/protected`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-admin': '1' },
          body: JSON.stringify({})
        })
        assert.equal(res2.status, 200)
        const json2 = (await res2.json()) as { retCode: number; message: string }
        assert.equal(json2.retCode, 1)
        assert.equal(json2.message, '账本id不能为空')
        assert.deepEqual(order, ['guard', 'validate'])
      }
    )
  })
})
