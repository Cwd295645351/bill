import { and, count, eq, inArray, isNull, ne, type SQL } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import type { MemberRecord } from '../../types/entities'
import { assets, db, members, type DbTransaction } from '../../database'
import type { AddMemberInput, DeleteMemberInput, EditMemberInput, MemberListInput, MemberResult } from './types'

/** 返回给页面的资产成员。不带账本账号编号 */
const toClient = (row: Pick<MemberRecord, 'id' | 'name' | 'billId' | 'userId'>): MemberResult => ({
  id: row.id,
  name: row.name,
  billId: row.billId,
  linked: Boolean(row.userId)
})

/** 名字去掉空白后的校验。过长或为空时返回文案 */
const readName = (name: unknown) => {
  const text = String(name || '').trim()
  if (!text) return ['成员名称不能为空', null] as const
  if (text.length > 64) return ['成员名称不能超过64个字', null] as const
  return [null, text] as const
}

/** 未删除成员里是否已有这个名字。excludeId 用于改名时排除自己 */
const nameTaken = async (billId: string, name: string, excludeId?: string) => {
  const filters = [eq(members.billId, billId), eq(members.name, name), eq(members.isDel, false)]
  if (excludeId) filters.push(ne(members.id, excludeId))
  const [found] = await db.select({ id: members.id }).from(members).where(and(...filters)).limit(1)
  return Boolean(found)
}

export const getMemberList = async ({ billId }: MemberListInput): Promise<[string | null, null] | [null, MemberResult[]]> => {
  if (!billId) return ['账本id不能为空', null]
  const res = await db.select().from(members).where(and(eq(members.billId, billId), eq(members.isDel, false)))
  return [null, res.map(toClient)]
}

export const addMember = async ({ name, billId }: AddMemberInput): Promise<[string | null, null] | [null, MemberResult]> => {
  const [nameErr, text] = readName(name)
  if (nameErr || !text) return [nameErr, null]
  if (!billId) return ['账本id不能为空', null]
  if (await nameTaken(String(billId), text)) return ['与当前名单里的成员同名，不能再添加', null]
  const id = randomUUID()
  await db.insert(members).values({ id, name: text, billId, userId: null, isDel: false })
  return [null, toClient({ id, name: text, billId, userId: null })]
}

export const editMember = async ({ id, name }: EditMemberInput): Promise<[string | null, null] | [null, MemberResult]> => {
  const [nameErr, text] = readName(name)
  if (nameErr || !text) return [nameErr, null]
  if (!id) return ['成员id不能为空', null]
  const [current] = await db.select().from(members).where(and(eq(members.id, id), eq(members.isDel, false))).limit(1)
  if (!current) return ['编辑成员失败，成员可能已被删除', null]
  if (current.userId) return ['名字随昵称变化，不能在这里修改', null]
  if (await nameTaken(String(current.billId), text, String(id))) {
    return ['与当前名单里的成员同名，不能再添加', null]
  }
  if (String(current.name || '') !== text) {
    await db.update(members).set({ name: text }).where(and(eq(members.id, id), eq(members.isDel, false)))
  }
  const [res] = await db.select().from(members).where(eq(members.id, id)).limit(1)
  if (res) return [null, toClient(res)]
  return ['编辑成员失败，成员可能已被删除', null]
}

export const delMember = async ({ id }: DeleteMemberInput) => {
  if (!id) return ['成员id不能为空', null]
  const [current] = await db.select().from(members).where(and(eq(members.id, id), eq(members.isDel, false))).limit(1)
  if (!current) return ['删除成员失败，成员可能已被删除', null]
  if (current.userId) return ['账本成员不能在资产页隐藏，请使用退出账本', null]
  const [holding] = await db
    .select({ total: count() })
    .from(assets)
    .where(and(eq(assets.memberId, id), eq(assets.isDel, false)))
  if (Number(holding?.total)) return ['该成员名下还有资产，不能删除', null]
  const updated = await db.update(members).set({ isDel: true }).where(and(eq(members.id, id), eq(members.isDel, false)))
  if (updated[0]?.affectedRows) return [null, true]
  return ['删除成员失败，成员可能已被删除', null]
}

/**
 * 保证某账本账号有一名未停用的资产成员。
 * 已停用的对应行会恢复；没有时，恰好一条同名自定义成员则绑上，否则新建。
 */
export const ensureLedgerMember = async (
  billId: string,
  userId: string,
  name: string,
  transaction?: DbTransaction
) => {
  const text = name.trim().slice(0, 64)
  const runner = transaction ?? db
  const [linked] = await runner.select().from(members).where(and(eq(members.billId, billId), eq(members.userId, userId))).limit(1)
  if (linked) {
    if (linked.isDel || String(linked.name || '') !== text) {
      await runner.update(members).set({ isDel: false, name: text }).where(eq(members.id, linked.id))
    }
    return
  }
  const sameName = await runner
    .select()
    .from(members)
    .where(and(eq(members.billId, billId), isNull(members.userId), eq(members.isDel, false), eq(members.name, text)))
  if (sameName.length === 1) {
    await runner.update(members).set({ userId }).where(eq(members.id, sameName[0].id))
    return
  }
  await runner.insert(members).values({ id: randomUUID(), billId, userId, name: text, isDel: false })
}

/**
 * 把资产查询限制在未停用成员上。
 * 指定了成员但已停用时返回文案，调用方应直接失败。
 * 返回的条件已包含账本和未删除。
 */
export const applyActiveMemberScope = async (
  billId: string,
  memberId: unknown
): Promise<[string | null, SQL | null]> => {
  const picked = memberId ? String(memberId) : ''
  const base = [eq(assets.billId, billId), eq(assets.isDel, false)]
  if (picked) {
    const [member] = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.id, picked), eq(members.billId, billId), eq(members.isDel, false)))
      .limit(1)
    if (!member) return ['成员不存在', null]
    return [null, and(...base, eq(assets.memberId, picked)) ?? null]
  }
  const rows = await db.select({ id: members.id }).from(members).where(and(eq(members.billId, billId), eq(members.isDel, false)))
  const ids = rows.map((row) => String(row.id || '')).filter(Boolean)
  return [null, and(...base, inArray(assets.memberId, ids.length ? ids : [''])) ?? null]
}

/** 资产所属成员已停用时返回文案 */
export const suspendedMemberMessage = async (memberId: unknown) => {
  if (!memberId) return '该成员已停用'
  const [member] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.id, String(memberId)), eq(members.isDel, false)))
    .limit(1)
  return member ? null : '该成员已停用'
}
