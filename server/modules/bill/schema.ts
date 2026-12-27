import { z } from 'zod'
import { idSchema, requiredTextSchema, VALIDATION_MSG } from '../../http/validate'

const BILL_NAME_REG = /^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/

const billNameSchema = z
  .string({ error: '账本名称不符合规范' })
  .regex(BILL_NAME_REG, { error: '账本名称不符合规范' })

export const createBillBodySchema = z.looseObject({
  name: billNameSchema
})

export const renameBillBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  name: billNameSchema
})

export const billIdQuerySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

export const inviteBillBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED)
})

/** 保留「邀请码不能为空」原文（H5/小程序加入页存在关键词匹配依赖） */
export const joinBillBodySchema = z.looseObject({
  code: requiredTextSchema('邀请码不能为空')
})

export const quitBillBodySchema = z.looseObject({
  id: idSchema(VALIDATION_MSG.ID_REQUIRED),
  userId: idSchema('userId不能为空')
})
