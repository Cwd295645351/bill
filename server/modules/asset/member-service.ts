import { Op, type Transaction } from 'sequelize'
import type { WhereBag } from '../../types/domain'
import type { MemberRecord } from '../../types/entities'
import { Asset, Member } from '../../database/index'
import type { AddMemberInput, DeleteMemberInput, EditMemberInput, MemberListInput, MemberResult } from './types'

/** 返回给页面的资产成员。不带账本账号编号 */
const toClient = (row: MemberRecord): MemberResult => ({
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
  const where: WhereBag = { billId, name, isDel: false }
  if (excludeId) where.id = { [Op.ne]: excludeId }
  const found = await Member.findOne({ where, attributes: ['id'] })
  return Boolean(found)
}

export const getMemberList = async ({ billId }: MemberListInput): Promise<[string | null, null] | [null, MemberResult[]]> => {
  if (!billId) return ['账本id不能为空', null]
  const res = await Member.findAll({ where: { billId, isDel: false } })
  return [null, (res as MemberRecord[]).map(toClient)]
}

export const addMember = async ({ name, billId }: AddMemberInput): Promise<[string | null, null] | [null, MemberResult]> => {
  const [nameErr, text] = readName(name)
  if (nameErr || !text) return [nameErr, null]
  if (!billId) return ['账本id不能为空', null]
  if (await nameTaken(String(billId), text)) return ['与当前名单里的成员同名，不能再添加', null]
  const res = await Member.create({ name: text, billId, userId: null })
  if (res) return [null, toClient(res as MemberRecord)]
  return ['创建成员失败', null]
}

export const editMember = async ({ id, name }: EditMemberInput): Promise<[string | null, null] | [null, MemberResult]> => {
  const [nameErr, text] = readName(name)
  if (nameErr || !text) return [nameErr, null]
  if (!id) return ['成员id不能为空', null]
  const current = await Member.findOne({ where: { id, isDel: false } })
  if (!current) return ['编辑成员失败，成员可能已被删除', null]
  if ((current as MemberRecord).userId) return ['名字随昵称变化，不能在这里修改', null]
  if (await nameTaken(String((current as MemberRecord).billId), text, String(id))) {
    return ['与当前名单里的成员同名，不能再添加', null]
  }
  if (String((current as MemberRecord).name || '') !== text) {
    await Member.update({ name: text }, { where: { id, isDel: false } })
  }
  const res = await Member.findByPk(id)
  if (res) return [null, toClient(res as MemberRecord)]
  return ['编辑成员失败，成员可能已被删除', null]
}

export const delMember = async ({ id }: DeleteMemberInput) => {
  if (!id) return ['成员id不能为空', null]
  const current = await Member.findOne({ where: { id, isDel: false } })
  if (!current) return ['删除成员失败，成员可能已被删除', null]
  if ((current as MemberRecord).userId) return ['账本成员不能在资产页隐藏，请使用退出账本', null]
  const holding = await Asset.count({ where: { memberId: id, isDel: false } })
  if (holding) return ['该成员名下还有资产，不能删除', null]
  const [affected] = await Member.update({ isDel: true }, { where: { id, isDel: false } })
  if (affected) return [null, true]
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
  transaction?: Transaction
) => {
  const text = name.trim().slice(0, 64)
  const linked = await Member.findOne({ where: { billId, userId }, transaction })
  if (linked) {
    const row = linked as MemberRecord
    if (row.isDel || String(row.name || '') !== text) {
      await Member.update({ isDel: false, name: text }, { where: { id: row.id }, transaction })
    }
    return
  }
  const sameName = await Member.findAll({
    where: { billId, userId: null, isDel: false, name: text },
    transaction
  })
  if (sameName.length === 1) {
    await Member.update({ userId }, { where: { id: (sameName[0] as MemberRecord).id }, transaction })
    return
  }
  await Member.create({ billId, userId, name: text, isDel: false }, { transaction })
}

/**
 * 把资产查询限制在未停用成员上。
 * 指定了成员但已停用时返回文案，调用方应直接失败。
 */
export const applyActiveMemberScope = async (
  billId: string,
  memberId: unknown,
  query: WhereBag
) => {
  const picked = memberId ? String(memberId) : ''
  if (picked) {
    const member = await Member.findOne({
      where: { id: picked, billId, isDel: false },
      attributes: ['id']
    })
    if (!member) return '成员不存在'
    query.memberId = picked
    return null
  }
  const rows = await Member.findAll({
    where: { billId, isDel: false },
    attributes: ['id'],
    raw: true
  })
  const ids = (rows as MemberRecord[]).map((row) => String(row.id || '')).filter(Boolean)
  query.memberId = { [Op.in]: ids.length ? ids : [''] }
  return null
}

/** 资产所属成员已停用时返回文案 */
export const suspendedMemberMessage = async (memberId: unknown) => {
  if (!memberId) return '该成员已停用'
  const member = await Member.findOne({
    where: { id: String(memberId), isDel: false },
    attributes: ['id']
  })
  return member ? null : '该成员已停用'
}
