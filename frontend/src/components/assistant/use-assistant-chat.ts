/**
 * 封装会话级 Chat 实例：每个会话独立一份 Chat + transport，
 * 实现多会话并发、流式写回目标隔离、实例生命周期（切账本/删除时中止）。
 */
import { computed, ref, watch, type Ref } from 'vue'
import { Chat } from '@ai-sdk/vue'
import { DefaultChatTransport, type ChatInit, type UIMessage } from 'ai'
import { storeToRefs } from 'pinia'
import { useBillStore } from '@/store'
import { getConfig } from '@/utils/config'
import { getUserInfo } from '@/utils/common-info'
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
  type SessionGroup
} from './api'

const chatApiUrl = () => {
  const { baseURL, version } = getConfig()
  return `${String(baseURL).replace(/\/+$/, '')}/api/${version}/ai/chat`
}

const authHeaders = () => {
  const user = getUserInfo() as { accessToken?: string } | null
  return {
    Authorization: user?.accessToken ? `bearer ${user.accessToken}` : ''
  }
}

const resolveTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'

const toUiMessages = (rows: { role: string; content: string }[], prefix: string): UIMessage[] =>
  rows.map((m, index) => ({
    id: `${prefix}-${index}`,
    role: m.role as 'user' | 'assistant',
    parts: [{ type: 'text' as const, text: m.content }]
  }))

const isStreamingStatus = (status: string) => status === 'submitted' || status === 'streaming'

/** 与后端 finishAborted 落库文案对齐，直播气泡立刻可见 */
const STOPPED_MARK = '> 已停止生成'
const STOPPED_SUFFIX = `\n\n${STOPPED_MARK}`

/** 本地点过「停止」的会话：在 Chat 实例尚未带标注时给最后一条助手气泡补上 */
const locallyStopped = new Set<string>()

const textOfMessage = (m: UIMessage) => {
  const parts = Array.isArray(m.parts) ? m.parts : []
  return parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('')
}

const withStoppedMark = (msgs: UIMessage[]): UIMessage[] => {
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
        i === lastTextIdx && p.type === 'text'
          ? { ...p, text: `${p.text.trim()}${STOPPED_SUFFIX}` }
          : p
      )
    }
  ]
}

/** 最多保留的会话实例数，超出的已结束实例回收（历史仍可从后端重载） */
const MAX_LIVE_INSTANCES = 8

type LiveEntry = {
  /** 该会话独占的 Chat 实例，transport 里的 sessionId 在创建时固化 */
  chat: Chat<UIMessage>
  createdAt: number
  finished: boolean
  /** 实例创建时所属账本：切走时用于判断能否领回，也是防止跨账本刷列表的守卫 */
  billId: string
  /**
   * 本地暂定的会话标题。流式期间后端还没落库，切走再回来时列表里没有该会话，
   * 只能靠它把「还在回答」的会话行补回左侧，否则用户找不到入口。
   */
  title: string
}

/**
 * 实例表放在模块作用域：助手组件挂在账本布局上，回账本列表时会整体卸载。
 * 若实例跟着组件走，卸载就必然中止在跑的流——「切走也在后台跑完」就不成立。
 */
const chatRegistry = new Map<string, LiveEntry>()
/**
 * 已切走账本、仍在回答的实例：不中止，让它在后台跑完写回原会话。
 * 用户回到该账本时领回，能接着看直播；跑完则释放（正文由后端落库）。
 */
const detached = new Map<string, LiveEntry>()
/** 从后端载入的历史消息缓存：sid → UIMessage[] */
const historyCache = new Map<string, UIMessage[]>()
/** 发送时的乐观标题：sid → 提问摘要 */
const optimisticTitles = new Map<string, string>()
/** 注册表/缓存的变更计数，替代深响应式容器（模块级，组件重建后仍能触发重算） */
const registryVersion = ref(0)
const bumpRegistry = () => {
  registryVersion.value += 1
}

