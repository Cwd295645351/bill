import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { parseOrFail } from '../../http/validate'
import { type HttpContext } from '../../types/domain'
import VERSION from '../../config/version'
import { currentUserId } from '../../http/current-user'
import { shanghaiDateTime } from './time-window'
import { requireAdmin } from './require-admin'
import { getOverview } from './overview-service'
import { listUsers, getUserDetail } from './user-service'
import { listBills, getBillDetail } from './bill-admin-service'
import { listAiAudits } from './audit-list-service'
import { listSecurityEvents } from './security-event-service'
import { listActionLogs } from './action-log-service'
import {
  listCatalogDefaults,
  createCatalogDefault,
  renameCatalogDefault,
  deleteCatalogDefault
} from './catalog-defaults-service'
import type {
  ActionLogListInput,
  ActionLogListResult,
  AiAuditListInput,
  AiAuditListResult,
  BillDetailResult,
  BillListInput,
  BillListResult,
  CatalogDefaultListInput,
  CatalogDefaultListResult,
  CreateCatalogDefaultResult,
  DeleteCatalogDefaultResult,
  OverviewResult,
  RenameCatalogDefaultResult,
  SecurityEventListInput,
  SecurityEventListResult,
  UserDetailResult,
  UserListInput,
  UserListResult
} from './types'
import {
  adminActionLogListQuerySchema,
  adminAiAuditListQuerySchema,
  adminCatalogDefaultListQuerySchema,
  adminCatalogDefaultParamsSchema,
  adminCreateCatalogDefaultBodySchema,
  adminIdParamsSchema,
  adminOverviewQuerySchema,
  adminPagedKeywordQuerySchema,
  adminRenameCatalogDefaultBodySchema,
  adminSecurityEventListQuerySchema
} from './schema'

const router = new KoaRouter({ prefix: `/api/${VERSION}/admin` })

const csvCell = (value: unknown) => {
  const text = value == null ? '' : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

const auditResultLabel = (row: { outcome: string; errorCategory: string }) => {
  if (row.errorCategory === 'aborted') return 'aborted'
  return row.outcome === 'success' ? 'success' : 'error'
}

router.get('/overview', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const query = parseOrFail(ctx, adminOverviewQuerySchema, ctx.query)
  if (!query) return
  const data: OverviewResult = await getOverview(query.range)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/users', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: UserListInput | null = parseOrFail(ctx, adminPagedKeywordQuerySchema, ctx.query)
  if (!input) return
  const data: UserListResult = await listUsers(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/users/:id', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const params = parseOrFail(ctx, adminIdParamsSchema, ctx.params)
  if (!params) return
  const data: UserDetailResult | null = await getUserDetail(params.id)
  if (!data) {
    ctx.body = new ResModel(null, '找不到用户', 'error')
    return
  }
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/bills', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: BillListInput | null = parseOrFail(ctx, adminPagedKeywordQuerySchema, ctx.query)
  if (!input) return
  const data: BillListResult = await listBills(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/bills/:id', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const params = parseOrFail(ctx, adminIdParamsSchema, ctx.params)
  if (!params) return
  const data: BillDetailResult | null = await getBillDetail(params.id)
  if (!data) {
    ctx.body = new ResModel(null, '找不到账本', 'error')
    return
  }
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/security-events', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: SecurityEventListInput | null = parseOrFail(ctx, adminSecurityEventListQuerySchema, ctx.query)
  if (!input) return
  const data: SecurityEventListResult = await listSecurityEvents(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/action-logs', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: ActionLogListInput | null = parseOrFail(ctx, adminActionLogListQuerySchema, ctx.query)
  if (!input) return
  const data: ActionLogListResult = await listActionLogs(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/ai-audits', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: AiAuditListInput | null = parseOrFail(ctx, adminAiAuditListQuerySchema, ctx.query)
  if (!input) return
  const data: AiAuditListResult = await listAiAudits(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/ai-audits/export', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const parsed = parseOrFail(ctx, adminAiAuditListQuerySchema, ctx.query)
  if (!parsed) return
  const input: AiAuditListInput = { ...parsed, exportMax: 5000 }
  const data = await listAiAudits(input)
  if (data.total > 5000) {
    ctx.set('X-Export-Truncated', '1')
    ctx.set('X-Export-Total', String(data.total))
  }
  const header = [
    '时间',
    '用户',
    '账本',
    '能力',
    '结果',
    '错误分类',
    'intent',
    '耗时',
    'Prompt Tokens',
    'Completion Tokens',
    'Total Tokens',
    '当日序号',
    '是否打上游'
  ]
  const lines = [
    header.join(','),
    ...data.list.map((row) =>
      [
        csvCell(shanghaiDateTime(row.createdAt)),
        csvCell(row.userName),
        csvCell(row.billName),
        csvCell(row.capability),
        csvCell(auditResultLabel(row)),
        csvCell(row.errorCategory),
        csvCell(row.intent),
        csvCell(row.durationMs),
        csvCell(row.promptTokens),
        csvCell(row.completionTokens),
        csvCell(row.totalTokens),
        csvCell(row.dailyCount),
        csvCell(row.upstreamRequested ? '是' : '否')
      ].join(',')
    )
  ]
  ctx.set('Content-Type', 'text/csv; charset=utf-8')
  ctx.set('Content-Disposition', 'attachment; filename="ai-audits.csv"')
  ctx.body = `\uFEFF${lines.join('\n')}`
})

router.get('/catalog-defaults', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: CatalogDefaultListInput | null = parseOrFail(ctx, adminCatalogDefaultListQuerySchema, ctx.query)
  if (!input) return
  const data: CatalogDefaultListResult = await listCatalogDefaults(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.post('/catalog-defaults', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const body = parseOrFail(ctx, adminCreateCatalogDefaultBodySchema, ctx.request.body ?? {})
  if (!body) return
  const [err, data] = await createCatalogDefault(body.kind, body.name, currentUserId(ctx) || '', body.nameEn)
  if (err || !data) {
    ctx.body = new ResModel(null, err || '创建失败', 'error')
    return
  }
  const created: CreateCatalogDefaultResult = data
  ctx.body = new ResModel(created, '创建成功')
})

router.put('/catalog-defaults/:kind/:id', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const params = parseOrFail(ctx, adminCatalogDefaultParamsSchema, ctx.params)
  if (!params) return
  const body = parseOrFail(ctx, adminRenameCatalogDefaultBodySchema, ctx.request.body ?? {})
  if (!body) return
  const [err] = await renameCatalogDefault(params.kind, params.id, body.name, currentUserId(ctx) || '', body.nameEn)
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  const updated: RenameCatalogDefaultResult = true
  ctx.body = new ResModel(updated, '更新成功')
})

router.post('/catalog-defaults/:kind/:id/delete', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const params = parseOrFail(ctx, adminCatalogDefaultParamsSchema, ctx.params)
  if (!params) return
  const [err] = await deleteCatalogDefault(params.kind, params.id, currentUserId(ctx) || '')
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  const deleted: DeleteCatalogDefaultResult = true
  ctx.body = new ResModel(deleted, '删除成功')
})

export default router

