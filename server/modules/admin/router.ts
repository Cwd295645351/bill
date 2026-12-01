import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { queryString, readBody, type HttpContext } from '../../types/domain'
import VERSION from '../../config/version'
import { requireAdmin } from './require-admin'
import { getOverview } from './overview-service'
import { listUsers, getUserDetail } from './user-service'
import { listBills, getBillDetail } from './bill-admin-service'
import { listAiAudits } from './audit-list-service'
import {
  listCatalogDefaults,
  createCatalogDefault,
  renameCatalogDefault,
  deleteCatalogDefault
} from './catalog-defaults-service'
import type {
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
  UserDetailInput,
  UserDetailResult,
  UserListInput,
  UserListResult
} from './types'

const router = new KoaRouter({ prefix: `/api/${VERSION}/admin` })

const truthy = (v: unknown) => v === true || v === 'true' || v === '1'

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

router.get('/ai-audits', async (ctx: HttpContext) => {
  if (!(await requireAdmin(ctx))) return
  const input: AiAuditListInput = {
    keyword: queryString(ctx.query.keyword) || '',
    outcome: queryString(ctx.query.outcome) || '',
    page: Number(queryString(ctx.query.page) || 1),
    pageSize: Number(queryString(ctx.query.pageSize) || 20)
  }
  const data: AiAuditListResult = await listAiAudits(input)
  ctx.body = new ResModel(data, '查询成功')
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
  const [err, data] = await createCatalogDefault(String(body.kind || ''), String(body.name || ''))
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
  const [err] = await renameCatalogDefault(input.kind, input.id, input.name)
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
  const [err] = await deleteCatalogDefault(input.kind, input.id)
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  const deleted: DeleteCatalogDefaultResult = true
  ctx.body = new ResModel(deleted, '删除成功')
})

export default router
