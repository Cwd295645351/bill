import i18n, { getCurrentLocale } from '@/i18n'
/**
 * 会话级 Chat 实例：每个会话独立一份 Chat + transport，
 * 实现多会话并发、流式写回目标隔离、离开助手页或切账本后台续跑。
 */
import { Chat } from '@ai-sdk/react'
import { type ChatInit, type ChatStatus, DefaultChatTransport, type UIMessage } from 'ai'
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react'
import { Toast } from 'antd-mobile'
import {
  abortChatStream,
  type ChatPreferences,
  createChatSession,
  deleteChatPreferences,
  deleteChatSession,
  getChatPreferences,
  getChatSession,
  listChatSessions,
  putChatPreferences,
  type SessionGroup,
} from '@/api/assistant'
import { chatFetch } from './chat-fetch'
import { registerAssistantResetHandler, setStreamingBills } from './streaming-indicator'

export { hasBillStreaming, resetAssistantRuntime, subscribeAssistantRegistry } from './streaming-indicator'

const isTodayGroup = (g: SessionGroup) => (g.groupKey ? g.groupKey === 'today' : g.label === '今天')
const getStoppedMark = () => i18n.t('assistant:stoppedMark')
const STOPPED_SUFFIX = `\n\n${getStoppedMark()}`
const DEFAULT_PREFS: ChatPreferences = {
  answerStyle: 'concise',
  amountFocus: 'consumption',
  note: null,
}
/** 最多保留的会话实例数，超出的已结束实例回收（历史仍可从后端重载） */
const MAX_LIVE_INSTANCES = 8
const CHAT_API = '/api/v1/ai/chat'

type LiveEntry = {
  chat: Chat<UIMessage>
  createdAt: number
  finished: boolean
  /** 实例创建时所属账本：切走时判断能否领回，也防止跨账本刷列表 */
  billId: string
  /** 流式期间后端还没落库，切走再回来要靠它把会话行补回列表 */
  title: string
  unsubscribe: () => void
}

const chatRegistry = new Map<string, LiveEntry>()
/** 已离开助手页或切走账本、仍在回答的实例：不中止，后台跑完写回原会话 */
const detached = new Map<string, LiveEntry>()
const historyCache = new Map<string, UIMessage[]>()
const optimisticTitles = new Map<string, string>()
/** 本地点过「停止」的会话：Chat 实例尚未带标注时给最后一条助手气泡补上 */
const locallyStopped = new Set<string>()
/** 按账本记忆离开前正在看的会话 */
const lastViewed = new Map<string, string>()

const registryListeners = new Set<() => void>()

function isStreamingStatus(status: ChatStatus | string) {
  return status === 'submitted' || status === 'streaming'
}

function syncStreamingBills() {
  const activeBills = new Set<string>()
  for (const entry of chatRegistry.values()) {
    if (!entry.finished && isStreamingStatus(entry.chat.status)) {
      activeBills.add(entry.billId)
    }
  }
  for (const entry of detached.values()) {
    if (!entry.finished && isStreamingStatus(entry.chat.status)) {
      activeBills.add(entry.billId)
    }
  }
  setStreamingBills(activeBills)
}

const bumpRegistry = () => {
  syncStreamingBills()
  for (const fn of registryListeners) fn()
}

/** 供 Chat 回调读取最新 UI 状态，避免闭包钉死旧账本 */
const ui = {
  billId: '',
  mounted: false,
  refreshHistory: async () => {},
}

function clearAllRuntime() {
  for (const entry of chatRegistry.values()) {
    try {
      entry.chat.stop()
    } catch {
      /* 忽略 */
    }
    entry.unsubscribe()
  }
  for (const entry of detached.values()) {
    try {
      entry.chat.stop()
    } catch {
      /* 忽略 */
    }
    entry.unsubscribe()
  }
  chatRegistry.clear()
  detached.clear()
  historyCache.clear()
  optimisticTitles.clear()
  locallyStopped.clear()
  lastViewed.clear()
  bumpRegistry()
}

registerAssistantResetHandler(clearAllRuntime)

function useRegistryTick() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const onBump = () => setTick((n) => n + 1)
    registryListeners.add(onBump)
    return () => {
      registryListeners.delete(onBump)
    }
  }, [])
}

