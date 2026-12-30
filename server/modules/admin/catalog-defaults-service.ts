import { and, asc, count, eq, ne } from 'drizzle-orm'
import { catalogDefaults, db } from '../../database/index'
import { writeActionLog } from '../../utils/ops-record'
import type { CatalogDefaultListInput, CatalogDefaultListResult, CreateCatalogDefaultResult } from './types'

type CatalogKind = 'cost' | 'income' | 'pay_method'

const KINDS: CatalogKind[] = ['cost', 'income', 'pay_method']

const isKind = (v: string): v is CatalogKind => KINDS.includes(v as CatalogKind)

const parseNameEn = (raw: unknown): readonly [string, null] | readonly [null, string | null] => {
  if (raw === undefined || raw === null) return [null, null] as const
  if (typeof raw !== 'string') return ['参数不正确', null] as const
  const trimmed = raw.trim()
  if (!trimmed) return [null, null] as const
  if (trimmed.length > 64) return ['英文名称不能超过 64 个字符', null] as const
  return [null, trimmed] as const
}

/** 新建账本用：未删除模板 */
const listActiveCatalogDefaults = async () => {
  const rows = await db
    .select({
      kind: catalogDefaults.kind,
      id: catalogDefaults.id,
      name: catalogDefaults.name,
      nameEn: catalogDefaults.nameEn
    })
    .from(catalogDefaults)
    .where(eq(catalogDefaults.isDel, false))
    .orderBy(asc(catalogDefaults.id))
  return {
    cost: rows
      .filter((row) => row.kind === 'cost')
      .map((row) => ({ id: row.id, name: row.name, nameEn: row.nameEn ?? null })),
    income: rows
      .filter((row) => row.kind === 'income')
      .map((row) => ({ id: row.id, name: row.name, nameEn: row.nameEn ?? null })),
    pay_method: rows
      .filter((row) => row.kind === 'pay_method')
      .map((row) => ({ id: row.id, name: row.name, nameEn: row.nameEn ?? null }))
  }
}

const listCatalogDefaults = async (opts: CatalogDefaultListInput): Promise<CatalogDefaultListResult> => {
  const filters = []
  if (opts.kind && isKind(opts.kind)) filters.push(eq(catalogDefaults.kind, opts.kind))
  if (!opts.includeDeleted) filters.push(eq(catalogDefaults.isDel, false))
  const rows = await db
    .select({
      kind: catalogDefaults.kind,
      id: catalogDefaults.id,
      name: catalogDefaults.name,
      nameEn: catalogDefaults.nameEn,
      isDel: catalogDefaults.isDel
    })
    .from(catalogDefaults)
    .where(and(...filters))
    .orderBy(asc(catalogDefaults.kind), asc(catalogDefaults.id))
  return rows.map((row) => ({
    kind: row.kind,
    id: row.id,
    name: row.name,
    nameEn: row.nameEn ?? null,
    isDel: row.isDel
  }))
}

const nextIdForKind = async (kind: CatalogKind) => {
  const rows = await db.select({ id: catalogDefaults.id }).from(catalogDefaults).where(eq(catalogDefaults.kind, kind))
  let max = kind === 'cost' ? 1000 : kind === 'income' ? 2000 : 3000
  for (const row of rows) {
    const n = Number.parseInt(String(row.id), 10)
    if (Number.isFinite(n) && n > max) max = n
  }
  return String(max + 1)
}

const createCatalogDefault = async (
  kind: string,
  name: string,
  actorUserId?: string,
  nameEn?: string | null
) => {
  if (!isKind(kind)) return ['类型种类无效', null] as const
  const trimmed = String(name || '').trim()
  if (!trimmed) return ['名称不能为空', null] as const
  if (trimmed.length > 64) return ['名称不能超过 64 个字符', null] as const
  const [enErr, normalizedNameEn] = parseNameEn(nameEn)
  if (enErr) return [enErr, null] as const
  const [dup] = await db
    .select({ id: catalogDefaults.id })
    .from(catalogDefaults)
    .where(and(eq(catalogDefaults.kind, kind), eq(catalogDefaults.name, trimmed), eq(catalogDefaults.isDel, false)))
    .limit(1)
  if (dup) return ['同类未删除项中名称已存在', null] as const
  const id = await nextIdForKind(kind)
  await db.insert(catalogDefaults).values({ kind, id, name: trimmed, nameEn: normalizedNameEn, isDel: false })
  if (actorUserId) {
    const summary = normalizedNameEn ? `${trimmed} (${normalizedNameEn})` : trimmed
    writeActionLog({
      scope: 'admin',
      action: 'catalog_create',
      actorUserId,
      targetKind: kind,
      targetId: id,
      summary: summary.length > 256 ? summary.slice(0, 256) : summary
    })
  }
  const created = {
    kind,
    id,
    name: trimmed,
    nameEn: normalizedNameEn,
    isDel: false
  } satisfies CreateCatalogDefaultResult
  return [null, created] as const
}

