import { z } from 'zod'
import { toTimestamp } from '../../utils/dateUtil'
import { resolveTimeZone } from '../../utils/timezone'

/** 统一入口校验提示文案 */
export const VALIDATION_MSG = {
  BILL_ID_REQUIRED: '账本id不能为空',
  ID_REQUIRED: 'id不能为空',
  PLAN_ID_REQUIRED: '计划id不能为空',
  RULE_ID_REQUIRED: '规则ID不能为空',
  YEAR_REQUIRED: '年份不能为空',
  YEAR_INVALID: '年份不正确',
  TIMEZONE_INVALID: '时区不正确',
  PARAM_INVALID: '参数不正确'
} as const

/**
 * 通用编号校验：接受非空字符串，或有限非零数字并转为字符串。
 * 拒绝空串、空白串、0、NaN、对象、数组、布尔值。
 */
export const idSchema = (message: string = VALIDATION_MSG.ID_REQUIRED) =>
  z.unknown().transform((val, ctx): string => {
    if (typeof val === 'string') {
      if (val.trim().length > 0) return val
    } else if (typeof val === 'number' && Number.isFinite(val) && val !== 0) {
      return String(val)
    }
    ctx.addIssue({ code: 'custom', message })
    return z.NEVER
  })

/** 账本编号（统一提示「账本id不能为空」） */
export const billIdSchema = idSchema(VALIDATION_MSG.BILL_ID_REQUIRED)

/** 可选编号：未传/null/空串归为 undefined；字符串或有限数字转为字符串 */
export const optionalIdSchema = (invalidMessage: string = VALIDATION_MSG.PARAM_INVALID) =>
  z.unknown().optional().transform((val, ctx): string | undefined => {
    if (val === undefined || val === null || val === '') return undefined
    if (typeof val === 'string') return val.trim().length > 0 ? val : undefined
    if (typeof val === 'number' && Number.isFinite(val)) return String(val)
    ctx.addIssue({ code: 'custom', message: invalidMessage })
    return z.NEVER
  })

/** 必填文本（不做 trim，保留原内容） */
export const requiredTextSchema = (message: string) =>
  z.string({ error: message }).min(1, { error: message })

/** 必填文本（先校验字符串再 trim，避免非字符串调用 .trim() 抛异常） */
export const trimmedRequiredTextSchema = (message: string) =>
  z.unknown().transform((val, ctx): string => {
    if (typeof val !== 'string') {
      ctx.addIssue({ code: 'custom', message })
      return z.NEVER
    }
    const trimmed = val.trim()
    if (!trimmed) {
      ctx.addIssue({ code: 'custom', message })
      return z.NEVER
    }
    return trimmed
  })

/** 四位年份（接受四位数字字符串或四位整数，统一输出四位字符串） */
export const yearSchema = (
  requiredMessage: string = VALIDATION_MSG.YEAR_REQUIRED,
  invalidMessage: string = VALIDATION_MSG.YEAR_INVALID
) =>
  z.unknown().transform((val, ctx): string => {
    if (val === undefined || val === null || val === '') {
      ctx.addIssue({ code: 'custom', message: requiredMessage })
      return z.NEVER
    }
    if (typeof val === 'string') {
      if (/^\d{4}$/.test(val)) return val
      ctx.addIssue({ code: 'custom', message: invalidMessage })
      return z.NEVER
    }
    if (typeof val === 'number' && Number.isInteger(val) && val >= 1000 && val <= 9999) {
      return String(val)
    }
    ctx.addIssue({ code: 'custom', message: invalidMessage })
    return z.NEVER
  })

/** 时间戳校验（复用 dateUtil.toTimestamp，兼容秒/毫秒/数字串/日期串） */
export const timestampSchema = (requiredMessage: string, invalidMessage: string) =>
  z.unknown().transform((val, ctx): number => {
    if (val === undefined || val === null || val === '') {
      ctx.addIssue({ code: 'custom', message: requiredMessage })
      return z.NEVER
    }
    if (typeof val !== 'string' && typeof val !== 'number' && !(val instanceof Date)) {
      ctx.addIssue({ code: 'custom', message: invalidMessage })
      return z.NEVER
    }
    const ts = toTimestamp(val)
    if (ts == null || Number.isNaN(ts)) {
      ctx.addIssue({ code: 'custom', message: invalidMessage })
      return z.NEVER
    }
    return ts
  })

