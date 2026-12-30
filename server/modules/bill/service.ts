import { randomUUID } from 'crypto'
import { and, eq, isNull } from 'drizzle-orm'
import {
  billCostTypes,
  billIncomeTypes,
  billPayMethods,
  billUsers,
  bills,
  db,
  members,
  users,
  type DbTransaction
} from '../../database/index'
import { listActiveCatalogDefaults } from '../admin'
import { writeActionLog } from '../../utils/ops-record'
import type {
  BillDetailInput,
  BillDetailResult,
  BillListInput,
  BillListResult,
  CreateBillInput,
  DeleteBillInput,
  InviteBillInput,
  JoinBillInput,
  QuitBillInput,
  RemoveMemberInput,
  RenameBillInput
} from './types'
import { encode, decode } from '../../utils/cryp'
import { readBillRole, type BillRole } from '../access'

/** 仅创建者可做的账本操作。账本不存在、不是成员、不是创建者各用一句说明 */
const creatorOnlyDenial = (role: BillRole, creatorMessage: string) => {
  if (role.kind === 'invalid' || role.kind === 'not_found') return '找不到账本'
  if (role.kind !== 'member') return '不是该账本成员'
  if (!role.isCreator) return creatorMessage
  return null
}

/** 按登录用户读取未删除账号的显示名 */
const nickNameOfUser = async (userId: string | null | undefined): Promise<[string | null, string | null]> => {
  if (!userId) return ['请先登录', null]
  const rows = await db
    .select({ nickName: users.nickName })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.isDel, false)))
    .limit(1)
  const nickName = rows[0] ? String(rows[0].nickName || '').trim() : ''
  if (!nickName) return ['用户昵称不能为空', null]
  return [null, nickName]
}

/**
 * 在当前事务里保证该账号有一名未停用的资产成员。
 * 已有绑定则恢复并改名；恰好一条同名自定义成员则绑上；否则新建。
 */
const ensureLedgerMember = async (tx: DbTransaction, billId: string, userId: string, name: string) => {
  const text = name.trim().slice(0, 64)
  const linkedRows = await tx
    .select({ id: members.id, name: members.name, isDel: members.isDel })
    .from(members)
    .where(and(eq(members.billId, billId), eq(members.userId, userId)))
    .limit(1)
  const linked = linkedRows[0]
  if (linked) {
    if (linked.isDel || String(linked.name || '') !== text) {
      await tx.update(members).set({ isDel: false, name: text }).where(eq(members.id, linked.id))
    }
    return
  }
  const sameName = await tx
    .select({ id: members.id })
    .from(members)
    .where(
      and(eq(members.billId, billId), isNull(members.userId), eq(members.isDel, false), eq(members.name, text))
    )
  if (sameName.length === 1) {
    await tx.update(members).set({ userId }).where(eq(members.id, sameName[0].id))
    return
  }
  await tx.insert(members).values({
    id: randomUUID(),
    billId,
    userId,
    name: text,
    isDel: false
  })
}

/** 账本成员名单，只含编号和名称，不用于权限判断 */
export const listMembers = async (billId: string | null | undefined) => {
  if (!billId) return []
  const rows = await db
    .select({ userId: billUsers.userId, userName: billUsers.userName })
    .from(billUsers)
    .where(eq(billUsers.billId, billId))
  return rows.map((plain) => ({
    id: plain.userId as string | undefined,
    name: plain.userName as string | undefined
  }))
}

// 查询账本列表
export const getBillList = async ({ userId }: BillListInput): Promise<[null, BillListResult]> => {
  const rows = await db
    .selectDistinct({
      id: bills.id,
      creator: bills.creator,
      name: bills.name
    })
    .from(bills)
    .innerJoin(billUsers, eq(billUsers.billId, bills.id))
    .where(and(eq(bills.isDel, false), eq(billUsers.userId, userId)))
  const res: BillListResult = rows.map((row) => ({ id: row.id, creator: row.creator, name: row.name }))
  return [null, res]
}

