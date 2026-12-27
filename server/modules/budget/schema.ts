import { z } from 'zod'
import { billIdSchema, idSchema, moneyLikeSchema, VALIDATION_MSG, yearSchema } from '../../http/validate'

/** 预算新增/编辑/删除里的 date：兼容数字或非空字符串（复刻原 if (!date)） */
const budgetDateFieldSchema = z.unknown().transform((val, ctx): number => {
  if (typeof val === 'number' && Number.isFinite(val) && val !== 0) return val
  if (typeof val === 'string' && val.length > 0) return Number(val)
  ctx.addIssue({ code: 'custom', message: '记账时间不能为空' })
  return z.NEVER
})

export const budgetListQuerySchema = z.looseObject({
  billId: billIdSchema,
  date: yearSchema(VALIDATION_MSG.YEAR_REQUIRED, VALIDATION_MSG.YEAR_INVALID).transform((v) => Number(v))
})

export const addBudgetBodySchema = z.looseObject({
  billId: billIdSchema,
  date: budgetDateFieldSchema,
  costTypeId: idSchema('支出类型不能为空'),
  money: moneyLikeSchema('金额不能为空').transform((v) => (typeof v === 'number' ? v : Number(v)))
})

export const editBudgetBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  billId: billIdSchema,
  date: budgetDateFieldSchema,
  money: moneyLikeSchema('金额不能为空').transform((v) => (typeof v === 'number' ? v : Number(v)))
})

export const deleteBudgetQuerySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  billId: billIdSchema,
  date: budgetDateFieldSchema
})