/**
 * 金额入参（复刻原 if (!money) 语义：0、''、缺失均视为空；不把 '' 转为 0）。
 * 保留原始 number | string 形态交给 service 做精细数值解析。
 */
export const moneyLikeSchema = (message: string = '金额不能为空') =>
  z.unknown().transform((val, ctx): number | string => {
    if (typeof val === 'number') {
      if (Number.isFinite(val) && val !== 0) return val
    } else if (typeof val === 'string') {
      if (val.length > 0) return val
    }
    ctx.addIssue({ code: 'custom', message })
    return z.NEVER
  })

/** 允许 0 的金额/数值入参（不把 '' 转为 0） */
export const numericOrStringSchema = (message: string) =>
  z.unknown().transform((val, ctx): number | string => {
    if (typeof val === 'number' && Number.isFinite(val)) return val
    if (typeof val === 'string' && val.length > 0) return val
    ctx.addIssue({ code: 'custom', message })
    return z.NEVER
  })

/** 分页页码归一化（小于 min 或非有限数字回落 defaultValue） */
export const pageSchema = (defaultValue = 1, min = 1) =>
  z.unknown().optional().transform((val): number => {
    const n = typeof val === 'number' ? val : typeof val === 'string' && val.trim() !== '' ? Number(val) : NaN
    if (!Number.isFinite(n) || n < min) return defaultValue
    return Math.floor(n)
  })

/** 分页大小归一化（回落 defaultValue 并裁剪到 [min, max]） */
export const pageSizeSchema = (defaultValue = 20, min = 1, max = 100) =>
  z.unknown().optional().transform((val): number => {
    const n = typeof val === 'number' ? val : typeof val === 'string' && val.trim() !== '' ? Number(val) : NaN
    if (!Number.isFinite(n) || n < min) return defaultValue
    return Math.min(max, Math.floor(n))
  })

/** 查询串布尔值：仅接受 'true' / 'false' / 未传 / 空串 */
export const boolStringSchema = (invalidMessage: string = VALIDATION_MSG.PARAM_INVALID) =>
  z.unknown().optional().transform((val, ctx): boolean => {
    if (val === undefined || val === null || val === '') return false
    if (val === 'true') return true
    if (val === 'false') return false
    ctx.addIssue({ code: 'custom', message: invalidMessage })
    return z.NEVER
  })

/** 管理端布尔兼容：true / 'true' / '1' 视为 true，其余视为 false */
export const adminBoolSchema = z.unknown().optional().transform((val): boolean => val === true || val === 'true' || val === '1')

/** IANA 时区校验（空值回落默认东八区，非法提示「时区不正确」） */
export const timezoneSchema = (message: string = VALIDATION_MSG.TIMEZONE_INVALID) =>
  z.unknown().optional().transform((val, ctx): string => {
    const resolved = resolveTimeZone(val)
    if (!resolved.ok) {
      ctx.addIssue({ code: 'custom', message })
      return z.NEVER
    }
    return resolved.timeZone
  })

/** 精确归属人逗号分隔 ID 列表（空表示「全部」；含空段或重复则报错） */
export const commaIdsSchema = (invalidMessage: string = '归属人列表无效') =>
  z.unknown().optional().transform((val, ctx): string[] => {
    if (val === undefined || val === null || val === '') return []
    if (typeof val !== 'string') {
      ctx.addIssue({ code: 'custom', message: invalidMessage })
      return z.NEVER
    }
    const ids = val.split(',').map((item) => item.trim())
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', message: invalidMessage })
      return z.NEVER
    }
    return ids
  })

/** 查询串单值读取（多值数组回落 undefined，等价 queryString） */
export const queryTextSchema = z.unknown().optional().transform((val): string | undefined =>
  typeof val === 'string' ? val : undefined
)