// 创建账本。默认分类读取未删除的 catalog_defaults 模板，与账本、成员同一事务提交
export const createBill = async ({ userId, name }: CreateBillInput) => {
  const [nickErr, nickName] = await nickNameOfUser(userId)
  if (nickErr || !nickName) return [nickErr || '用户昵称不能为空', null]
  const named = await db
    .select({ id: bills.id })
    .from(bills)
    .where(and(eq(bills.name, name), eq(bills.creator, userId), eq(bills.isDel, false)))
    .limit(1)
  if (named[0]) {
    return ['该名称的账本已存在', null]
  }
  const defaults = await listActiveCatalogDefaults()
  if (!defaults.cost.length || !defaults.income.length || !defaults.pay_method.length) {
    return ['默认类型模板未配置完整，无法创建账本', null]
  }
  const billId = randomUUID()
  try {
    await db.transaction(async (tx) => {
      await tx.insert(bills).values({
        id: billId,
        name,
        creator: userId,
        isDel: false,
        createdAt: Date.now()
      })
      await tx.insert(billUsers).values({
        id: randomUUID(),
        billId,
        userId,
        userName: nickName
      })
      await ensureLedgerMember(tx, String(billId), String(userId), nickName)
      await tx.insert(billCostTypes).values(
        defaults.cost.map((item) => ({
          id: item.id,
          billId,
          name: item.name,
          nameEn: item.nameEn ?? null,
          isDel: false
        }))
      )
      await tx.insert(billIncomeTypes).values(
        defaults.income.map((item) => ({
          id: item.id,
          billId,
          name: item.name,
          nameEn: item.nameEn ?? null,
          isDel: false
        }))
      )
      await tx.insert(billPayMethods).values(
        defaults.pay_method.map((item) => ({
          id: item.id,
          billId,
          name: item.name,
          nameEn: item.nameEn ?? null,
          isDel: false
        }))
      )
    })
    writeActionLog({
      scope: 'bill',
      action: 'member_create',
      actorUserId: userId,
      billId,
      targetUserId: userId
    })
    return [null, billId]
  } catch (e: unknown) {
    console.error(e)
    return ['创建失败', null]
  }
}

// 编辑账本名称。名称有变化时三次访问：读身份、查重名、再更新
export const editBill = async ({ id, name, userId }: RenameBillInput) => {
  const role = await readBillRole(userId, id)
  if (role.kind !== 'member') return ['不是该账本成员', null]
  if (!role.isCreator) return ['只有账本创建者才能修改账本名称', null]
  if (String(role.bill.name) === String(name)) return [null, true]
  const named = await db
    .select({ id: bills.id })
    .from(bills)
    .where(and(eq(bills.name, name), eq(bills.creator, role.bill.creator), eq(bills.isDel, false)))
    .limit(1)
  if (named[0] && String(named[0].id) !== String(role.bill.id)) return ['该名称的账本已存在', null]
  const header = await db
    .update(bills)
    .set({ name })
    .where(and(eq(bills.id, role.bill.id), eq(bills.isDel, false)))
  if (!header.rowCount) return ['编辑失败', null]
  return [null, true]
}

// 删除账本
export const delBill = async ({ userId, id }: DeleteBillInput) => {
  const role = await readBillRole(userId, id)
  const denied = creatorOnlyDenial(role, '只有账本创建者才能删除账本')
  if (denied) return [denied, null]
  const header = await db.update(bills).set({ isDel: true }).where(and(eq(bills.id, id), eq(bills.isDel, false)))
  if (!header.rowCount) return ['找不到账本', null]
  return [null, true]
}

// 查询账本详情
export const getBillDetail = async ({ userId, id }: BillDetailInput): Promise<[string, null] | [null, BillDetailResult]> => {
  const role = await readBillRole(userId, id)
  if (role.kind !== 'member') return ['找不到账本', null]
  const plain = role.bill
  const { loadOverviewRules, loadTypeLists } = await import('../catalog')
  const { loadBudgets } = await import('../budget')
  const { loadPlanBuy } = await import('../plan')
  const [usersOfBill, types, overviewRules, planBuy, budget] = await Promise.all([
    listMembers(id),
    loadTypeLists(id),
    loadOverviewRules(id),
    loadPlanBuy(id),
    loadBudgets(id)
  ])
  return [null, {
    id: plain.id,
    name: plain.name,
    creator: plain.creator,
    isDel: false,
    users: usersOfBill,
    costTypes: types.costTypes,
    incomesTypes: types.incomesTypes,
    payMethods: types.payMethods,
    overviewRules,
    planBuy: planBuy || { details: [] },
    budget
  }]
}

