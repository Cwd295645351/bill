import { z } from 'zod'
import {
  adminBoolSchema,
  idSchema,
  pageSchema,
  pageSizeSchema,
  queryTextSchema,
  VALIDATION_MSG
} from '../../http/validate'

const optionalMsSchema = z.unknown().optional().transform((val): number | undefined => {
  if (val === undefined || val === null || val === '') return undefined
  if (typeof val !== 'string' && typeof val !== 'number') return undefined
  const n = Number(val)
  return Number.isFinite(n) ? n : undefined
})

const optionalNonEmptyText = queryTextSchema.transform((v) => (v ? v : undefined))
const textOrEmpty = queryTextSchema.transform((v) => v ?? '')

export const adminOverviewQuerySchema = z.looseObject({
  range: queryTextSchema.transform((raw): 7 | 30 => (raw === '30' ? 30 : 7))
})

export const adminPagedKeywordQuerySchema = z.looseObject({
  keyword: textOrEmpty,
  includeDeleted: adminBoolSchema,
  page: pageSchema(1, 1),
  pageSize: pageSizeSchema(20, 1, 100)
})

export const adminIdParamsSchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const adminSecurityEventListQuerySchema = z.looseObject({
  beginDate: optionalMsSchema,
  endDate: optionalMsSchema,
  range: optionalNonEmptyText,
  action: optionalNonEmptyText,
  outcome: optionalNonEmptyText,
  keyword: optionalNonEmptyText,
  userId: optionalNonEmptyText,
  page: pageSchema(1, 1),
  pageSize: pageSizeSchema(20, 1, 100)
})

export const adminActionLogListQuerySchema = z.looseObject({
  scope: queryTextSchema.transform((v) => v || 'admin'),
  action: optionalNonEmptyText,
  billId: optionalNonEmptyText,
  beginDate: optionalMsSchema,
  endDate: optionalMsSchema,
  range: optionalNonEmptyText,
  page: pageSchema(1, 1),
  pageSize: pageSizeSchema(20, 1, 100)
})

export const adminAiAuditListQuerySchema = z.looseObject({
  keyword: textOrEmpty,
  outcome: textOrEmpty,
  page: pageSchema(1, 1),
  pageSize: pageSizeSchema(20, 1, 100),
  capability: optionalNonEmptyText,
  errorCategory: optionalNonEmptyText,
  result: optionalNonEmptyText,
  billKeyword: optionalNonEmptyText,
  userId: optionalNonEmptyText,
  beginDate: optionalMsSchema,
  endDate: optionalMsSchema,
  range: optionalNonEmptyText,
  intent: optionalNonEmptyText
})

export const adminCatalogDefaultListQuerySchema = z.looseObject({
  kind: textOrEmpty,
  includeDeleted: adminBoolSchema
})

/** 默认分类创建/重命名：拒绝对象/数组/数字等异常类型，空串保留交给 service 返回既有业务提示 */
const strictOptionalString = z.string({ error: VALIDATION_MSG.PARAM_INVALID }).optional().default('')

/** 英文默认名：只接受 undefined、null 或字符串，拒绝数字/布尔/对象/数组 */
const strictOptionalNullableString = z
  .union([z.string({ error: VALIDATION_MSG.PARAM_INVALID }), z.null()], {
    error: VALIDATION_MSG.PARAM_INVALID
  })
  .optional()

export const adminCreateCatalogDefaultBodySchema = z.looseObject({
  kind: strictOptionalString,
  name: strictOptionalString,
  nameEn: strictOptionalNullableString
})

export const adminCatalogDefaultParamsSchema = z.looseObject({
  kind: z.string({ error: VALIDATION_MSG.PARAM_INVALID }).min(1, { error: VALIDATION_MSG.PARAM_INVALID }),
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const adminRenameCatalogDefaultBodySchema = z.looseObject({
  name: strictOptionalString,
  nameEn: strictOptionalNullableString
})

