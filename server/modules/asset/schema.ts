import { z } from 'zod'
import { billIdSchema, idSchema, optionalIdSchema, queryTextSchema, VALIDATION_MSG } from '../../http/validate'

// --- 成员管理 ---
export const assetBillIdQuerySchema = z.looseObject({
  billId: billIdSchema
})

export const addMemberBodySchema = z.looseObject({
  billId: billIdSchema
})

export const editMemberBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const assetIdQuerySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

// --- 资产管理 ---
export const assetListQuerySchema = z.looseObject({
  billId: billIdSchema,
  memberId: optionalIdSchema(),
  type: queryTextSchema,
  fourMoneyType: queryTextSchema
})

export const assetListStatsQuerySchema = z.looseObject({
  billId: billIdSchema,
  memberId: optionalIdSchema()
})

export const addAssetBodySchema = z.looseObject({
  billId: billIdSchema
})

export const editAssetBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

// --- 资产盘点 ---
export const addAssetRecordBodySchema = z.looseObject({
  assetId: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const assetRecordsQuerySchema = z.looseObject({
  assetId: idSchema(VALIDATION_MSG.ID_REQUIRED),
  startDate: queryTextSchema,
  endDate: queryTextSchema,
  page: queryTextSchema,
  pageSize: queryTextSchema
})

export const editAssetRecordBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

// --- 统计分析 ---
export const assetOverviewQuerySchema = z.looseObject({
  billId: billIdSchema,
  memberId: optionalIdSchema(),
  asOf: queryTextSchema
})

export const assetMonthlyReportQuerySchema = z.looseObject({
  billId: billIdSchema,
  year: queryTextSchema,
  memberId: optionalIdSchema()
})

export const assetTrendQuerySchema = z.looseObject({
  billId: billIdSchema,
  startMonth: queryTextSchema,
  endMonth: queryTextSchema,
  grain: queryTextSchema,
  metric: queryTextSchema,
  memberId: optionalIdSchema()
})

// --- 汇率 / 对账 / 养老 ---
export const saveExchangeRateBodySchema = z.looseObject({
  billId: billIdSchema
})

export const assetLedgerBodySchema = z.looseObject({
  billId: billIdSchema
})

export const retirePlanQuerySchema = z.looseObject({
  billId: billIdSchema,
  memberId: optionalIdSchema(),
  incomeYears: queryTextSchema,
  expenseYears: queryTextSchema,
  skipIdle: queryTextSchema
})

export const saveRetirePlanBodySchema = z.looseObject({
  billId: billIdSchema
})