// 用公钥生成将id和有效时间生成密文
export const invite = async ({ userId, id }: InviteBillInput) => {
  const role = await readBillRole(userId, id)
  const denied = creatorOnlyDenial(role, '只有账本创建者才能生成邀请码')
  if (denied) return [denied, null]

  const date = Number(new Date().getTime()) + 30 * 60 * 1000 // 过期时间
  const key = `${id}&${date}`
  try {
    const sign = encode(key)
    return [null, sign]
  } catch (e: unknown) {
    console.log(e)
    return ['生成邀请码失败', null]
  }
}

// 加入某个账本
export const joinBill = async ({ userId, code }: JoinBillInput) => {
  const [nickErr, nickName] = await nickNameOfUser(userId)
  if (nickErr || !nickName) return [nickErr || '用户昵称不能为空', null]
  let billId = ''
  try {
    const sign = decode(code || '')
    const keys = sign.split('&')
    const expiredTime = keys[1]
    billId = keys[0]
    // 邀请码过期
    if (new Date().getTime() > Number(expiredTime)) return ['邀请码已失效', null]
  } catch (e: unknown) {
    console.log(e)
    return ['密钥不正确', null]
  }
  try {
    const role = await readBillRole(userId, billId)
    if (role.kind === 'invalid' || role.kind === 'not_found') return ['该账本不存在', null]
    if (role.kind === 'member') return ['已加入该账本', null]
    try {
      await db.transaction(async (tx) => {
        await tx.insert(billUsers).values({
          id: randomUUID(),
          billId,
          userId,
          userName: nickName
        })
        await ensureLedgerMember(tx, String(billId), String(userId), nickName)
      })
      writeActionLog({
        scope: 'bill',
        action: 'member_join',
        actorUserId: userId,
        billId,
        targetUserId: userId
      })
      return [null, true]
    } catch (err: unknown) {
      console.log(err)
      return ['加入账本失败', null]
    }
  } catch (e: unknown) {
    console.log(e)
    return ['加入账本失败', null]
  }
}

// 退出账本
export const quitBill = async ({ operatorId, id }: QuitBillInput) => {
  const role = await readBillRole(operatorId, id)
  if (role.kind === 'invalid' || role.kind === 'not_found') return ['找不到账本', null]
  if (role.kind === 'member' && role.isCreator) return ['创建者不能退出账本', null]
  if (role.kind !== 'member') return ['您并未加入该账本', null]
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(members)
        .set({ isDel: true })
        .where(and(eq(members.billId, id), eq(members.userId, operatorId), eq(members.isDel, false)))
      const removed = await tx
        .delete(billUsers)
        .where(and(eq(billUsers.billId, id), eq(billUsers.userId, operatorId)))
      if (!removed.rowCount) throw new Error('您并未加入该账本')
    })
    writeActionLog({
      scope: 'bill',
      action: 'member_quit',
      actorUserId: operatorId,
      billId: id,
      targetUserId: operatorId
    })
    return [null, true]
  } catch (err: unknown) {
    console.log(err)
    return [err instanceof Error && err.message === '您并未加入该账本' ? err.message : '退出账本失败', null]
  }
}

// 将某人移出账本（仅创建者；不可移除创建者本人）
export const removePerson = async ({ operatorId, userId, id }: RemoveMemberInput) => {
  const role = await readBillRole(operatorId, id)
  const denied = creatorOnlyDenial(role, '仅账本创建者可移除成员')
  if (denied || role.kind !== 'member') return [denied || '不是该账本成员', null]
  if (String(userId) === String(operatorId)) return ['不能移除自己，请使用退出账本', null]
  if (String(role.bill.creator) === String(userId)) return ['不能移除账本创建者', null]
  const target = await readBillRole(userId, id)
  if (target.kind !== 'member') return ['该用户并未加入此账本', null]
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(members)
        .set({ isDel: true })
        .where(and(eq(members.billId, id), eq(members.userId, userId), eq(members.isDel, false)))
      await tx.delete(billUsers).where(and(eq(billUsers.billId, id), eq(billUsers.userId, userId)))
    })
    writeActionLog({
      scope: 'bill',
      action: 'member_remove',
      actorUserId: operatorId,
      billId: id,
      targetUserId: userId
    })
    return [null, true]
  } catch (err: unknown) {
    console.log(err)
    return ['移除成员失败', null]
  }
}