function textOfMessage(m: UIMessage) {
  const parts = Array.isArray(m.parts) ? m.parts : []
  return parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('')
}

function toUiMessages(
  rows: { role: string; content: string; citations?: unknown }[],
  prefix: string,
): UIMessage[] {
  return (rows || []).map((m, index) => ({
    id: `${prefix}-${index}`,
    role: m.role as 'user' | 'assistant',
    parts: [
      { type: 'text' as const, text: m.content },
      ...(m.role === 'assistant' && m.citations
        ? [{ type: 'data-bill-citations' as const, data: m.citations }]
        : []),
    ],
  })) as UIMessage[]
}

function withStoppedMark(msgs: UIMessage[]): UIMessage[] {
  if (!msgs.length) return msgs
  const last = msgs[msgs.length - 1]
  if (last.role !== 'assistant') return msgs
  if (textOfMessage(last).includes(getStoppedMark())) return msgs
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

function resolveTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
}

function createLiveEntry(sid: string, targetBillId: string, seed: UIMessage[]): LiveEntry {
  const stillOnSameBill = () => ui.mounted && ui.billId === targetBillId
  const init: ChatInit<UIMessage> = {
    id: `assistant-${sid}`,
    messages: seed,
    transport: new DefaultChatTransport({
      api: CHAT_API,
      fetch: chatFetch,
      // 传输层在创建时固化 sessionId / billId：切换 UI 不会改变写回目标
      body: () => ({
        billId: targetBillId,
        sessionId: sid,
        timezone: resolveTimeZone(),
        locale: getCurrentLocale(),
      }),
    }),
    onFinish: () => {
      const live = chatRegistry.get(sid) ?? detached.get(sid)
      if (live) {
        live.finished = true
        historyCache.set(sid, live.chat.messages.slice())
      }
      // 用户已离开助手页或切走该账本：不刷新当前列表
      const detachedEntry = detached.get(sid)
      if (detachedEntry) {
        detached.delete(sid)
        detachedEntry.unsubscribe()
        optimisticTitles.delete(sid)
        bumpRegistry()
        return
      }
      bumpRegistry()
      if (!stillOnSameBill()) return
      void (async () => {
        await ui.refreshHistory()
        optimisticTitles.delete(sid)
        bumpRegistry()
      })()
    },
    onError: () => {
      const detachedEntry = detached.get(sid)
      if (detachedEntry) {
        detachedEntry.finished = true
        detached.delete(sid)
        detachedEntry.unsubscribe()
        bumpRegistry()
        return
      }
      if (!stillOnSameBill()) {
        bumpRegistry()
        return
      }
      bumpRegistry()
    },
  }
  const chat = new Chat<UIMessage>(init)
  const unsubs = [
    chat['~registerMessagesCallback'](() => bumpRegistry(), 50),
    chat['~registerStatusCallback'](() => bumpRegistry()),
    chat['~registerErrorCallback'](() => bumpRegistry()),
  ]
  return {
    chat,
    createdAt: Date.now(),
    finished: false,
    billId: targetBillId,
    title: '',
    unsubscribe: () => {
      for (const fn of unsubs) fn()
    },
  }
}

function trimRegistry() {
  if (chatRegistry.size < MAX_LIVE_INSTANCES) return
  const candidates = [...chatRegistry.entries()]
    .filter(([, entry]) => entry.finished && !isStreamingStatus(entry.chat.status))
    .sort((a, b) => a[1].createdAt - b[1].createdAt)
  while (chatRegistry.size >= MAX_LIVE_INSTANCES && candidates.length) {
    const oldest = candidates.shift()
    if (!oldest) break
    const [sid, entry] = oldest
    historyCache.set(sid, entry.chat.messages.slice())
    entry.unsubscribe()
    chatRegistry.delete(sid)
  }
}

function ensureLiveEntry(sid: string) {
  const existing = chatRegistry.get(sid)
  if (existing) return existing
  trimRegistry()
  const seed = historyCache.get(sid) ?? []
  const entry = createLiveEntry(sid, ui.billId, seed)
  chatRegistry.set(sid, entry)
  bumpRegistry()
  return entry
}

