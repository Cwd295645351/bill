import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, type UIMessage } from 'ai'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  abortChatStream,
  createChatSession,
  deleteChatPreferences,
  deleteChatSession,
  getChatPreferences,
  getChatSession,
  listChatSessions,
  putChatPreferences,
  type ChatPreferences,
  type SessionGroup,
} from '@/api/assistant'
import { accessToken } from '@/session'
import { toast } from '@/utils/toast'

const STOPPED_MARK = '> 已停止生成'
const STOPPED_SUFFIX = `\n\n${STOPPED_MARK}`
const DEFAULT_PREFS: ChatPreferences = {
  answerStyle: 'concise',
  amountFocus: 'consumption',
  note: null,
}

function textOfMessage(m: UIMessage) {
  const parts = Array.isArray(m.parts) ? m.parts : []
  return parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('')
}

function toUiMessages(rows: { role: string; content: string }[], prefix: string): UIMessage[] {
  return (rows || []).map((m, index) => ({
    id: `${prefix}-${index}`,
    role: m.role as 'user' | 'assistant',
    parts: [{ type: 'text' as const, text: m.content }],
  }))
}

function withStoppedMark(msgs: UIMessage[]): UIMessage[] {
  if (!msgs.length) return msgs
  const last = msgs[msgs.length - 1]
  if (last.role !== 'assistant') return msgs
  if (textOfMessage(last).includes(STOPPED_MARK)) return msgs
  let lastTextIdx = -1
  const parts = Array.isArray(last.parts) ? last.parts : []
  parts.forEach((p, i) => {
    if (p.type === 'text') lastTextIdx = i
  })
  if (lastTextIdx < 0) return msgs
  return [
    ...msgs.slice(0, -1),
    {
      ...last,
      parts: parts.map((p, i) =>
        i === lastTextIdx && p.type === 'text' ? { ...p, text: `${p.text.trim()}${STOPPED_SUFFIX}` } : p,
      ),
    },
  ]
}

