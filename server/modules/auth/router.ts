import { currentUserId } from '../../http/current-user'
import { viewOriginOf } from '../../http/view-origin'
import { readClientSource } from '../../http/client-source'
import { queryString, readBody, type HttpContext } from '../../types/domain'
import type { Next } from 'koa'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { getLoginConfig, updateEncryptionKey, assertAdmin, isAdminUser, login, register, wxLogin, wxBind, wxRegister, updateProfile, changePassword, updateAvatar, toClientUser, findUserById, findUserIdByUsername } from './service'
import { writeSecurityEventFromCtx } from '../../utils/ops-record'
import { clientTraceOf } from '../../http/client-channel'
import { createCaptcha, consumeCaptcha } from '../../utils/captcha'
import { xssData } from '../../utils/xss'
import {
  noteSourceWindow,
  readLoginPause,
  recordPasswordFail,
  clearPasswordFail,
  pauseMessage,
  rateLimitMessage,
  isPasswordMismatch,
  LimitStoreUnavailableError,
  type SourceWindowHit
} from './limit'
import { consumeRefreshToken, hashToken, issueTokens, persistRefreshToken, revokeUserTokens } from './tokens'
import { getAvatarFile } from './avatar-service'
import type { UserRecord } from '../../types/entities'
import type {
  AvatarUploadInput,
  CaptchaResult,
  ChangePasswordInput,
  LoginConfigResult,
  LoginInput,
  LoginResult,
  RefreshTokenInput,
  RefreshTokenResult,
  RegisterInput,
  UpdateProfileInput,
  WxAuthedResult,
  WxBindInput,
  WxLoginInput,
  WxNeedBindResult,
  WxRegisterInput,
  WxRegisterPendingResult
} from './types'