function detachInstances() {
  for (const [sid, entry] of chatRegistry) {
    if (!entry.finished && isStreamingStatus(entry.chat.status)) {
      detached.set(sid, entry)
      continue
    }
    historyCache.set(sid, entry.chat.messages.slice())
    optimisticTitles.delete(sid)
    entry.unsubscribe()
  }
  chatRegistry.clear()
  bumpRegistry()
}

function adoptDetached(target: string) {
  let changed = false
  for (const [sid, entry] of [...detached]) {
    if (entry.billId !== target) continue
    detached.delete(sid)
    if (!entry.finished && isStreamingStatus(entry.chat.status)) {
      chatRegistry.set(sid, entry)
      changed = true
    } else {
      historyCache.set(sid, entry.chat.messages.slice())
      entry.unsubscribe()
    }
  }
  if (changed) bumpRegistry()
  return changed
}

/** 把「后端还没落库、仍在回答」的会话补进列表，避免切账本或返回再进入口消失 */
function mergeLiveSessions(setGroups: Dispatch<SetStateAction<SessionGroup[]>>) {
  setGroups((prev) => {
    const known = new Set(prev.flatMap((g) => g.sessions).map((s) => s.id))
    const additions: { id: string; title: string; updatedAt: number }[] = []
    for (const [sid, entry] of chatRegistry) {
      if (known.has(sid)) continue
      const title = optimisticTitles.get(sid) || entry.title || i18n.t('assistant:answering')
      optimisticTitles.set(sid, title)
      additions.push({ id: sid, title, updatedAt: Date.now() })
    }
    if (!additions.length) return prev
    const today = prev.find(isTodayGroup)
    if (today) {
      return prev.map((g) => (isTodayGroup(g) ? { ...g, sessions: [...additions, ...g.sessions] } : g))
    }
    return [{ label: i18n.t('assistant:groups.today'), groupKey: 'today', sessions: additions }, ...prev]
  })
}

