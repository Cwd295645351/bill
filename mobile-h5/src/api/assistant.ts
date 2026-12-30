import { request } from './http'

export type SessionSummary = { id: string; title: string; updatedAt: number }
export type SessionGroupKey = 'today' | 'yesterday' | 'last7d' | 'last30d'
export type SessionGroup = { label: string; groupKey?: SessionGroupKey; sessions: SessionSummary[] }
export type ChatPreferences = {
  answerStyle: 'concise' | 'detailed'
  amountFocus: 'consumption' | 'expense'
  note: string | null
}

export function createChatSession(data: Record<string, unknown>) {
  return request<{ sessionId: string; title: string }>({ url: 'ai/chat/sessions', method: 'POST', data })
}

export function listChatSessions(params: Record<string, unknown>) {
  return request<{ groups: SessionGroup[] }>({ url: 'ai/chat/sessions', method: 'GET', params })
}

export function getChatSession(sessionId: string, params?: Record<string, unknown>) {
  return request<{ messages?: { role: string; content: string; citations?: unknown }[] }>({
    url: `ai/chat/sessions/${encodeURIComponent(sessionId)}`,
    method: 'GET',
    params,
  })
}

export function deleteChatSession(sessionId: string, params?: Record<string, unknown>) {
  return request({ url: `ai/chat/sessions/${encodeURIComponent(sessionId)}`, method: 'DELETE', params })
}

export function abortChatStream(data: Record<string, unknown>) {
  return request({ url: 'ai/chat/abort', method: 'POST', data, silent: true })
}

export function getChatPreferences(params: Record<string, unknown>) {
  return request<{ preferences: ChatPreferences }>({ url: 'ai/chat/preferences', method: 'GET', params })
}

export function putChatPreferences(data: Record<string, unknown>) {
  return request<{ preferences?: ChatPreferences }>({ url: 'ai/chat/preferences', method: 'PUT', data })
}

export function deleteChatPreferences(params: Record<string, unknown>) {
  return request({ url: 'ai/chat/preferences', method: 'DELETE', params })
}

export type AiQuota = { used: number; limit: number; remaining: number }

export function getQuota(params: { billId: string }) {
  return request<AiQuota>({ url: 'ai/quota', method: 'GET', params })
}
