/**
 * 助手会话 / 偏好 JSON API。
 */
import { AI } from '@/utils/api-services'

export type SessionSummary = { id: string; title: string; updatedAt: number }
export type SessionGroup = { label: string; sessions: SessionSummary[] }

export type ChatPreferences = {
  answerStyle: 'concise' | 'detailed'
  amountFocus: 'consumption' | 'expense'
  note: string | null
}

export const createChatSession = AI.post('/chat/sessions')
export const listChatSessions = AI.get('/chat/sessions')
export const getChatSession = (sessionId: string) => AI.get(`/chat/sessions/${encodeURIComponent(sessionId)}`)
export const deleteChatSession = (sessionId: string) =>
  AI.delete(`/chat/sessions/${encodeURIComponent(sessionId)}`)

/** 显式中止某会话正在生成的回答（「停止」按钮、删除会话） */
export const abortChatStream = AI.post('/chat/abort')

export const getChatPreferences = AI.get('/chat/preferences')
export const putChatPreferences = AI.put('/chat/preferences')
export const deleteChatPreferences = AI.delete('/chat/preferences')
