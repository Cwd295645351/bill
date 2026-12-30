import ky, { HTTPError, type Options } from 'ky'
import i18n, { getLocale } from '@/i18n'
import { toast } from '@/utils/toast'
import {
  accessToken,
  clearSession,
  getExpiresAt,
  isAuthenticated,
  patchTokens,
  refreshTokenValue,
} from '@/session'
import { currentPathForRedirect, navigateToLogin } from '@/session/nav'

export interface ResModel<T = unknown> {
  retCode: number
  message: string
  data: T
}

export type RequestConfig = {
  url: string
  method?: string
  data?: unknown
  params?: Record<string, unknown>
  silent?: boolean
  timeout?: number
  blob?: boolean
}

function stripUndefined(params?: Record<string, unknown>) {
  if (!params) return undefined
  const next: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    next[key] = value as string | number | boolean
  }
  return Object.keys(next).length ? next : undefined
}

function pathOf(url: string) {
  return String(url || '').replace(/^\//, '')
}

function isAuthExempt(url: string) {
  const p = pathOf(url)
  return (
    p.endsWith('common/login_config') ||
    p.endsWith('common/captcha') ||
    p.endsWith('common/login') ||
    p.endsWith('common/register')
  )
}

let refreshing: Promise<boolean> | null = null

const refreshClient = ky.create({
  prefix: '/api/v1',
  timeout: 30000,
  retry: 0,
  hooks: {
    beforeRequest: [
      ({ request }) => {
        request.headers.set('Accept-Language', getLocale())
        const token = accessToken()
        if (token) request.headers.set('Authorization', `bearer ${token}`)
      },
    ],
  },
})

async function tryRefresh(): Promise<boolean> {
  const rt = refreshTokenValue()
  if (!rt) return false
  try {
    const res = await refreshClient
      .put('common/refreshToken', { json: { refreshToken: rt } })
      .json<ResModel<{ accessToken: string; refreshToken: string; expiresIn: number; userId?: string }>>()
    if (res?.retCode === 0 && res.data) {
      patchTokens(res.data)
      return true
    }
  } catch {
    /* 刷新失败走清会话 */
  }
  return false
}

function singleFlightRefresh() {
  if (!refreshing) {
    refreshing = tryRefresh().finally(() => {
      refreshing = null
    })
  }
  return refreshing
}

function forceLogin(message?: string) {
  clearSession()
  if (message) toast.error(message)
  const redirect = currentPathForRedirect()
  if (!redirect.startsWith('/login')) navigateToLogin(redirect)
}

const api = ky.create({
  prefix: '/api/v1',
  timeout: 30000,
  retry: 0,
  hooks: {
    beforeRequest: [
      async ({ request }) => {
        request.headers.set('Accept-Language', getLocale())
        const url = request.url
        if (isAuthExempt(url)) return
        const expiresAt = getExpiresAt()
        if (isAuthenticated() && expiresAt && Date.now() >= expiresAt) {
          const ok = await singleFlightRefresh()
          if (!ok) {
            forceLogin(i18n.t('common:http.authFailed'))
            throw new Error(i18n.t('common:http.sessionExpired'))
          }
        }
        const token = accessToken()
        if (token) request.headers.set('Authorization', `bearer ${token}`)
      },
    ],
    afterResponse: [
      async ({ request, response }) => {
        if (isAuthExempt(request.url)) return
        if (request.headers.get('X-Auth-Retry') === '1') return
        let body: ResModel | null = null
        const contentType = response.headers.get('content-type') || ''
        if (contentType.includes('json')) {
          try {
            body = await response.clone().json()
          } catch {
            body = null
          }
        }
        const is401 = response.status === 401 || body?.retCode === 401
        if (!is401) return
        // 退出登录即使 401 也不刷新或弹「请重新登录」，由调用方清会话
        if (pathOf(request.url).endsWith('common/logout')) return

        const ok = await singleFlightRefresh()
        if (ok) {
          const token = accessToken()
          const headers = new Headers(request.headers)
          headers.set('Accept-Language', getLocale())
          if (token) headers.set('Authorization', `bearer ${token}`)
          headers.set('X-Auth-Retry', '1')
          return fetch(new Request(request, { headers }))
        }
        const fallbackMsg = i18n.t('common:http.authFailed')
        forceLogin(body?.message || fallbackMsg)
        throw Object.assign(new Error(body?.message || fallbackMsg), body || { retCode: 401 })
      },
    ],
  },
})

function showNetworkError(message: string, silent?: boolean) {
  if (!silent) toast.error(message)
}

export async function request<T = unknown>(config: RequestConfig): Promise<ResModel<T>> {
  const method = String(config.method || 'GET').toUpperCase()
  const isForm = typeof FormData !== 'undefined' && config.data instanceof FormData
  const options: Options = {
    method,
    timeout: config.timeout ?? 30000,
    searchParams: stripUndefined(config.params) as Record<string, string | number | boolean> | undefined,
    retry: 0,
  }
  if (isForm) {
    options.body = config.data as FormData
  } else if (config.data !== undefined && method !== 'GET') {
    options.json = config.data
  }

  try {
    if (config.blob) {
      const res = await api(pathOf(config.url), options)
      const blob = await res.blob()
      return { retCode: 0, message: '', data: { blob, headers: res.headers } as T }
    }
    return await api(pathOf(config.url), options).json<ResModel<T>>()
  } catch (error) {
    if (error && typeof error === 'object' && 'retCode' in error) {
      return error as ResModel<T>
    }
    const netMsg = i18n.t('common:http.networkError')
    if (error instanceof HTTPError) {
      let message = netMsg
      try {
        const body = (await error.response.json()) as ResModel
        if (body?.message) message = body.message
        if (config.silent && body) return body as ResModel<T>
      } catch {
        /* 非 JSON */
      }
      showNetworkError(message, config.silent)
      return { retCode: -1, message, data: undefined as T }
    }
    showNetworkError(netMsg, config.silent)
    return { retCode: -1, message: netMsg, data: undefined as T }
  }
}

export default api
