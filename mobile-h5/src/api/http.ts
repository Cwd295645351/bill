import ky, { HTTPError, type Options } from 'ky'
import { Toast } from 'antd-mobile'
import { useSessionStore } from '@/stores/session'
import { navigateToLogin } from '@/router/nav'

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
    /* 刷新失败走清会话 */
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

        if (retryCount > 0) {
          forceLogin(body?.message || '登录已失效，请重新登录')
          throw Object.assign(new Error(body?.message || '登录已失效，请重新登录'), body || { retCode: 401 })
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
          return fetch(new Request(request, { headers }))
        }
        forceLogin(body?.message || '登录已失效，请重新登录')
        throw Object.assign(new Error(body?.message || '登录已失效，请重新登录'), body || { retCode: 401 })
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
    if (error instanceof HTTPError) {
      let message = '网络异常'
      try {
        const body = (await error.response.json()) as ResModel
        if (body?.message) message = body.message
        if (config.silent && body) return body
      } catch {
        /* 非 JSON */
      }
      if (!config.silent) Toast.show({ content: message })
      return { retCode: -1, message, data: undefined as T }
    }
    if (!config.silent) Toast.show({ content: '网络异常' })
    return { retCode: -1, message: '网络异常', data: undefined as T }
  }
}

export default api
