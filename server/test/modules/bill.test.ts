import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import Koa from 'koa'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { extractErrorMessage, validate, validated } from '../../http/validate'
import {
  billIdQuerySchema,
  createBillBodySchema,
  inviteBillBodySchema,
  joinBillBodySchema,
  quitBillBodySchema,
  renameBillBodySchema
} from '../../modules/bill/schema'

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

describe('bill schema & routes', () => {
  it('名称正则、保留「邀请码不能为空」、退出账本顺序', () => {
    assert.equal(createBillBodySchema.parse({ name: '家庭账本1' }).name, '家庭账本1')
    assert.equal(errOf(createBillBodySchema, { name: 'ab' }), '账本名称不符合规范')
    assert.equal(errOf(createBillBodySchema, { name: 12345 }), '账本名称不符合规范')
    assert.equal(errOf(renameBillBodySchema, { name: '家庭账本1' }), 'id不能为空')
    assert.equal(errOf(billIdQuerySchema, {}), 'id不能为空')
    assert.equal(errOf(inviteBillBodySchema, {}), 'id不能为空')
    // 客户端依赖文案必须保留
    assert.equal(errOf(joinBillBodySchema, {}), '邀请码不能为空')
    assert.equal(errOf(quitBillBodySchema, {}), 'id不能为空')
    assert.equal(errOf(quitBillBodySchema, { id: 'b1' }), 'userId不能为空')
  })

  it('FR-011：GET /bill 缺 id 返回 HTTP 200 + retCode: 1 + 「id不能为空」', async () => {
    const router = new KoaRouter({ prefix: '/api/v1/bill' })
    router.get('/', validate({ query: billIdQuerySchema, xss: true }), async (ctx) => {
      const { id } = validated(ctx, { query: billIdQuerySchema }).query
      ctx.body = new ResModel({ id }, '查看成功')
    })

    await withServer(
      (app) => app.use(router.routes()),
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/v1/bill`)
        assert.equal(res.status, 200)
        const json = (await res.json()) as { retCode: number; message: string; data: unknown }
        assert.equal(json.retCode, 1)
        assert.equal(json.message, 'id不能为空')
        assert.equal(json.data, null)
      }
    )
  })
})
