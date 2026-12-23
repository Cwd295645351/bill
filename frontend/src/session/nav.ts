import { sanitizeRedirect } from './index'

type GoLogin = (redirect?: string | null) => void

let goLogin: GoLogin = (redirect) => {
  const safe = sanitizeRedirect(redirect)
  const q = safe ? `?redirect=${encodeURIComponent(safe)}` : ''
  window.location.assign(`${import.meta.env.BASE_URL}login${q}`.replace(/\/{2,}/g, '/').replace(':/', '://'))
}

/** 路由就绪后绑定，避免 http 与 router 循环依赖 */
export function bindGoLogin(fn: GoLogin) {
  goLogin = fn
}

export function navigateToLogin(redirect?: string | null) {
  goLogin(redirect)
}

export function currentPathForRedirect() {
  const { pathname, search } = window.location
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  let path = pathname
  if (base && path.startsWith(base)) path = path.slice(base.length) || '/'
  if (!path.startsWith('/')) path = `/${path}`
  return `${path}${search}`
}
