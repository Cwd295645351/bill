import type { Context, Next } from 'koa'

/** API 响应的基础安全头。HTML 的 CSP / HSTS 由 Nginx 下发。 */
export function securityHeaders() {
  return async (ctx: Context, next: Next) => {
    ctx.set('X-Content-Type-Options', 'nosniff')
    ctx.set('X-Frame-Options', 'DENY')
    ctx.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    ctx.set('X-DNS-Prefetch-Control', 'off')
    ctx.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    if (process.env.NODE_ENV === 'production') {
      ctx.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    }
    await next()
  }
}