export function useAssistantChat(billId: string) {
  useRegistryTick()
  ui.billId = billId

  const [sessionId, setSessionId] = useState('')
  const [groups, setGroups] = useState<SessionGroup[]>([])
  const [prefs, setPrefs] = useState<ChatPreferences>(DEFAULT_PREFS)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [viewLoading, setViewLoading] = useState(false)
  /** 非成员或账本不存在时的服务端提示：打开助手页即展示，避免可点示例问题的欢迎态 */
  const [accessError, setAccessError] = useState('')
  const sessionRef = useRef(sessionId)
  sessionRef.current = sessionId

  const refreshHistory = async () => {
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
        setAccessError('')
        mergeLiveSessions(setGroups)
      } else {
        setGroups([])
        setAccessError(String(res.message || i18n.t('assistant:cannotOpen')))
      }
    } finally {
      setHistoryLoading(false)
    }
  }
  ui.refreshHistory = refreshHistory

  function ensureSessionInList(id: string, title: string) {
    setGroups((prev) => {
      if (prev.flatMap((g) => g.sessions).some((s) => s.id === id)) return prev
      const entry = { id, title, updatedAt: Date.now() }
      const today = prev.find(isTodayGroup)
      if (today) {
        return prev.map((g) => (isTodayGroup(g) ? { ...g, sessions: [entry, ...g.sessions] } : g))
      }
      return [{ label: i18n.t('assistant:groups.today'), groupKey: 'today', sessions: [entry] }, ...prev]
    })
  }

  useEffect(() => {
    ui.mounted = true
    ui.billId = billId
    detachInstances()
    setSessionId('')
    sessionRef.current = ''
    setGroups([])
    setPrefs(DEFAULT_PREFS)
    setAccessError('')
    setHistoryLoading(Boolean(billId))

    const id = billId
    if (!id) {
      return () => {
        ui.mounted = false
      }
    }

    const adopted = adoptDetached(id)
    const savedId = lastViewed.get(id) || ''
    if (savedId && chatRegistry.has(savedId)) {
      setSessionId(savedId)
      sessionRef.current = savedId
    }

    let cancelled = false
    void (async () => {
      setHistoryLoading(true)
      let loadedGroups: SessionGroup[] = []
      try {
        const res = await listChatSessions({ billId: id })
        if (cancelled) return
        if (res.retCode === 0) {
          loadedGroups = Array.isArray(res.data?.groups) ? res.data.groups : []
          setGroups(loadedGroups)
          setAccessError('')
        } else {
          setAccessError(String(res.message || i18n.t('assistant:cannotOpen')))
          return
        }
      } finally {
        if (!cancelled) setHistoryLoading(false)
      }
      if (cancelled) return

      mergeLiveSessions(setGroups)

      // 恢复离开前正在看的会话（不在内存活跃实例里时从服务端加载）
      if (savedId && !chatRegistry.has(savedId)) {
        const exists = loadedGroups.flatMap((g) => g.sessions).some((s) => s.id === savedId)
        if (exists) {
          setSessionId(savedId)
          sessionRef.current = savedId
          setViewLoading(true)
          try {
            const detailRes = await getChatSession(savedId, { billId: id })
            if (cancelled) return
            const rows = detailRes.data?.messages || []
            if (rows.length || !historyCache.has(savedId)) {
              historyCache.set(savedId, toUiMessages(rows, savedId))
            }
            bumpRegistry()
          } finally {
            if (!cancelled) setViewLoading(false)
          }
        } else {
          lastViewed.delete(id)
        }
      }

      if (cancelled) return
      const prefsRes = await getChatPreferences({ billId: id })
      if (cancelled) return
      if (prefsRes.retCode === 0 && prefsRes.data?.preferences) {
        setPrefs(prefsRes.data.preferences)
      }
    })()

    if (adopted) mergeLiveSessions(setGroups)

    return () => {
      cancelled = true
      ui.mounted = false
      detachInstances()
    }
  }, [billId])

  async function ensureSession() {
    if (sessionRef.current) return sessionRef.current
    const res = await createChatSession({ billId })
    const id = res.data?.sessionId || ''
    if (res.retCode !== 0 || !id) {
      Toast.show({ content: res.message || i18n.t('assistant:createSessionFailed') })
      return ''
    }
    setSessionId(id)
    sessionRef.current = id
    lastViewed.set(billId, id)
    return id
  }

  async function send(text: string): Promise<boolean> {
    const trimmed = text.trim()
    if (!trimmed || !billId) return false
    if (accessError) {
      Toast.show({ content: accessError })
      return false
    }
    if ([...trimmed].length > 2000) {
      Toast.show({ content: i18n.t('assistant:questionTooLong') })
      return false
    }
    // 同会话串行：只拦当前正在看的这一路，其它会话互不影响
    const viewingId = sessionRef.current
    const viewingEntry = viewingId ? chatRegistry.get(viewingId) : undefined
    if (viewingEntry && isStreamingStatus(viewingEntry.chat.status)) {
      Toast.show({ content: i18n.t('assistant:busyWait') })
      return false
    }
    const sid = await ensureSession()
    if (!sid) return false
    const entry = ensureLiveEntry(sid)
    locallyStopped.delete(sid)
    entry.finished = false
    setSessionId(sid)
    sessionRef.current = sid
    lastViewed.set(billId, sid)
    const clean = trimmed.replace(/\s+/g, ' ')
    const tempTitle = clean.length <= 40 ? clean : `${clean.slice(0, 40)}…`
    const known = groups.flatMap((g) => g.sessions).some((s) => s.id === sid)
    if (!known) {
      entry.title = tempTitle
      optimisticTitles.set(sid, tempTitle)
      ensureSessionInList(sid, tempTitle)
    }
    bumpRegistry()
    void entry.chat.sendMessage({ text: trimmed })
    return true
  }

  async function stop() {
    const id = sessionRef.current
    if (!id || !billId) return
    const entry = chatRegistry.get(id)
    if (!entry) return
    const wasStreaming = isStreamingStatus(entry.chat.status)
    try {
      entry.chat.stop()
    } catch {
      /* 已结束的流 stop 可能抛错，忽略 */
    }
    if (wasStreaming) {
      locallyStopped.add(id)
      entry.finished = true
      void abortChatStream({ sessionId: id, billId })
    }
    bumpRegistry()
  }

  async function retry() {
    const entry = sessionRef.current ? chatRegistry.get(sessionRef.current) : undefined
    if (!entry) return
    if (sessionRef.current) locallyStopped.delete(sessionRef.current)
    entry.finished = false
    bumpRegistry()
    entry.chat.clearError()
    await entry.chat.regenerate()
  }

  function startNew() {
    setSessionId('')
    sessionRef.current = ''
    if (billId) lastViewed.delete(billId)
    bumpRegistry()
  }

  async function switchSession(id: string) {
    if (id === sessionRef.current) return
    setSessionId(id)
    sessionRef.current = id
    if (billId) lastViewed.set(billId, id)
    // 本地已有实例（直播或本次会话内已结束）时直接用，避免拉后端旧数据覆盖
    if (chatRegistry.has(id)) {
      bumpRegistry()
      return
    }
    setViewLoading(true)
    try {
      const res = await getChatSession(id, { billId })
      const rows = res.data?.messages || []
      historyCache.set(id, toUiMessages(rows, id))
      bumpRegistry()
    } finally {
      setViewLoading(false)
    }
  }

  async function remove(id: string) {
    const entry = chatRegistry.get(id) ?? detached.get(id)
    if (entry) {
      try {
        entry.chat.stop()
      } catch {
        /* 已结束的流 stop 可能抛错，忽略 */
      }
    }
    await abortChatStream({ sessionId: id, billId }).catch(() => undefined)
    const res = await deleteChatSession(id, { billId })
    if (res.retCode !== 0) {
      Toast.show({ content: res.message || i18n.t('assistant:deleteFailed') })
      return
    }
    if (entry) {
      entry.unsubscribe()
      chatRegistry.delete(id)
      detached.delete(id)
    }
    historyCache.delete(id)
    optimisticTitles.delete(id)
    locallyStopped.delete(id)
    if (lastViewed.get(billId) === id) {
      lastViewed.delete(billId)
    }
    if (sessionRef.current === id) {
      setSessionId('')
      sessionRef.current = ''
    }
    bumpRegistry()
    await refreshHistory()
  }

  async function loadPrefs() {
    const res = await getChatPreferences({ billId })
    if (res.retCode === 0 && res.data?.preferences) setPrefs(res.data.preferences)
  }

  async function savePrefs(next: ChatPreferences) {
    const res = await putChatPreferences({ billId, ...next })
    if (res.retCode !== 0) {
      Toast.show({ content: res.message || i18n.t('assistant:savePrefsFailed') })
      return false
    }
    const saved = res.data?.preferences
    setPrefs(saved || next)
    Toast.show({ content: i18n.t('assistant:prefsSaved') })
    return true
  }

  async function clearPrefs() {
    const res = await deleteChatPreferences({ billId })
    if (res.retCode !== 0) {
      Toast.show({ content: res.message || i18n.t('assistant:clearPrefsFailed') })
      return
    }
    setPrefs(DEFAULT_PREFS)
    Toast.show({ content: i18n.t('assistant:prefsCleared') })
  }

  const activeEntry = sessionId ? chatRegistry.get(sessionId) : undefined
  const rawMessages = sessionId
    ? activeEntry
      ? activeEntry.chat.messages
      : (historyCache.get(sessionId) ?? [])
    : []
  const panelMessages =
    sessionId && locallyStopped.has(sessionId) ? withStoppedMark(rawMessages) : rawMessages
  const sessionTitle = sessionId
    ? optimisticTitles.get(sessionId) ||
      groups.flatMap((g) => g.sessions).find((s) => s.id === sessionId)?.title ||
      chatRegistry.get(sessionId)?.title ||
      i18n.t('assistant:newChat')
    : i18n.t('assistant:newChat')
  const streamingIds = [...chatRegistry.entries()]
    .filter(([, entry]) => !entry.finished && isStreamingStatus(entry.chat.status))
    .map(([sid]) => sid)

  return {
    chat: {
      messages: panelMessages,
      status: activeEntry?.chat.status ?? 'ready',
      error: activeEntry?.chat.error,
    },
    sessionId,
    sessionTitle,
    groups,
    prefs,
    STOPPED_MARK: getStoppedMark(),
    historyLoading,
    viewLoading,
    accessError,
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
