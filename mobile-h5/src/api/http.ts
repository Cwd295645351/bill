import ky, { HTTPError, type Options } from 'ky'
import { Toast } from 'antd-mobile'
import { useSessionStore } from '@/stores/session'
import { navigateToLogin } from '@/router/nav'
import i18n, { getCurrentLocale } from '@/i18n'

export interface ResModel<T = any> {
  retCode: number
  message: string
  data: T
}

export type RequestConfig = {
  url: string
  method?: string
  data?: any
  params?: Record<string, any>
  silent?: boolean
  timeout?: number
}

function stripUndefined(params?: Record<string, any>) {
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

let refreshing: Promise<boolean> | null = null

const refreshClient = ky.create({
  prefix: '/api/v1',
  timeout: 30000,
  retry: { limit: 0 },
  hooks: {
    beforeRequest: [
      ({ request }) => {
        const token = useSessionStore.getState().accessToken()
        if (token) request.headers.set('Authorization', `bearer ${token}`)
        request.headers.set('Accept-Language', getCurrentLocale())
      },
    ],
  },
})

async function tryRefresh(): Promise<boolean> {
  const session = useSessionStore.getState()
  const rt = session.refreshToken()
  if (!rt) return false
  try {
    const res = await refreshClient
      .put('common/refreshToken', {
        json: { refreshToken: rt },
      })
      .json<
        ResModel<{
          accessToken: string
          refreshToken: string
          expiresIn: number
          userId?: string
        }>
      >()
    if (res?.retCode === 0 && res.data) {
      session.patchTokens(res.data)
      return true
    }
  } catch {
    /* refresh failed -> clear session */
  }
  return false
}

export function refreshAccessToken(): Promise<boolean> {
  if (!refreshing) {
    refreshing = tryRefresh().finally(() => {
      refreshing = null
    })
  }
  return refreshing
}

export function forceLogin(message?: string) {
  const session = useSessionStore.getState()
  session.clearSession()
  if (message) Toast.show({ content: message })
  const redirect = `${window.location.pathname}${window.location.search}`.replace(/^\/mobile/, '') || '/bills'
  if (!redirect.startsWith('/login')) {
    navigateToLogin(redirect)
  }
}

const api = ky.create({
  prefix: '/api/v1',
  timeout: 30000,
  retry: { limit: 1, statusCodes: [] },
  hooks: {
    beforeRequest: [
      ({ request }) => {
        const token = useSessionStore.getState().accessToken()
        if (token) request.headers.set('Authorization', `bearer ${token}`)
        request.headers.set('Accept-Language', getCurrentLocale())
      },
    ],
    afterResponse: [
      async ({ request, response, retryCount }) => {
        let body: ResModel | null = null
        try {
          body = await response.clone().json()
        } catch {
          body = null
        }
        const is401 = response.status === 401 || body?.retCode === 401
        if (!is401) return

        const expiredMsg = body?.message || i18n.t('common:sessionExpired')
        if (retryCount > 0) {
          forceLogin(expiredMsg)
          throw Object.assign(new Error(expiredMsg), body || { retCode: 401 })
        }

        if (!refreshing) {
          refreshing = tryRefresh().finally(() => {
            refreshing = null
          })
        }
        const ok = await refreshing
        if (ok) {
          const token = useSessionStore.getState().accessToken()
          const headers = new Headers(request.headers)
          if (token) headers.set('Authorization', `bearer ${token}`)
          headers.set('Accept-Language', getCurrentLocale())
          return fetch(new Request(request, { headers }))
        }
        forceLogin(expiredMsg)
        throw Object.assign(new Error(expiredMsg), body || { retCode: 401 })
      },
    ],
  },
})

export async function request<T = any>(config: RequestConfig): Promise<ResModel<T>> {
  const method = String(config.method || 'GET').toUpperCase()
  const isForm = typeof FormData !== 'undefined' && config.data instanceof FormData
  const options: Options = {
    method,
    timeout: config.timeout ?? 30000,
    searchParams: stripUndefined(config.params) as Record<string, string | number | boolean> | undefined,
    retry: { limit: 1, statusCodes: [] },
  }
  if (isForm) {
    options.body = config.data
  } else if (config.data !== undefined && method !== 'GET') {
    options.json = config.data
  }

  try {
    return await api(pathOf(config.url), options).json<ResModel<T>>()
  } catch (error) {
    if (error && typeof error === 'object' && 'retCode' in error) {
      return error as ResModel<T>
    }
    const netMsg = i18n.t('common:networkError')
    if (error instanceof HTTPError) {
      let message = netMsg
      try {
        const body = (await error.response.json()) as ResModel
        if (body?.message) message = body.message
        if (config.silent && body) return body
      } catch {
        /* non-JSON */
      }
      if (!config.silent) Toast.show({ content: message })
      return { retCode: -1, message, data: undefined as T }
    }
    if (!config.silent) Toast.show({ content: netMsg })
    return { retCode: -1, message: netMsg, data: undefined as T }
  }
}

export default api