const renameCatalogDefault = async (
  kind: string,
  id: string,
  name: string,
  actorUserId?: string,
  nameEn?: string | null
) => {
  if (!isKind(kind)) return ['类型种类无效', null] as const
  const trimmed = String(name || '').trim()
  if (!trimmed) return ['名称不能为空', null] as const
  if (trimmed.length > 64) return ['名称不能超过 64 个字符', null] as const
  const hasExplicitNameEn = nameEn !== undefined
  const [enErr, parsedNameEn] = hasExplicitNameEn ? parseNameEn(nameEn) : ([null, null] as const)
  if (enErr) return [enErr, null] as const
  const [row] = await db
    .select({
      isDel: catalogDefaults.isDel,
      name: catalogDefaults.name,
      nameEn: catalogDefaults.nameEn
    })
    .from(catalogDefaults)
    .where(and(eq(catalogDefaults.kind, kind), eq(catalogDefaults.id, id)))
    .limit(1)
  if (!row) return ['找不到该项', null] as const
  if (row.isDel) return ['已删除项不可改名', null] as const
  const [dup] = await db
    .select({ id: catalogDefaults.id })
    .from(catalogDefaults)
    .where(
      and(
        eq(catalogDefaults.kind, kind),
        eq(catalogDefaults.name, trimmed),
        eq(catalogDefaults.isDel, false),
        ne(catalogDefaults.id, id)
      )
    )
    .limit(1)
  if (dup) return ['同类未删除项中名称已存在', null] as const

  const nameChanged = row.name !== trimmed
  const prevNameEn = row.nameEn ?? null
  const nextNameEn = hasExplicitNameEn ? parsedNameEn : nameChanged ? null : prevNameEn

  await db
    .update(catalogDefaults)
    .set({ name: trimmed, nameEn: nextNameEn })
    .where(and(eq(catalogDefaults.kind, kind), eq(catalogDefaults.id, id)))
  if (actorUserId) {
    const parts: string[] = []
    if (nameChanged || prevNameEn === nextNameEn) {
      parts.push(`${row.name} → ${trimmed}`)
    }
    if (prevNameEn !== nextNameEn) {
      parts.push(`EN: ${prevNameEn ?? '∅'} → ${nextNameEn ?? '∅'}`)
    }
    const summary = parts.join('；')
    writeActionLog({
      scope: 'admin',
      action: 'catalog_rename',
      actorUserId,
      targetKind: kind,
      targetId: id,
      summary: summary.length > 256 ? summary.slice(0, 256) : summary
    })
  }
  return [null, true] as const
}

const deleteCatalogDefault = async (kind: string, id: string, actorUserId?: string) => {
  if (!isKind(kind)) return ['类型种类无效', null] as const
  const [row] = await db
    .select({ isDel: catalogDefaults.isDel, name: catalogDefaults.name })
    .from(catalogDefaults)
    .where(and(eq(catalogDefaults.kind, kind), eq(catalogDefaults.id, id)))
    .limit(1)
  if (!row) return ['找不到该项', null] as const
  if (row.isDel) return [null, true] as const
  const [counted] = await db
    .select({ total: count() })
    .from(catalogDefaults)
    .where(and(eq(catalogDefaults.kind, kind), eq(catalogDefaults.isDel, false)))
  if ((Number(counted?.total) || 0) <= 1) return ['至少保留一项', null] as const
  await db
    .update(catalogDefaults)
    .set({ isDel: true })
    .where(and(eq(catalogDefaults.kind, kind), eq(catalogDefaults.id, id)))
  if (actorUserId) {
    writeActionLog({
      scope: 'admin',
      action: 'catalog_delete',
      actorUserId,
      targetKind: kind,
      targetId: id,
      summary: row.name
    })
  }
  return [null, true] as const
}

export {
  listActiveCatalogDefaults,
  listCatalogDefaults,
  createCatalogDefault,
  renameCatalogDefault,
  deleteCatalogDefault
}
