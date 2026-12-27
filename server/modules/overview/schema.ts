import { z } from 'zod'
import {
  billIdSchema,
  commaIdsSchema,
  idSchema,
  queryTextSchema,
  requiredTextSchema,
  timestampSchema,
  timezoneSchema,
  VALIDATION_MSG
} from '../../http/validate'
const isValidReportYear = (year: unknown): year is number => typeof year === 'number' && Number.isInteger(year) && year >= 1900 && year <= 2100

export const balanceQuerySchema = z.looseObject({
  billId: billIdSchema,
  beginDate: timestampSchema('开始时间不能为空', '开始时间不正确'),
  endDate: timestampSchema('结束时间不能为空', '结束时间不正确')
})

export const settlementBodySchema = z.looseObject({
  billId: billIdSchema,
  beginDate: timestampSchema('开始时间不能为空', '开始时间不正确'),
  endDate: timestampSchema('结束时间不能为空', '结束时间不正确'),
  cumulativeIncome: z
    .boolean({ error: '按累计收入分参数不正确' })
    .optional()
    .default(false)
})

const exactBelongIdsSchema = commaIdsSchema('归属人列表无效')

export const categoryRecordsQuerySchema = z
  .looseObject({
    billId: billIdSchema,
    beginDate: requiredTextSchema('开始时间不能为空'),
    endDate: requiredTextSchema('结束时间不能为空'),
    costTypeId: idSchema('分类不能为空'),
    memberId: queryTextSchema,
    belongExact: z.unknown().optional().transform((v) => v === 'true'),
    belongUserIds: z.unknown().optional()
  })
  .transform((data, ctx) => {
    if (!data.belongExact) {
      return {
        billId: data.billId,
        beginDate: data.beginDate,
        endDate: data.endDate,
        costTypeId: data.costTypeId,
        memberId: data.memberId,
        belongExact: false,
        belongUserIds: undefined as string[] | undefined
      }
    }
    const parsedIds = exactBelongIdsSchema.safeParse(data.belongUserIds)
    if (!parsedIds.success) {
      ctx.addIssue({ code: 'custom', message: '归属人列表无效' })
      return z.NEVER
    }
    return {
      billId: data.billId,
      beginDate: data.beginDate,
      endDate: data.endDate,
      costTypeId: data.costTypeId,
      memberId: data.memberId,
      belongExact: true,
      belongUserIds: parsedIds.data
    }
  })

export const mobileOverviewQuerySchema = z.looseObject({
  billId: billIdSchema,
  beginDate: requiredTextSchema('开始时间不能为空'),
  endDate: requiredTextSchema('结束时间不能为空'),
  cumulativeIncome: z.unknown().optional().transform((val, ctx): boolean => {
    if (val === undefined) return false
    if (val === 'true') return true
    if (val === 'false') return false
    ctx.addIssue({ code: 'custom', message: '按累计收入分参数不正确' })
    return z.NEVER
  })
})

export const fiveYearCostQuerySchema = z.looseObject({
  billId: billIdSchema
})

export const annualReportQuerySchema = z.looseObject({
  billId: billIdSchema,
  year: z.unknown().optional().transform((val, ctx): number | undefined => {
    if (val === undefined || val === null || val === '') return undefined
    const text = typeof val === 'number' && Number.isInteger(val) ? String(val) : typeof val === 'string' ? val : ''
    if (!/^\d{4}$/.test(text)) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.YEAR_INVALID })
      return z.NEVER
    }
    const num = Number(text)
    if (!isValidReportYear(num)) {
      ctx.addIssue({ code: 'custom', message: VALIDATION_MSG.YEAR_INVALID })
      return z.NEVER
    }
    return num
  }),
  timezone: timezoneSchema(VALIDATION_MSG.TIMEZONE_INVALID)
})
