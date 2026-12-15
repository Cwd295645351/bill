import type { Context, Next } from 'koa'
import { isAccessRevoked } from './tokens'

/** koa-jwt 验签之后核对吊销时间。Redis 不可用时拒绝，避免已登出令牌继续放行。 */
export async function jwtGuard(ctx: Context, next: Next) {
  const user = ctx.state && (ctx.state as { user?: { userId?: string; iat?: number } }).user
  if (!user || !user.userId) {
    await next()
    return
  }
  try {
    if (await isAccessRevoked(String(user.userId), user.iat)) {
      ctx.status = 401
      ctx.body = {
        retCode: 401,
        message: '接口鉴权失败，请重新登录'
      }
      return
    }
  } catch (err: unknown) {
    console.error('核对令牌吊销失败：', err instanceof Error ? err.message : err)
    ctx.status = 401
    ctx.body = {
      retCode: 401,
      message: '接口鉴权失败，请重新登录'
    }
    return
  }
  await next()
}
