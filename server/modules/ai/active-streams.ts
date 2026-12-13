/**
 * 在跑的问答流注册表：让「停止」按钮 / 删除会话能显式中止上游生成。
 *
 * 为什么不只依赖连接断开：客户端断开信号要穿过代理（Vite dev / nginx / 移动端切后台）
 * 才能到达本进程，时序和可靠性都不可控。显式 abort 是指令而非副作用，任何链路都生效。
 */
type Entry = {
  controller: AbortController
  startedAt: number
}

/** 键 = userId|billId|sessionId，避免跨用户、跨账本误伤 */
const active = new Map<string, Entry>()

const keyOf = (userId: string, billId: string, sessionId: string) =>
  `${userId}|${billId}|${sessionId}`

/** 登记一条在跑的流，返回注销函数（务必在收尾时调用） */
export const registerActiveStream = (
  userId: string,
  billId: string,
  sessionId: string,
  controller: AbortController
) => {
  const key = keyOf(userId, billId, sessionId)
  active.set(key, { controller, startedAt: Date.now() })
  return () => {
    const current = active.get(key)
    // 只注销自己那条，避免新旧请求交替时把别人的登记删掉
    if (current && current.controller === controller) active.delete(key)
  }
}

/**
 * 显式中止某会话正在跑的流。
 * abort 的 reason 固定为 'user_abort'，供 chat-service 区分「用户主动停止」与「连接断开」。
 */
export const abortActiveStream = (userId: string, billId: string, sessionId: string) => {
  const entry = active.get(keyOf(userId, billId, sessionId))
  if (!entry) return false
  entry.controller.abort('user_abort')
  return true
}

/** 运行中的流数量，供后台概览观察（避免中止逻辑失效时无人察觉） */
export const activeStreamCount = () => active.size

/**
 * 同一会话落库互斥。
 * 停止后立刻再提问时，新回合必须等上一轮 `finishAborted` 写完，避免消息顺序颠倒。
 */
const persistTails = new Map<string, Promise<void>>()

export const acquireSessionExclusive = async (
  userId: string,
  billId: string,
  sessionId: string
) => {
  const key = keyOf(userId, billId, sessionId)
  const prev = persistTails.get(key) ?? Promise.resolve()
  let release!: () => void
  const done = new Promise<void>((resolve) => {
    release = resolve
  })
  persistTails.set(
    key,
    prev.then(
      () => done,
      () => done
    )
  )
  await prev.catch(() => undefined)
  return () => {
    release()
  }
}
