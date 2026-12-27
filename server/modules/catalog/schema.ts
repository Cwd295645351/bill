import { z } from 'zod'
import {
  billIdSchema,
  idSchema,
  numericOrStringSchema,
  optionalIdSchema,
  trimmedRequiredTextSchema,
  VALIDATION_MSG
} from '../../http/validate'

const typeNameSchema = trimmedRequiredTextSchema('类型名称不能为空')

export const createTypeBodySchema = z.looseObject({
  billId: billIdSchema,
  name: typeNameSchema
})

export const editTypeBodySchema = z.looseObject({
  billId: billIdSchema,
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  name: typeNameSchema
})

export const idAndBillIdBodySchema = z.looseObject({
  billId: billIdSchema,
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const createOverviewRuleBodySchema = z.looseObject({
  billId: billIdSchema,
  name: z.string().optional(),
  ruleType: z.string().optional(),
  unitName: z.string().nullable().optional(),
  unitPrice: z.union([z.number(), z.string()]).nullable().optional(),
  costTypeId: z.string().nullable().optional()
})

export const editOverviewRuleBodySchema = z.looseObject({
  billId: billIdSchema,
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  name: z.string().optional(),
  ruleType: z.string().optional(),
  unitName: z.string().nullable().optional(),
  unitPrice: z.union([z.number(), z.string()]).nullable().optional(),
  costTypeId: z.string().nullable().optional()
})

export const overviewRuleYearlyListQuerySchema = z.looseObject({
  billId: billIdSchema,
  ruleId: optionalIdSchema(),
  year: optionalIdSchema()
})

export const saveOverviewRuleYearlyBodySchema = z.looseObject({
  billId: billIdSchema,
  ruleId: idSchema(VALIDATION_MSG.RULE_ID_REQUIRED),
  year: numericOrStringSchema(VALIDATION_MSG.YEAR_REQUIRED),
  quantity: z.union([z.number(), z.string()]).nullable().optional(),
  belongUserId: z.string().nullable().optional()
})
