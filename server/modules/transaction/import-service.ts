import type { TransactionRecord } from '../../types/entities'
import type { TransactionImportResult } from './types'
import { eq, sql } from 'drizzle-orm'
import { db, transactions, users, type DbTransaction } from '../../database'
import { listMembers } from '../bill'
import { loadTypeLists } from '../catalog'
import { lockBill, readBillRole } from '../access'
import { applyBudgetBatchDeltas } from '../budget'
import { countsAsExpense, readBookDate, readPositiveMoney } from '../budget/spend'
import { yearFromTimestamp } from '../../utils/dateUtil'
import xlsx from 'node-xlsx'
import fs from 'fs'
import { randomUUID } from 'crypto'

/** 预算函数的事务参数类型。与当前事务不是同一个声明时，只在调用处对齐 */
type BudgetTx = Parameters<typeof applyBudgetBatchDeltas>[3]
const budgetTx = (tx: DbTransaction) => tx as unknown as BudgetTx

/** 主动回滚，原文案由外层返回，不记成导入失败 */
class TxStop extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TxStop'
  }
}

const cellText = (value: string | number | null | undefined) => (value == null ? '' : String(value).trim())

const MAX_IMPORT_ROWS = 500
const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024
const XLSX_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04])
const XLS_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0])

const isSpreadsheetBuffer = (buf: Buffer) =>
  buf.length >= 4 && (buf.subarray(0, 4).equals(XLSX_MAGIC) || buf.subarray(0, 4).equals(XLS_MAGIC))

/** 导入时按名字匹配的账本成员。不是流水列 */
interface ImportMemberName {
  id?: string
  name?: string
}

const removeUpload = (filePath: string) => {
  try {
    fs.unlinkSync(filePath)
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(err)
  }
}

/** 新建流水时编号在插入前生成，其余列与流水记录一致 */
type TransactionInsert = Omit<TransactionRecord, 'id'>

/** 把导入的未报销支出聚合成年份与「年份 + 分类」差额 */
const collectImportBudgetDeltas = (rows: TransactionInsert[]) => {
  const yearDeltas = new Map<number, number>()
  const typeDeltas = new Map<string, number>()
  for (const row of rows) {
    const money = Number(row.money)
    if (!Number.isFinite(money) || !money) continue
    if (!countsAsExpense(row.type, row.reimbursement)) continue
    const year = yearFromTimestamp(row.date as number)
    if (!Number.isFinite(year)) continue
    yearDeltas.set(year, Number(((yearDeltas.get(year) || 0) + money).toFixed(2)))
    const costTypeId = row.costTypeId == null || row.costTypeId === '' ? '' : String(row.costTypeId)
    if (!costTypeId) continue
    const key = `${year}:${costTypeId}`
    typeDeltas.set(key, Number(((typeDeltas.get(key) || 0) + money).toFixed(2)))
  }
  return { yearDeltas, typeDeltas }
}

// 解析 excel 文件
export const getExcelObjs = async (
  filePath: string,
  billId: string,
  userId: string
): Promise<[string, null] | [null, TransactionImportResult]> => {
  try {
    const member = await readBillRole(userId, billId)
    if (member.kind === 'not_member') return ['不是该账本成员', null]
    if (member.kind !== 'member') return ['未找到账本', null]
    const [types, usersOfBill] = await Promise.all([loadTypeLists(billId), listMembers(billId)])
    const stat = fs.statSync(filePath)
    if (!stat.size || stat.size > MAX_IMPORT_FILE_BYTES) return ['导入失败', null]
    const header = Buffer.alloc(4)
    const fd = fs.openSync(filePath, 'r')
    try {
      fs.readSync(fd, header, 0, 4, 0)
    } finally {
      fs.closeSync(fd)
    }
    if (!isSpreadsheetBuffer(header)) return ['请上传 Excel 文件', null]
    const workbook = xlsx.parse(filePath)
    const sheet = workbook[0]
    if (!sheet) return ['导入失败', null]
    const xlsxData = sheet.data
    xlsxData.shift()
    if (xlsxData.length > MAX_IMPORT_ROWS) return [`一次最多导入 ${MAX_IMPORT_ROWS} 行`, null]

    const insertData: TransactionInsert[] = []
    for (let index = 0; index < xlsxData.length; index++) {
      const cells = (xlsxData[index] || []) as (string | number | null | undefined)[]
      if (cells.every((cell) => cellText(cell) === '')) continue
      const costTypeName = cellText(cells[1])
      const costType = types.costTypes.find((ite) => ite.name === costTypeName)
      if (!costType?.id) return [`第 ${index + 2} 行支出类型不存在`, null]
      const [dateErr, dateTs] = readBookDate(cells[0])
      if (dateErr || dateTs == null) return [`第 ${index + 2} 行${dateErr}`, null]
      const [moneyErr, money] = readPositiveMoney(cells[3])
      if (moneyErr || money == null) return [`第 ${index + 2} 行${moneyErr}`, null]
      const obj: TransactionInsert = {
        billId: billId,
        userId: userId,
        date: dateTs,
        type: 1,
        costTypeId: costType.id,
        costTypeName,
        reimbursement: 0,
        belongUserId: '',
        belongUserName: cellText(cells[2]),
        money,
        remark: cellText(cells[4]),
        isDel: false
      }
      const memberNames = usersOfBill as ImportMemberName[]
      const belongUser = memberNames.find((ite) => ite.name === obj.belongUserName)
      if (belongUser) obj.belongUserId = belongUser.id
      insertData.push(obj)
    }
    if (!insertData.length) return ['没有可导入的数据', null]
    try {
      await db.transaction(async (tx) => {
        const locked = await lockBill(billId, tx)
        if (!locked) throw new TxStop('未找到账本')
        const rows = insertData.map((row) => ({
          id: randomUUID(),
          billId: row.billId,
          userId: row.userId,
          date: Number(row.date),
          type: row.type,
          costTypeId: row.costTypeId,
          costTypeName: row.costTypeName,
          reimbursement: row.reimbursement,
          belongUserId: row.belongUserId,
          belongUserName: row.belongUserName,
          money: row.money,
          remark: row.remark,
          isDel: false
        }))
        const res = await tx.insert(transactions).values(rows)
        if (!res.rowCount) throw new TxStop('导入失败')
        const expenses = new Map<string, number>()
        insertData.forEach((row) => {
          const key = String(row.userId || '')
          if (!key) return
          expenses.set(key, (expenses.get(key) || 0) + Number(row.money))
        })
        const { yearDeltas, typeDeltas } = collectImportBudgetDeltas(insertData)
        await applyBudgetBatchDeltas(billId, yearDeltas, typeDeltas, budgetTx(tx))
        for (const [id, amount] of expenses) {
          await tx.update(users).set({ expenses: sql`${users.expenses} + ${amount}` }).where(eq(users.id, id))
        }
      })
      return [null, '导入成功']
    } catch (err: unknown) {
      if (err instanceof TxStop) return [err.message, null]
      console.error(err)
      return ['导入失败', null]
    }
  } catch (err: unknown) {
    console.error(err)
    return ['导入失败', null]
  } finally {
    removeUpload(filePath)
  }
}
