import type { TransactionBelongWrite } from './types'
/**
 * 记账归属人名单的存取、校验与筛选。
 * 数据库仍用 belong_user_id / belong_user_name 两列：
 * 「全部」存 '' / '全部'，单人存 id / 名字，多人存按 bill_users.id 升序的逗号拼接 id 和「、」拼接名字。
 * 接口上统一用 belongUserIds: string[]。
 */
import { asc, eq, or, sql, type SQL } from 'drizzle-orm'
import { createRequire } from 'module'

/** 延迟加载数据库模块：纯计算的 overviewSettlement 也引用本文件，不能因此连库 */
const loadDatabase = createRequire(__filename)
const database = () => loadDatabase('../../database') as typeof import('../../database')

const BELONG_ID_SEPARATOR = ','
const BELONG_NAME_SEPARATOR = '、'
const MAX_BELONG_ID_LENGTH = 1024
const MAX_BELONG_NAME_LENGTH = 2048
const PUBLIC_BELONG_NAME = '全部'
const OUTDATED_CLIENT_MESSAGE = '当前版本过旧，请更新后再记账'

interface BillMember {
  userId: string
  userName: string
}

const hasOwn = (data: object | null | undefined, key: string) => Object.prototype.hasOwnProperty.call(data || {}, key)

/** 空归属视为「全部」 */
const isPublicBelong = (belongUserId: string | null | undefined) => belongUserId == null || belongUserId === ''

/** 归属多名成员时，id 串里含分隔符 */
const isMultiBelong = (belongUserId: string | null | undefined): belongUserId is string =>
  typeof belongUserId === 'string' && belongUserId.includes(BELONG_ID_SEPARATOR)

/**
 * 把数据库里的归属人 id 串拆成名单。
 * @param {string|null|undefined} belongUserId
 * @returns {string[]} 「全部」为空数组
 */
const splitBelongIds = (belongUserId: string | null | undefined) => (isPublicBelong(belongUserId) ? [] : String(belongUserId).split(BELONG_ID_SEPARATOR))

/**
 * 读取账本成员，顺序固定为 bill_users.id 升序，与概览结算一致。
 * @param {string} billId
 * @returns {Promise<Array<{userId: string, userName: string}>>}
 */
const loadOrderedMembers = async (billId: string | null | undefined): Promise<BillMember[]> => {
  if (!billId) return []
  const { db, billUsers } = database()
  const rows = await db
    .select({ userId: billUsers.userId, userName: billUsers.userName })
    .from(billUsers)
    .where(eq(billUsers.billId, billId))
    .orderBy(asc(billUsers.id))
  return rows.map((row) => ({ userId: row.userId, userName: row.userName }))
}

/**
 * 校验请求里的归属人名单，并换算成要写入数据库的两列。
 * @param data 写入入参，读取 belongUserIds；只带旧字段 belongUserId 时视为旧客户端
 * @param type 收支类型，2 为收入
 * @param members 账本成员，已按 bill_users.id 升序
 * @returns 失败时第一项为提示文案
 */
const resolveBelongUsers = (
  data: TransactionBelongWrite,
  type: number | string | null | undefined,
  members: BillMember[]
): [string | null, { belongUserId: string; belongUserName: string } | null] => {
  if (!hasOwn(data, 'belongUserIds') && hasOwn(data, 'belongUserId')) return [OUTDATED_CLIENT_MESSAGE, null]
  const ids = data ? data.belongUserIds : undefined
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string' || id === '')) return ['归属人列表无效', null]
  if (new Set(ids).size !== ids.length) return ['归属人不能重复', null]

  const picked = new Set(ids)
  const memberIds = new Set(members.map((member) => member.userId))
  if (ids.some((id) => !memberIds.has(id))) return ['归属人不是该账本成员', null]
  if (Number(type) === 2 && ids.length !== 1) return ['收入只能选一名归属人', null]

  if (!ids.length) return [null, { belongUserId: '', belongUserName: PUBLIC_BELONG_NAME }]
  const ordered = members.filter((member) => picked.has(member.userId))
  const belongUserId = ordered.map((member) => member.userId).join(BELONG_ID_SEPARATOR)
  const belongUserName = ordered.map((member) => member.userName).join(BELONG_NAME_SEPARATOR)
  if (belongUserId.length > MAX_BELONG_ID_LENGTH || belongUserName.length > MAX_BELONG_NAME_LENGTH) {
    return ['归属人过多', null]
  }
  return [null, { belongUserId, belongUserName }]
}

/**
 * 按归属人筛选的条件。成员 id 按逗号整段匹配，单人和多人都能命中；'' 表示归属「全部」的记账。
 * @param {string[]|undefined} belongUserIds 空或缺省表示不限归属人
 * @returns 不限归属人时返回空
 */
const buildBelongWhere = (belongUserIds: string[] | null | undefined): SQL | undefined => {
  if (!Array.isArray(belongUserIds) || !belongUserIds.length) return undefined
  const { transactions } = database()
  const conditions: SQL[] = []
  belongUserIds.forEach((id) => {
    if (id === '' || id == null) {
      const empty = eq(transactions.belongUserId, '')
      if (empty) conditions.push(empty)
      return
    }
    conditions.push(sql`${String(id)} = ANY(string_to_array(${transactions.belongUserId}, ','))`)
  })
  if (!conditions.length) return undefined
  return or(...conditions)
}

/**
 * 判断两份归属人 id 名单是否为同一组合。顺序不参与比较。
 * @param left 左侧名单
 * @param right 右侧名单
 */
const sameBelongIds = (left: string[], right: string[]) => {
  if (left.length !== right.length) return false
  const set = new Set(left)
  return right.every((id) => set.has(id))
}

/**
 * 接口响应里把 belongUserId 换成 belongUserIds。
 * @param row 带数据库归属人列的普通对象
 * @returns 新对象，不含 belongUserId
 */
const toBelongResponse = <T extends { belongUserId?: string | null }>(row: T) => {
  const { belongUserId, ...rest } = row
  return { ...rest, belongUserIds: splitBelongIds(belongUserId) }
}

export { BELONG_ID_SEPARATOR, BELONG_NAME_SEPARATOR, PUBLIC_BELONG_NAME, OUTDATED_CLIENT_MESSAGE, isPublicBelong, isMultiBelong, splitBelongIds, sameBelongIds, loadOrderedMembers, resolveBelongUsers, buildBelongWhere, toBelongResponse }
