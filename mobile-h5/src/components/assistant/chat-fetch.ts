import i18n, { getCurrentLocale } from '@/i18n'
import { forceLogin, refreshAccessToken, type ResModel } from '@/api/http'
import { useSessionStore } from '@/stores/session'

function buildHeaders(initHeaders?: HeadersInit): Headers {
  const headers = new Headers(initHeaders)
  const token = useSessionStore.getState().accessToken()
  if (token) {
    headers.set('Authorization', `bearer ${token}`)
  } else {
    headers.delete('Authorization')
  }
  headers.set('Accept-Language', getCurrentLocale())
  return headers
}

function isJsonResponse(response: Response): boolean {
  const ct = response.headers.get('content-type') || ''
  return ct.toLowerCase().includes('application/json')
}

async function readJsonBody(response: Response): Promise<ResModel | null> {
  try {
    return (await response.json()) as ResModel
  } catch {
    return null
  }
}

/**
 * 供 DefaultChatTransport 使用的流式 fetch：
 * - 注入最新 bearer 凭证
 * - 200 非 JSON 事件流原样透传，不克隆、不缓冲
 * - HTTP 401 或 JSON retCode === 401 时走单飞续期并重试一次，失败回登录页
 * - 非 401 的 JSON 业务错误直接抛出服务端 message，供消息区展示与重试
 */
export const chatFetch: typeof fetch = async (input, init) => {
  const run = () =>
    fetch(input, {
      ...init,
      headers: buildHeaders(init?.headers),
    })

  let response = await run()
  let jsonBody: ResModel | null = null

  if (response.status === 401 || isJsonResponse(response)) {
    jsonBody = await readJsonBody(response)
  }

  const is401 = response.status === 401 || jsonBody?.retCode === 401
  if (is401) {
    const refreshed = await refreshAccessToken()
    if (!refreshed) {
      const msg = jsonBody?.message || i18n.t('common:sessionExpired')
      forceLogin(msg)
      throw new Error(msg)
    }

    response = await run()
    jsonBody = null
    if (response.status === 401 || isJsonResponse(response)) {
      jsonBody = await readJsonBody(response)
    }

    if (response.status === 401 || jsonBody?.retCode === 401) {
      const msg = jsonBody?.message || i18n.t('common:sessionExpired')
      forceLogin(msg)
      throw new Error(msg)
    }
  }

  if (jsonBody) {
    if (jsonBody.retCode !== 0 || !response.ok) {
      throw new Error(jsonBody.message || i18n.t('assistant:requestFailed'))
    }
    return new Response(JSON.stringify(jsonBody), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  }

  if (!response.ok) {
    let message = i18n.t('assistant:requestFailed')
    try {
      const text = (await response.text()).trim()
      if (text) message = text
    } catch {
      /* 忽略读取失败 */
    }
    throw new Error(message)
  }

  return response
}
