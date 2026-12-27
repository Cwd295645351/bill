import { z } from 'zod'
import { billIdSchema, idSchema, requiredTextSchema, VALIDATION_MSG } from '../../http/validate'

/** 计划优先级：三端常传数字 1/2/3 或字符串；0、''、缺失视为空，其余非空数字或字符串通过 */
const prioritySchema = z.unknown().transform((val, ctx): string => {
  if (typeof val === 'number') {
    if (Number.isFinite(val) && val !== 0) return String(val)
  } else if (typeof val === 'string') {
    if (val.length > 0 && val !== '0') return val
  }
  ctx.addIssue({ code: 'custom', message: '优先级不能为空' })
  return z.NEVER
})

export const planListQuerySchema = z.looseObject({
  billId: billIdSchema
})

export const addPlanBodySchema = z.looseObject({
  billId: billIdSchema,
  title: requiredTextSchema('标题不能为空'),
  context: requiredTextSchema('内容不能为空'),
  priority: prioritySchema
})

export const editPlanBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.PLAN_ID_REQUIRED),
  billId: billIdSchema,
  title: requiredTextSchema('标题不能为空'),
  context: requiredTextSchema('内容不能为空'),
  priority: prioritySchema
})

export const deletePlanQuerySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.PLAN_ID_REQUIRED),
  billId: billIdSchema
})
