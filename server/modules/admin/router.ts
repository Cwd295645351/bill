import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { queryString, readBody, type HttpContext } from '../../types/domain'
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
  BillDetailInput,
  BillDetailResult,
  BillListInput,
  BillListResult,
  CatalogDefaultListInput,
  CatalogDefaultListResult,
  CreateCatalogDefaultInput,
  CreateCatalogDefaultResult,
  DeleteCatalogDefaultInput,
  DeleteCatalogDefaultResult,
  OverviewInput,
  OverviewResult,
  RenameCatalogDefaultInput,
  RenameCatalogDefaultResult,
  SecurityEventListInput,
  SecurityEventListResult,
  UserDetailInput,
  UserDetailResult,
  UserListInput,
  UserListResult
} from './types'

const router = new KoaRouter({ prefix: `/api/${VERSION}/admin` })

const truthy = (v: unknown) => v === true || v === 'true' || v === '1'

const parseMs = (raw: string | undefined) => {
  if (!raw) return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

const readAiAuditQuery = (ctx: HttpContext): AiAuditListInput => ({
  keyword: queryString(ctx.query.keyword) || '',
  outcome: queryString(ctx.query.outcome) || '',
  page: Number(queryString(ctx.query.page) || 1),
  pageSize: Number(queryString(ctx.query.pageSize) || 20),
  capability: queryString(ctx.query.capability) || undefined,
  errorCategory: queryString(ctx.query.errorCategory) || undefined,
  result: queryString(ctx.query.result) || undefined,
  billKeyword: queryString(ctx.query.billKeyword) || undefined,
  userId: queryString(ctx.query.userId) || undefined,
  beginDate: parseMs(queryString(ctx.query.beginDate)),
  endDate: parseMs(queryString(ctx.query.endDate)),
  range: queryString(ctx.query.range) || undefined,
  intent: queryString(ctx.query.intent) || undefined
})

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
  const raw = queryString(ctx.query.range)
  const input: OverviewInput = { range: raw === '30' ? 30 : 7 }
  const data: OverviewResult = await getOverview(input.range)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/users', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: UserListInput = {
    keyword: queryString(ctx.query.keyword) || '',
    includeDeleted: truthy(queryString(ctx.query.includeDeleted)),
    page: Number(queryString(ctx.query.page) || 1),
    pageSize: Number(queryString(ctx.query.pageSize) || 20)
  }
  const data: UserListResult = await listUsers(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/users/:id', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: UserDetailInput = { id: String(ctx.params.id || '') }
  const data: UserDetailResult | null = await getUserDetail(input.id)
  if (!data) {
    ctx.body = new ResModel(null, '找不到用户', 'error')
    return
  }
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/bills', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: BillListInput = {
    keyword: queryString(ctx.query.keyword) || '',
    includeDeleted: truthy(queryString(ctx.query.includeDeleted)),
    page: Number(queryString(ctx.query.page) || 1),
    pageSize: Number(queryString(ctx.query.pageSize) || 20)
  }
  const data: BillListResult = await listBills(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/bills/:id', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: BillDetailInput = { id: String(ctx.params.id || '') }
  const data: BillDetailResult | null = await getBillDetail(input.id)
  if (!data) {
    ctx.body = new ResModel(null, '找不到账本', 'error')
    return
  }
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/security-events', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: SecurityEventListInput = {
    beginDate: parseMs(queryString(ctx.query.beginDate)),
    endDate: parseMs(queryString(ctx.query.endDate)),
    range: queryString(ctx.query.range) || undefined,
    action: queryString(ctx.query.action) || undefined,
    outcome: queryString(ctx.query.outcome) || undefined,
    keyword: queryString(ctx.query.keyword) || undefined,
    userId: queryString(ctx.query.userId) || undefined,
    page: Number(queryString(ctx.query.page) || 1),
    pageSize: Number(queryString(ctx.query.pageSize) || 20)
  }
  const data: SecurityEventListResult = await listSecurityEvents(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/action-logs', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: ActionLogListInput = {
    scope: queryString(ctx.query.scope) || 'admin',
    action: queryString(ctx.query.action) || undefined,
    billId: queryString(ctx.query.billId) || undefined,
    beginDate: parseMs(queryString(ctx.query.beginDate)),
    endDate: parseMs(queryString(ctx.query.endDate)),
    range: queryString(ctx.query.range) || undefined,
    page: Number(queryString(ctx.query.page) || 1),
    pageSize: Number(queryString(ctx.query.pageSize) || 20)
  }
  const data: ActionLogListResult = await listActionLogs(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/ai-audits', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const data: AiAuditListResult = await listAiAudits(readAiAuditQuery(ctx))
  ctx.body = new ResModel(data, '查询成功')
})

router.get('/ai-audits/export', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input = readAiAuditQuery(ctx)
  input.exportMax = 5000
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
  const input: CatalogDefaultListInput = {
    kind: queryString(ctx.query.kind) || '',
    includeDeleted: truthy(queryString(ctx.query.includeDeleted))
  }
  const data: CatalogDefaultListResult = await listCatalogDefaults(input)
  ctx.body = new ResModel(data, '查询成功')
})

router.post('/catalog-defaults', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const body = readBody<CreateCatalogDefaultInput>(ctx)
  const [err, data] = await createCatalogDefault(
    String(body.kind || ''),
    String(body.name || ''),
    currentUserId(ctx) || ''
  )
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  const created: CreateCatalogDefaultResult = data
  ctx.body = new ResModel(created, '创建成功')
})

router.put('/catalog-defaults/:kind/:id', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const body = readBody<Pick<RenameCatalogDefaultInput, 'name'>>(ctx)
  const input: RenameCatalogDefaultInput = {
    kind: String(ctx.params.kind || ''),
    id: String(ctx.params.id || ''),
    name: String(body.name || '')
  }
  const [err] = await renameCatalogDefault(input.kind, input.id, input.name, currentUserId(ctx) || '')
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  const updated: RenameCatalogDefaultResult = true
  ctx.body = new ResModel(updated, '更新成功')
})

router.post('/catalog-defaults/:kind/:id/delete', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: DeleteCatalogDefaultInput = {
    kind: String(ctx.params.kind || ''),
    id: String(ctx.params.id || '')
  }
  const [err] = await deleteCatalogDefault(input.kind, input.id, currentUserId(ctx) || '')
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  const deleted: DeleteCatalogDefaultResult = true
  ctx.body = new ResModel(deleted, '删除成功')
})

export default router