export const useAssistantChat = () => {
  const { billId } = storeToRefs(useBillStore())
  /** UI 当前查看的会话 */
  const sessionId = ref<string | null>(null)
  const groups = ref<SessionGroup[]>([])
  const preferences = ref<ChatPreferences>({
    answerStyle: 'concise',
    amountFocus: 'consumption',
    note: null
  })
  const panelOpen = ref(false)
  const historyLoading = ref(false)
  /** 切到历史会话时，消息拉取中的占位状态 */
  const viewLoading = ref(false)

  const refreshSessions = async () => {
    if (!billId.value) {
      groups.value = []
      return
    }
    historyLoading.value = true
    try {
      const [err, res] = await listChatSessions({ params: { billId: billId.value } })
      if (!err && res && (res as { retCode?: number }).retCode === 0) {
        groups.value = ((res as { data?: { groups?: SessionGroup[] } }).data?.groups || []) as SessionGroup[]
      }
    } finally {
      historyLoading.value = false
    }
  }

  const createLiveEntry = (sid: string, targetBillId: string, seed: UIMessage[]): LiveEntry => {
    const stillOnSameBill = () => String(billId.value) === targetBillId
    const init: ChatInit<UIMessage> = {
      id: `assistant-${sid}`,
      messages: seed,
      transport: new DefaultChatTransport({
        api: chatApiUrl(),
        headers: () => authHeaders(),
        // 传输层在创建时固化 sessionId / billId：切换 UI 不会改变写回目标
        body: () => ({
          billId: targetBillId,
          sessionId: sid,
          timezone: resolveTimeZone()
        })
      }),
      onFinish: () => {
        const live = chatRegistry.get(sid)
        if (live) live.finished = true
        // 立刻让「回答中」圆点消失，不等列表刷新完成
        bumpRegistry()
        // 用户已切走该账本：不再刷新当前账本列表（否则 A 的会话会刷进 B），
        // 实例直接释放即可；正文由后端落库，回到 A 时 refreshSessions 重新拉
        if (detached.delete(sid)) {
          optimisticTitles.delete(sid)
          return
        }
        if (!stillOnSameBill()) return
        void (async () => {
          // 先让列表拿到后端正式标题，再撤掉乐观标题，避免标题闪回「新对话」
          await refreshSessions()
          optimisticTitles.delete(sid)
          bumpRegistry()
        })()
      },
      onError: () => {
        if (detached.delete(sid)) return
        if (!stillOnSameBill()) return
        bumpRegistry()
      }
    }
    // Chat 类虽标记 deprecated，但它是唯一能按会话手动 new 实例的入口；
    // useChat 只能在 setup 期固定一个实例，无法承载多会话并发。
    return { chat: new Chat<UIMessage>(init), createdAt: Date.now(), finished: false, billId: targetBillId, title: '' }
  }

  /** 回收最老的已结束实例，避免长会话期间实例无限增长 */
  const trimRegistry = () => {
    if (chatRegistry.size < MAX_LIVE_INSTANCES) return
    const candidates = [...chatRegistry.entries()]
      .filter(([, entry]) => entry.finished && !isStreamingStatus(entry.chat.status))
      .sort((a, b) => a[1].createdAt - b[1].createdAt)
    while (chatRegistry.size >= MAX_LIVE_INSTANCES && candidates.length) {
      const [sid, entry] = candidates.shift()!
      // 回收前把已结束会话的消息快照进历史缓存，避免正在查看时面板变空白
      historyCache.set(sid, entry.chat.messages.slice())
      chatRegistry.delete(sid)
    }
  }

  const ensureLiveEntry = (sid: string) => {
    const existing = chatRegistry.get(sid)
    if (existing) return existing
    trimRegistry()
    const seed = historyCache.get(sid) ?? []
    const entry = createLiveEntry(sid, String(billId.value), seed)
    chatRegistry.set(sid, entry)
    bumpRegistry()
    return entry
  }

  const activeEntry = computed(() => {
    registryVersion.value
    const id = sessionId.value
    return id ? chatRegistry.get(id) : undefined
  })

  /** 是否正在展示由本地实例承载的会话（直播或刚结束） */
  const viewingLive = computed(() => Boolean(activeEntry.value))

  const panelMessages = computed(() => {
    registryVersion.value
    const id = sessionId.value
    if (!id) return []
    const entry = chatRegistry.get(id)
    const raw = entry ? entry.chat.messages : historyCache.get(id) ?? []
    return locallyStopped.has(id) ? withStoppedMark(raw) : raw
  })

  const messageText = (m: UIMessage) => textOfMessage(m)

  const sessionTitle = computed(() => {
    registryVersion.value
    const id = sessionId.value
    if (!id) return '新对话'
    const optimistic = optimisticTitles.get(id)
    if (optimistic) return optimistic
    return (
      groups.value.flatMap((g) => g.sessions).find((s) => s.id === id)?.title ||
      chatRegistry.get(id)?.title ||
      '新对话'
    )
  })

  /** 正在回答的会话 id，用于左侧列表打「回答中」标记 */
  const streamingIds = computed(() => {
    registryVersion.value
    return [...chatRegistry.entries()]
      .filter(([, entry]) => !entry.finished && isStreamingStatus(entry.chat.status))
      .map(([sid]) => sid)
  })

  const ensureSession = async () => {
    if (!billId.value) return null
    if (sessionId.value) return sessionId.value
    const [err, res] = await createChatSession({ data: { billId: billId.value } })
    if (err || !res || (res as { retCode?: number }).retCode !== 0) return null
    const id = (res as { data?: { sessionId?: string } }).data?.sessionId
    if (!id) return null
    sessionId.value = id
    return id
  }

  /**
   * 乐观地把会话放进左侧「今天」分组。
   * 后端只返回已有消息的会话，而消息要等流式结束才落库；
   * 若不在发送时立即插入，回答进行中的会话不会出现在列表，
   * 用户切走后就无法再切回这个正在回答的会话。
   */
  const ensureSessionInList = (id: string, title: string) => {
    const all = groups.value.flatMap((g) => g.sessions)
    if (all.some((s) => s.id === id)) return
    const entry = { id, title, updatedAt: Date.now() }
    const today = groups.value.find((g) => g.label === '今天')
    if (today) {
      today.sessions.unshift(entry)
    } else {
      groups.value = [{ label: '今天', sessions: [entry] }, ...groups.value]
    }
  }

  /**
   * 把注册表里「后端还没落库」的会话补进左侧列表。
   * 后端只返回已有消息的会话，而消息要等流式结束才写库；
   * 切账本再回来时 refreshSessions 拿不到正在回答的那条，
   * 必须用本地实例的暂定标题把它补回，否则会话入口凭空消失。
   */
  const mergeLiveSessions = () => {
    const known = new Set(groups.value.flatMap((g) => g.sessions).map((s) => s.id))
    for (const [sid, entry] of chatRegistry) {
      if (known.has(sid)) continue
      const title = optimisticTitles.get(sid) || entry.title || '正在回答…'
      ensureSessionInList(sid, title)
      optimisticTitles.set(sid, title)
    }
  }

  const loadPreferences = async () => {    if (!billId.value) return
    const [err, res] = await getChatPreferences({ params: { billId: billId.value } })
    if (!err && res && (res as { retCode?: number }).retCode === 0) {
      const prefs = (res as { data?: { preferences?: ChatPreferences } }).data?.preferences
      if (prefs) preferences.value = prefs
    }
  }

  const loadSessionMessages = async (id: string) => {
    if (!billId.value) return
    viewLoading.value = true
    try {
      const [err, res] = await getChatSession(id)({ params: { billId: billId.value } })
      if (err || !res || (res as { retCode?: number }).retCode !== 0) return
      const detail = (res as { data?: { title?: string; messages?: { role: string; content: string }[] } })
        .data
      const msgs = toUiMessages(detail?.messages || [], id)
      historyCache.set(id, msgs)
      bumpRegistry()
    } finally {
      viewLoading.value = false
    }
  }

  /**
   * 点击「开启新对话」只切到本地空白草稿态，不落库、不进历史列表。
   * 会话在用户真正发出第一条消息时才由 ensureSession()/后端创建，
   * 避免空「新对话」堆积。
   */
  const startNewSession = async () => {
    sessionId.value = null
    bumpRegistry()
  }

  const switchSession = async (id: string) => {
    sessionId.value = id
    // 本地已有实例（直播或本次会话内已结束）时直接用，避免拉后端旧数据覆盖
    if (chatRegistry.has(id)) {
      bumpRegistry()
      return
    }
    await loadSessionMessages(id)
  }

  const removeSession = async (id: string) => {
    if (!billId.value) return
    try {
      await ElMessageBox.confirm('确定删除该对话？删除后无法从列表恢复。', '删除确认', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    // 先中止再软删（FR-012d）：本地 stop + 显式 abort，再 DELETE
    const entry = chatRegistry.get(id) ?? detached.get(id)
    if (entry) {
      try {
        entry.chat.stop()
      } catch {
        /* 已结束的流 stop 可能抛错，忽略 */
      }
    }
    await abortChatStream({ data: { billId: billId.value, sessionId: id } }).catch(() => undefined)
    const [err, res] = await deleteChatSession(id)({ params: { billId: billId.value } })
    if (err || !res || (res as { retCode?: number }).retCode !== 0) {
      ElMessage.error((res as { message?: string })?.message || '删除失败')
      return
    }
    if (entry) {
      chatRegistry.delete(id)
      detached.delete(id)
    }
    historyCache.delete(id)
    optimisticTitles.delete(id)
    locallyStopped.delete(id)
    if (sessionId.value === id) sessionId.value = null
    bumpRegistry()
    await refreshSessions()
  }

  const savePreferences = async (patch: Partial<ChatPreferences>) => {
    if (!billId.value) return false
    const [err, res] = await putChatPreferences({
      data: { billId: billId.value, ...patch }
    })
    if (err || !res || (res as { retCode?: number }).retCode !== 0) {
      ElMessage.error((res as { message?: string })?.message || '保存偏好失败')
      return false
    }
    const prefs = (res as { data?: { preferences?: ChatPreferences } }).data?.preferences
    if (prefs) preferences.value = prefs
    ElMessage.success('偏好已保存')
    return true
  }

  const clearPreferences = async () => {
    if (!billId.value) return
    const [err, res] = await deleteChatPreferences({ params: { billId: billId.value } })
    if (err || !res || (res as { retCode?: number }).retCode !== 0) {
      ElMessage.error('清空偏好失败')
      return
    }
    preferences.value = {
      answerStyle: 'concise',
      amountFocus: 'consumption',
      note: null
    }
    ElMessage.success('已清空偏好')
  }

  const sendUserText = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || !billId.value) return
    if ([...trimmed].length > 2000) {
      ElMessage.warning('问题不能超过 2000 字')
      return
    }
    // 同会话串行：只拦「当前会话自己还在回答」，不同会话之间互不影响
    const viewingId = sessionId.value
    const viewingEntry = viewingId ? chatRegistry.get(viewingId) : undefined
    if (viewingEntry && isStreamingStatus(viewingEntry.chat.status)) {
      ElMessage.warning('本轮回答还在进行，请稍候')
      return
    }
    // 拦截放在 ensureSession 之前：被拒时不残留空会话
    const sid = await ensureSession()
    if (!sid) {
      ElMessage.error('无法创建会话')
      return
    }
    const entry = ensureLiveEntry(sid)
    // 同一会话再问一轮：清掉上一轮的结束/停止标记，让「回答中」圆点重新亮起
    locallyStopped.delete(sid)
    entry.finished = false
    sessionId.value = sid
    // 回答一开始就让该会话出现在左侧列表，切走后还能点回来。
    // 标题先用提问截断，流式结束后 refreshSessions 会用后端标题覆盖。
    const clean = trimmed.replace(/\s+/g, ' ')
    const tempTitle = clean.length <= 40 ? clean : `${clean.slice(0, 40)}…`
    // 只有全新会话才用提问做乐观标题；老会话沿用既有标题，避免标题来回跳
    const known = groups.value.flatMap((g) => g.sessions).some((s) => s.id === sid)
    if (!known) {
      entry.title = tempTitle
      optimisticTitles.set(sid, tempTitle)
      ensureSessionInList(sid, tempTitle)
    }
    bumpRegistry()
    await entry.chat.sendMessage({ text: trimmed })
  }

  const retryLast = async () => {
    const entry = activeEntry.value
    if (!entry) return
    if (sessionId.value) locallyStopped.delete(sessionId.value)
    entry.finished = false
    bumpRegistry()
    entry.chat.clearError()
    await entry.chat.regenerate()
  }

  /**
   * 停止当前会话的生成。
   * 两步都要做：`stop()` 只让本地停止渲染，真正让上游停下的是 abort 接口
   * （连接断开信号在代理后面不一定送得到，移动端切后台更不可靠）。
   */
  const stopGeneration = () => {
    const id = sessionId.value
    if (!id || !billId.value) return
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
      void abortChatStream({ data: { billId: billId.value, sessionId: id } })
    }
    bumpRegistry()
  }

  /**
   * 切账本：在跑的实例**不中止**（用户只是换地方看，没说要放弃），
   * 转存到 detached 继续跑完写回原会话；只清掉属于旧账本的 UI 状态与缓存。
   */
  const detachInstances = () => {
    for (const [sid, entry] of chatRegistry) {
      if (isStreamingStatus(entry.chat.status)) {
        detached.set(sid, entry)
        continue
      }
      // 只清已结束会话的暂定标题：还在跑的会话要靠它回填列表标题
      optimisticTitles.delete(sid)
    }
    chatRegistry.clear()
    historyCache.clear()
    bumpRegistry()
  }

  /** 回到某账本时把它还在跑的实例领回来，免得回来一片空白而回答还在后台长 */
  const adoptDetached = (target: string) => {
    let changed = false
    for (const [sid, entry] of [...detached]) {
      if (entry.billId !== target) continue
      detached.delete(sid)
      if (isStreamingStatus(entry.chat.status)) {
        chatRegistry.set(sid, entry)
        changed = true
      }
    }
    if (changed) {
      mergeLiveSessions()
      bumpRegistry()
    }
  }

  watch(
    billId,
    async (id, prev) => {
      if (id === prev) return
      // 组件可能刚挂载（回账本列表再进来也算）：把其它账本的在跑实例挪到 detached，
      // 再把当前账本还在跑的实例领回来，用户能接着看直播而不是一片空白。
      detachInstances()
      sessionId.value = null
      groups.value = []
      preferences.value = {
        answerStyle: 'concise',
        amountFocus: 'consumption',
        note: null
      }
      if (id) {
        adoptDetached(String(id))
        // 进入账本只加载历史与偏好；不预建空会话，
        // 会话在用户首次提问时才创建，避免空「新对话」堆积。
        await Promise.all([refreshSessions(), loadPreferences()])
        // 后端列表覆盖后，把「仍在回答、尚未落库」的会话补回，保住入口
        mergeLiveSessions()
      }
    },
    { immediate: true }
  )

  // 注意：卸载时**不中止**在跑的流。离开记录页/回账本列表只是「切走」，
  // 用户没说要放弃；实例留在模块作用域继续跑完写回原会话，回来即可看到完整答案。

  const statusLabel = computed(() => {
    const entry = activeEntry.value
    if (!entry) return ''
    const s = entry.chat.status
    if (isStreamingStatus(s)) return '正在查询…'
    if (s === 'error') return '出错了，可重试'
    return ''
  })

  const busy = computed(() => {
    const entry = activeEntry.value
    return entry ? isStreamingStatus(entry.chat.status) : false
  })

  const error = computed(() => activeEntry.value?.chat.error)

  return {
    billId: billId as Ref<string | null>,
    sessionId,
    sessionTitle,
    panelOpen,
    groups,
    preferences,
    historyLoading,
    viewLoading,
    streamingIds,
    messages: panelMessages,
    status: computed(() => activeEntry.value?.chat.status ?? 'ready'),
    error,
    statusLabel,
    busy,
    viewingLive,
    messageText,
    sendUserText,
    stopGeneration,
    retryLast,
    startNewSession,
    switchSession,
    removeSession,
    refreshSessions,
    savePreferences,
    clearPreferences,
    loadPreferences
  }
}
