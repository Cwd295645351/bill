import { z } from 'zod'
import { billIdSchema, idSchema, moneyLikeSchema, optionalIdSchema, VALIDATION_MSG } from '../../http/validate'

const transactionDateSchema = z.unknown().transform((val, ctx): number | string => {
  if (typeof val === 'number' && Number.isFinite(val) && val !== 0) return val
  if (typeof val === 'string' && val.length > 0) return val
  ctx.addIssue({ code: 'custom', message: '记账时间不能为空' })
  return z.NEVER
})

const transactionTypeSchema = z.unknown().transform((val, ctx): number | string => {
  if (typeof val === 'number' && Number.isFinite(val) && val !== 0) return val
  if (typeof val === 'string' && val.length > 0) return val
  ctx.addIssue({ code: 'custom', message: '类型不能为空' })
  return z.NEVER
})

/** 交易明细列表（保留分页、type、rangeMoney 归一化与其余筛选字段透传） */
export const transactionListBodySchema = z.looseObject({
  billId: billIdSchema,
  pageIndex: z.unknown().optional().transform((val): number => {
    const n = Number(val)
    return !Number.isFinite(n) || n < 1 ? 0 : n - 1
  }),
  pageSize: z.unknown().optional().transform((val): number => {
    const n = Number(val)
    if (!Number.isFinite(n) || n < 10) return 10
    if (n > 100) return 100
    return n
  }),
  type: z.unknown().optional().transform((val): number => (val == 2 ? 2 : 1)),
  rangeMoney: z.unknown().optional().transform((val) => (!val ? 0 : val))
})

export const uploadTransactionImageBodySchema = z.looseObject({
  billId: billIdSchema
})

export const addTransactionBodySchema = z.looseObject({
  billId: billIdSchema,
  date: transactionDateSchema,
  money: moneyLikeSchema('金额不能为空'),
  type: transactionTypeSchema
})

export const batchAddTransactionBodySchema = z.looseObject({
  list: z.unknown().transform((val, ctx): Array<Record<string, unknown>> => {
    if (!Array.isArray(val) || val.length === 0) {
      ctx.addIssue({ code: 'custom', message: '批量数据不能为空' })
      return z.NEVER
    }
    if (val.length > 100) {
      ctx.addIssue({ code: 'custom', message: '一次最多新增 100 条' })
      return z.NEVER
    }
    const first = val[0]
    if (!first || typeof first !== 'object' || Array.isArray(first)) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.BILL_ID_REQUIRED })
      return z.NEVER
    }
    const billIdCheck = billIdSchema.safeParse((first as Record<string, unknown>).billId)
    if (!billIdCheck.success) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.BILL_ID_REQUIRED })
      return z.NEVER
    }
    return val as Array<Record<string, unknown>>
  })
})

export const editTransactionBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  billId: billIdSchema,
  date: transactionDateSchema,
  money: moneyLikeSchema('金额不能为空'),
  type: transactionTypeSchema
})

export const deleteTransactionQuerySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const currentMonthCostQuerySchema = z.looseObject({
  billId: billIdSchema
})

export const exportTransactionBodySchema = z.looseObject({
  billId: billIdSchema,
  type: transactionTypeSchema,
  rangeMoney: z.unknown().optional().transform((val) => (!val ? 0 : val))
})

export const importTransactionBodySchema = z.looseObject({
  billId: optionalIdSchema().transform((v) => v ?? '')
})
