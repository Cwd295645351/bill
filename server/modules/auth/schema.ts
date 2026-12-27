import { z } from 'zod'
import { requiredTextSchema } from '../../http/validate'

/** 账号为 3 到 20 位字母、数字或下划线 */
const USERNAME_PATTERN = /^\w{3,20}$/

const usernameSchema = z
  .string({ error: '用户名不符合规范' })
  .regex(USERNAME_PATTERN, { error: '用户名不符合规范' })

/** 口令密文：只校验非空字符串，绝不做 trim 或内容清洗（FR-008） */
const passwordCipherSchema = z
  .string({ error: '密码不符合规范' })
  .min(1, { error: '密码不符合规范' })

/** 保留「绑定凭证不能为空」原文（小程序 pages/bind 按「凭证」做分支处理） */
const bindTicketSchema = requiredTextSchema('绑定凭证不能为空')

const optionalNickNameSchema = z.unknown().optional().transform((v): string => (typeof v === 'string' ? v : ''))

export const loginBodySchema = z.looseObject({
  username: usernameSchema,
  password: passwordCipherSchema,
  captchaId: z.unknown().optional(),
  captchaX: z.unknown().optional()
})

export const registerBodySchema = z.looseObject({
  username: usernameSchema,
  password: passwordCipherSchema,
  nickName: optionalNickNameSchema,
  captchaId: z.unknown().optional(),
  captchaX: z.unknown().optional()
})

export const wxLoginBodySchema = z.looseObject({
  code: requiredTextSchema('code不能为空')
})

export const wxBindBodySchema = z.looseObject({
  bindTicket: bindTicketSchema,
  username: usernameSchema,
  password: passwordCipherSchema,
  captchaId: z.unknown().optional(),
  captchaX: z.unknown().optional()
})

export const wxRegisterBodySchema = z.looseObject({
  bindTicket: bindTicketSchema,
  username: usernameSchema,
  password: passwordCipherSchema,
  nickName: optionalNickNameSchema,
  captchaId: z.unknown().optional(),
  captchaX: z.unknown().optional()
})

export const refreshTokenBodySchema = z.looseObject({
  refreshToken: requiredTextSchema('无效参数refreshToken')
})

export const updateProfileBodySchema = z.looseObject({
  nickName: optionalNickNameSchema
})

/** 改密口令密文同样不做 trim 或清洗（FR-008） */
export const changePasswordBodySchema = z.looseObject({
  oldPassword: requiredTextSchema('请填写旧密码和新密码'),
  newPassword: requiredTextSchema('请填写旧密码和新密码')
})
