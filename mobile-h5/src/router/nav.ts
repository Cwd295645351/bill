/** 401 清会话后的跳转，由路由在挂载时注入，避免 http 层直接依赖 router 实例 */

let goLogin: (redirect?: string) => void = (redirect) => {
  const q = redirect && redirect !== '/login' ? `?redirect=${encodeURIComponent(redirect)}` : ''
  window.location.assign(`/mobile/login${q}`)
}

export function setLoginNavigator(fn: (redirect?: string) => void) {
  goLogin = fn
}

export function navigateToLogin(redirect?: string) {
  goLogin(redirect)
}