export function useAssistantChat(billId: string) {
  const [sessionId, setSessionId] = useState('')
  const [groups, setGroups] = useState<SessionGroup[]>([])
  const [prefs, setPrefs] = useState<ChatPreferences>(DEFAULT_PREFS)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [viewLoading, setViewLoading] = useState(false)
  const [optimisticTitle, setOptimisticTitle] = useState('')
  const sessionRef = useRef(sessionId)
  sessionRef.current = sessionId

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/v1/ai/chat',
        headers: () => ({ Authorization: accessToken() ? `bearer ${accessToken()}` : '' }),
        body: () => ({
          billId,
          sessionId: sessionRef.current,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai',
        }),
      }),
    [billId],
  )

  const chat = useChat({ transport })
  const busy = chat.status === 'submitted' || chat.status === 'streaming'
  const streamingIds = busy && sessionId ? [sessionId] : []
  const sessionTitle = sessionId
    ? optimisticTitle || groups.flatMap((g) => g.sessions).find((s) => s.id === sessionId)?.title || '新对话'
    : '新对话'

  useEffect(() => {
    setSessionId('')
    sessionRef.current = ''
    setGroups([])
    setOptimisticTitle('')
    setPrefs(DEFAULT_PREFS)
    chat.setMessages([])
  }, [billId])

  async function refreshHistory() {
    if (!billId) {
      setGroups([])
      return
    }
    setHistoryLoading(true)
    try {
      const res = await listChatSessions({ billId })
      if (res.retCode === 0) {
        const next = res.data?.groups
        setGroups(Array.isArray(next) ? next : [])
      }
    } finally {
      setHistoryLoading(false)
    }
  }

  function ensureSessionInList(id: string, title: string) {
    setGroups((prev) => {
      if (prev.flatMap((g) => g.sessions).some((s) => s.id === id)) return prev
      const entry = { id, title, updatedAt: Date.now() }
      const today = prev.find((g) => g.label === '今天')
      if (today) {
        return prev.map((g) => (g.label === '今天' ? { ...g, sessions: [entry, ...g.sessions] } : g))
      }
      return [{ label: '今天', sessions: [entry] }, ...prev]
    })
  }

  async function ensureSession() {
    if (sessionRef.current) return sessionRef.current
    const res = await createChatSession({ billId })
    const id = (res.data as { sessionId?: string } | undefined)?.sessionId || ''
    if (res.retCode !== 0 || !id) {
      toast.error(res.message || '无法创建会话')
      return ''
    }
    setSessionId(id)
    sessionRef.current = id
    return id
  }

  async function send(text: string) {
    const trimmed = text.trim()
    if (!trimmed || !billId) return
    if ([...trimmed].length > 2000) {
      toast.warning('问题不能超过 2000 字')
      return
    }
    if (busy) {
      toast.warning('本轮回答还在进行，请稍候')
      return
    }
    const sid = await ensureSession()
    if (!sid) return
    const known = groups.flatMap((g) => g.sessions).some((s) => s.id === sid)
    if (!known) {
      const clean = trimmed.replace(/\s+/g, ' ')
      const tempTitle = clean.length <= 40 ? clean : `${clean.slice(0, 40)}…`
      setOptimisticTitle(tempTitle)
      ensureSessionInList(sid, tempTitle)
    }
    await chat.sendMessage({ text: trimmed })
    void refreshHistory().then(() => setOptimisticTitle(''))
  }

  async function stop() {
    const id = sessionRef.current
    if (!id || !busy) {
      chat.stop()
      return
    }
    chat.stop()
    chat.setMessages(withStoppedMark(chat.messages as UIMessage[]))
    await abortChatStream({ sessionId: id, billId })
  }

  async function retry() {
    chat.clearError?.()
    await chat.regenerate()
  }

  function startNew() {
    setSessionId('')
    sessionRef.current = ''
    setOptimisticTitle('')
    chat.setMessages([])
  }

  async function switchSession(id: string) {
    if (id === sessionRef.current) return
    setSessionId(id)
    sessionRef.current = id
    setOptimisticTitle('')
    setViewLoading(true)
    try {
      const res = await getChatSession(id, { billId })
      const rows = (res.data as { messages?: { role: string; content: string }[] } | undefined)?.messages || []
      chat.setMessages(toUiMessages(rows, id))
    } finally {
      setViewLoading(false)
    }
  }

  async function remove(id: string) {
    if (id === sessionRef.current) {
      chat.stop()
      await abortChatStream({ sessionId: id, billId })
    }
    const res = await deleteChatSession(id, { billId })
    if (res.retCode !== 0) {
      toast.error(res.message || '删除失败')
      return
    }
    if (id === sessionRef.current) startNew()
    await refreshHistory()
  }

  async function loadPrefs() {
    const res = await getChatPreferences({ billId })
    if (res.retCode === 0 && res.data?.preferences) setPrefs(res.data.preferences)
  }

  async function savePrefs(next: ChatPreferences) {
    const res = await putChatPreferences({ billId, ...next })
    if (res.retCode !== 0) {
      toast.error(res.message || '保存偏好失败')
      return false
    }
    const saved = (res.data as { preferences?: ChatPreferences } | undefined)?.preferences
    setPrefs(saved || next)
    toast.success('偏好已保存')
    return true
  }

  async function clearPrefs() {
    const res = await deleteChatPreferences({ billId })
    if (res.retCode !== 0) {
      toast.error(res.message || '清空偏好失败')
      return
    }
    setPrefs(DEFAULT_PREFS)
    toast.success('已清空偏好')
  }

  return {
    chat,
    sessionId,
    sessionTitle,
    groups,
    prefs,
    STOPPED_MARK,
    historyLoading,
    viewLoading,
    streamingIds,
    refreshHistory,
    send,
    stop,
    retry,
    remove,
    loadPrefs,
    savePrefs,
    clearPrefs,
    startNew,
    switchSession,
  }
}