import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/common` })

/** 账号为 3 到 20 位字母、数字或下划线 */
const USERNAME_PATTERN = /^\w{3,20}$/

/** 用户名或密码不合法时返回中文说明，通过时返回已收窄的账号和密码 */
const readCredentials = (username: unknown, password: unknown) => {
  if (username === null || username === undefined || !USERNAME_PATTERN.test(username as string)) {
    return '用户名不符合规范'
  }
  if (password === null || password === undefined || typeof password !== 'string' || !password.length) {
    return '密码不符合规范'
  }
  return { username: username as string, password }
}

/** 与验密相同的规范化登录名，供失败计数与暂停 Key 使用 */
const normalizedLoginName = (username: string) => xssData(username)

/**
 * 滑块通过后：登录/绑定已有账号优先返回暂停文案，否则来源过频。
 * @returns true 表示已写入拒绝响应，调用方应停止
 */
const rejectPausedOrRateLimited = async (
  ctx: HttpContext,
  loginName: string | null,
  sourceHit: SourceWindowHit,
  rateDetail: 'pwd' | 'cap' | 'wx' = 'pwd'
): Promise<boolean> => {
  if (loginName) {
    const pause = await readLoginPause(loginName)
    if (pause.paused) {
      const userId = await findUserIdByUsername(loginName)
      writeSecurityEventFromCtx(ctx, {
        action: 'login_paused_reject',
        outcome: 'error',
        loginName,
        userId
      })
      ctx.body = new ResModel(null, pauseMessage(pause.remainingMs), 'error')
      return true
    }
  }
  if (sourceHit.over) {
    writeSecurityEventFromCtx(ctx, {
      action: 'source_rate_limited',
      outcome: 'error',
      loginName,
      detail: rateDetail
    })
    ctx.body = new ResModel(null, rateLimitMessage(sourceHit.remainingMs), 'error')
    return true
  }
  return false
}

const LIMIT_BUSY = '系统繁忙，请稍后再试'

const isLimitBusy = (err: unknown) => err instanceof LimitStoreUnavailableError

const replyBusy = (ctx: HttpContext) => {
  ctx.body = new ResModel(null, LIMIT_BUSY, 'error')
}

const readSourceWindow = async (ctx: HttpContext, kind: 'pwd' | 'cap' | 'wx') => {
  try {
    return await noteSourceWindow(kind, readClientSource(ctx))
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return null
    }
    throw err
  }
}

// 滑块验证码（登录/注册/绑定前拉取）。入参 CaptchaInput 没有字段
router.get('/captcha', async (ctx: HttpContext) => {
  const sourceHit = await readSourceWindow(ctx, 'cap')
  if (!sourceHit) return
  if (sourceHit.over) {
    writeSecurityEventFromCtx(ctx, { action: 'source_rate_limited', outcome: 'error', detail: 'cap' })
    ctx.body = new ResModel(null, rateLimitMessage(sourceHit.remainingMs), 'error')
    return
  }
  try {
    const data: CaptchaResult = await createCaptcha()
    ctx.body = new ResModel(data, '获取成功')
  } catch (err: unknown) {
    console.error(err)
    ctx.body = new ResModel(null, '获取滑块失败', 'error')
  }
})

// 登录
router.post('/login', async (ctx: HttpContext, next: Next) => {
  try {
    const sourceHit = await readSourceWindow(ctx, 'pwd')
    if (!sourceHit) return
    const data = readBody<LoginInput>(ctx)
    const credentials = readCredentials(data.username, data.password)
    if (typeof credentials === 'string') {
      ctx.body = new ResModel(null, credentials, 'error')
      return
    }
    const { username, password } = credentials
    const loginName = normalizedLoginName(username)
    const captchaErr = await consumeCaptcha(data.captchaId, data.captchaX)
    if (captchaErr) {
      ctx.body = new ResModel(null, captchaErr, 'error')
      return
    }
    if (await rejectPausedOrRateLimited(ctx, loginName, sourceHit)) return
    const [err, res] = await login(username, password)
    if (res) {
      await clearPasswordFail(loginName)
      writeSecurityEventFromCtx(ctx, {
        action: 'login_password',
        outcome: 'success',
        loginName,
        userId: String(res.id)
      })
      ctx.body = new ResModel(await writeLoginResult(ctx, res), '登录成功')
    } else {
      if (isPasswordMismatch(err)) {
        const userId = await findUserIdByUsername(loginName)
        const trace = clientTraceOf(ctx)
        await recordPasswordFail(loginName, { ...trace, userId })
        writeSecurityEventFromCtx(ctx, {
          action: 'password_mismatch',
          outcome: 'error',
          loginName,
          userId
        })
      }
      ctx.body = new ResModel(null, err, 'error')
    }
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return
    }
    throw err
  }
})

/** 组装与密码登录一致的令牌响应，并写入 session 供 H5 / PC 刷新令牌 */
const writeLoginResult = async (ctx: HttpContext, user: UserRecord): Promise<LoginResult> => {
  const userId = String(user.id)
  const clientUser = toClientUser(user, viewOriginOf(ctx))
  const userInfo = clientUser || user
  const { accessToken, refreshToken, expiresIn } = issueTokens(userId)
  const refreshHash = await persistRefreshToken(userId, refreshToken)
  if (ctx.session) {
    ctx.session.bill_userId = userId
    ctx.session.bill_refreshToken = refreshHash
  }
  const isAdmin = await isAdminUser(userId)
  return {
    accessToken,
    refreshToken,
    expiresIn,
    userInfo: { ...userInfo, isAdmin }
  }
}

// 小程序静默登录
router.post('/wxLogin', async (ctx: HttpContext) => {
  try {
    const sourceHit = await readSourceWindow(ctx, 'wx')
    if (!sourceHit) return
    if (sourceHit.over) {
      writeSecurityEventFromCtx(ctx, { action: 'source_rate_limited', outcome: 'error', detail: 'wx' })
      ctx.body = new ResModel(null, rateLimitMessage(sourceHit.remainingMs), 'error')
      return
    }
    const code = readBody<WxLoginInput>(ctx).code
    if (!code || typeof code !== 'string') {
      ctx.body = new ResModel(null, 'code不能为空', 'error')
      return
    }
    const [err, res] = await wxLogin(code)
    if (!res) {
      ctx.body = new ResModel(null, err, 'error')
      return
    }
    if (res.needBind) {
      writeSecurityEventFromCtx(ctx, { action: 'wechat_need_bind', outcome: 'error' })
      const payload: WxNeedBindResult = { needBind: true, bindTicket: res.bindTicket }
      ctx.body = new ResModel(payload, '需要绑定账号')
      return
    }
    writeSecurityEventFromCtx(ctx, {
      action: 'login_wechat',
      outcome: 'success',
      userId: String(res.user.id)
    })
    const payload: WxAuthedResult = { ...(await writeLoginResult(ctx, res.user)), needBind: false }
    ctx.body = new ResModel(payload, '登录成功')
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return
    }
    throw err
  }
})

// 小程序首次绑定已有账号
router.post('/wxBind', async (ctx: HttpContext) => {
  try {
  const sourceHit = await readSourceWindow(ctx, 'pwd')
  if (!sourceHit) return
  const data = readBody<WxBindInput>(ctx) || {}
  const { bindTicket } = data
  const credentials = readCredentials(data.username, data.password)
  if (!bindTicket || typeof bindTicket !== 'string') {
    ctx.body = new ResModel(null, '绑定凭证不能为空', 'error')
    return
  }
  if (typeof credentials === 'string') {
    ctx.body = new ResModel(null, credentials, 'error')
    return
  }
  const { username, password } = credentials
  const loginName = normalizedLoginName(username)
  const captchaErr = await consumeCaptcha(data.captchaId, data.captchaX)
  if (captchaErr) {
    ctx.body = new ResModel(null, captchaErr, 'error')
    return
  }
  if (await rejectPausedOrRateLimited(ctx, loginName, sourceHit)) return
  const [err, user] = await wxBind({ bindTicket, username, password })
  if (!user) {
    if (isPasswordMismatch(err)) {
      const userId = await findUserIdByUsername(loginName)
      const trace = clientTraceOf(ctx)
      await recordPasswordFail(loginName, { ...trace, userId })
      writeSecurityEventFromCtx(ctx, {
        action: 'password_mismatch',
        outcome: 'error',
        loginName,
        userId
      })
    } else {
      writeSecurityEventFromCtx(ctx, {
        action: 'wechat_bind_error',
        outcome: 'error',
        loginName
      })
    }
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  await clearPasswordFail(loginName)
  writeSecurityEventFromCtx(ctx, {
    action: 'wechat_bind',
    outcome: 'success',
    loginName,
    userId: String(user.id)
  })
  const payload: WxAuthedResult = { ...(await writeLoginResult(ctx, user)), needBind: false }
  ctx.body = new ResModel(payload, '绑定成功')
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return
    }
    throw err
  }
})

// 登出：须带有效访问凭证，吊销该用户此前令牌
router.post('/logout', async (ctx: HttpContext, next: Next) => {
  const userId = currentUserId(ctx)
  if (userId) {
    try {
      await revokeUserTokens(userId)
    } catch (err: unknown) {
      console.error('吊销令牌失败：', err instanceof Error ? err.message : err)
    }
    ctx.session = null
    writeSecurityEventFromCtx(ctx, { action: 'logout', outcome: 'success', userId })
    ctx.body = new ResModel(null, '登出成功')
  } else {
    ctx.body = new ResModel(null, '账号已登出', 'error')
  }
})

// 刷新token：不依赖未过期的访问凭证，以 Redis 中的刷新哈希为准
router.put('/refreshToken', async (ctx: HttpContext, next: Next) => {
  const { refreshToken } = readBody<RefreshTokenInput>(ctx)
  if (!refreshToken || typeof refreshToken !== 'string') {
    ctx.body = new ResModel(null, '无效参数refreshToken', 'error')
    return
  }
  try {
    const sessionHash = ctx.session?.bill_refreshToken
    if (sessionHash && sessionHash !== hashToken(refreshToken)) {
      ctx.body = new ResModel(null, '无效参数refreshToken', 'error')
      return
    }
    const userId = await consumeRefreshToken(refreshToken)
    if (!userId) {
      ctx.body = new ResModel(null, '无效参数refreshToken', 'error')
      return
    }
    if (ctx.session?.bill_userId && ctx.session.bill_userId !== userId) {
      ctx.body = new ResModel(null, '无效参数refreshToken', 'error')
      return
    }
    const user = await findUserById(userId)
    if (!user) {
      ctx.body = new ResModel(null, '无效参数refreshToken', 'error')
      return
    }
    const issued = issueTokens(userId)
    const refreshHash = await persistRefreshToken(userId, issued.refreshToken)
    if (ctx.session) {
      ctx.session.bill_userId = userId
      ctx.session.bill_refreshToken = refreshHash
    }
    const retData: RefreshTokenResult = {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresIn: issued.expiresIn,
      userId
    }
    ctx.body = new ResModel(retData, '刷新成功')
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return
    }
    console.error(err)
    ctx.body = new ResModel(null, '无效参数refreshToken', 'error')
  }
})

// 注册（计入来源次数，不计入登录名失败，不被登录名暂停拦截开户）
router.post('/register', async (ctx: HttpContext, next: Next) => {
  try {
    const sourceHit = await readSourceWindow(ctx, 'pwd')
    if (!sourceHit) return
    const data = readBody<RegisterInput>(ctx)
    const credentials = readCredentials(data.username, data.password)
    const nickName = data.nickName || ''
    if (typeof credentials === 'string') {
      ctx.body = new ResModel(null, credentials, 'error')
      return
    }
    const { username, password } = credentials
    const captchaErr = await consumeCaptcha(data.captchaId, data.captchaX)
    if (captchaErr) {
      ctx.body = new ResModel(null, captchaErr, 'error')
      return
    }
    if (await rejectPausedOrRateLimited(ctx, null, sourceHit)) return
    const [err, res] = await register(username, password, nickName)
    if (res) {
      ctx.body = new ResModel(res, '注册成功')
    } else {
      ctx.body = new ResModel(null, err, 'error')
    }
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return
    }
    throw err
  }
})

// 小程序注册即绑定
router.post('/wxRegister', async (ctx: HttpContext) => {
  try {
  const sourceHit = await readSourceWindow(ctx, 'pwd')
  if (!sourceHit) return
  const data = readBody<WxRegisterInput>(ctx) || {}
  const nickName = data.nickName || ''
  const credentials = readCredentials(data.username, data.password)
  if (!data.bindTicket || typeof data.bindTicket !== 'string') {
    ctx.body = new ResModel(null, '绑定凭证不能为空', 'error')
    return
  }
  if (typeof credentials === 'string') {
    ctx.body = new ResModel(null, credentials, 'error')
    return
  }
  const { username, password } = credentials
  const bindTicket = data.bindTicket
  const captchaErr = await consumeCaptcha(data.captchaId, data.captchaX)
  if (captchaErr) {
    ctx.body = new ResModel(null, captchaErr, 'error')
    return
  }
  if (await rejectPausedOrRateLimited(ctx, null, sourceHit)) return
  const outcome = await wxRegister({ bindTicket, username, password, nickName })
  if (outcome.status === 'ok') {
    const payload: WxAuthedResult = { ...(await writeLoginResult(ctx, outcome.user)), needBind: false }
    ctx.body = new ResModel(payload, '注册成功')
    return
  }
  if (outcome.status === 'createdNeedBind') {
    const payload: WxRegisterPendingResult = { accountCreated: true, username: outcome.username }
    ctx.body = new ResModel(payload, outcome.message, 'error')
    return
  }
  ctx.body = new ResModel(null, outcome.message, 'error')
  } catch (err: unknown) {
    if (isLimitBusy(err)) {
      replyBusy(ctx)
      return
    }
    throw err
  }
})

// 修改个人信息（昵称）
router.put('/profile', async (ctx: HttpContext) => {
  const data = readBody<UpdateProfileInput>(ctx) || {}
  const nickName = typeof data.nickName === 'string' ? data.nickName : ''
  const [err, res] = await updateProfile(currentUserId(ctx), nickName, viewOriginOf(ctx))
  if (res) {
    ctx.body = new ResModel(res, '更新成功')
  } else ctx.body = new ResModel(null, err, 'error')
})

// 修改密码
router.put('/password', async (ctx: HttpContext) => {
  const data = readBody<ChangePasswordInput>(ctx) || {}
  const oldPassword = typeof data.oldPassword === 'string' ? data.oldPassword : ''
  const newPassword = typeof data.newPassword === 'string' ? data.newPassword : ''
  if (!oldPassword || !newPassword) {
    ctx.body = new ResModel(null, '请填写旧密码和新密码', 'error')
    return
  }
  const [err, res] = await changePassword(currentUserId(ctx), oldPassword, newPassword)
  if (res) {
    ctx.session = null
    ctx.body = new ResModel(res, '密码已更新，请重新登录')
  } else ctx.body = new ResModel(null, err, 'error')
})

// 上传头像
router.post('/avatar', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx)
  const uploaded: AvatarUploadInput['file'] = ctx.request.files && ctx.request.files.file
  const one = Array.isArray(uploaded) ? uploaded[0] : uploaded
  if (!one) {
    ctx.body = new ResModel(null, '头像没有保存成功', 'error')
    return
  }
  const [err, res] = await updateAvatar(userId, one, viewOriginOf(ctx))
  if (res) ctx.body = new ResModel(res, '头像已更新')
  else ctx.body = new ResModel(null, err, 'error')
})

// 按签名打开头像（img/CSS 可直链）
router.get('/avatar/file', async (ctx: HttpContext) => {
  const userId = queryString(ctx.query.userId)
  const exp = queryString(ctx.query.exp)
  const sig = queryString(ctx.query.sig)
  const [err, res] = await getAvatarFile({ userId, exp, sig })
  if (!res) {
    ctx.status = 403
    ctx.body = new ResModel(null, err || '无权查看', 'error')
    return
  }
  ctx.set('Content-Type', res.contentType || 'application/octet-stream')
  ctx.set('Cache-Control', 'private, max-age=600')
  ctx.body = res.buffer
})

// 获取登录配置。入参 LoginConfigInput 没有字段
router.get('/login_config', async (ctx: HttpContext, next: Next) => {
  const [err, res] = await getLoginConfig()
  if (res) {
    const payload: LoginConfigResult = { publicKey: res.publicKey }
    ctx.body = new ResModel(payload, '获取成功')
  } else ctx.body = new ResModel(null, err, 'error')
})

// 更新密钥：仅管理员。入参 UpdateEncryptionInput 没有字段
router.put('/encryption', async (ctx: HttpContext, next: Next) => {
  const denied = await assertAdmin(currentUserId(ctx))
  if (denied) {
    ctx.body = new ResModel(null, denied, 'error')
    return
  }
  const [err, res] = await updateEncryptionKey(currentUserId(ctx))
  if (res) ctx.body = new ResModel(null, '更新密钥成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
