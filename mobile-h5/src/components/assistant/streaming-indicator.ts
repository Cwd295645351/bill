import { useSyncExternalStore } from 'react'
import { useSessionStore } from '@/stores/session'

/**
 * 轻量运行态订阅：供账本 5 个主页面的「助手」入口订阅后台回答圆点，
 * 避免入口组件引入 ai / @ai-sdk/react / markstream-react 污染主包。
 */
let streamingBills = new Set<string>()
const listeners = new Set<() => void>()
const resetHandlers = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

export function setStreamingBills(next: ReadonlySet<string>) {
  if (next.size === streamingBills.size && [...next].every((id) => streamingBills.has(id))) {
    return
  }
  streamingBills = new Set(next)
  emit()
}

export function hasBillStreaming(billId: string): boolean {
  return Boolean(billId) && streamingBills.has(billId)
}

export function subscribeAssistantRegistry(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useBillStreaming(billId: string): boolean {
  return useSyncExternalStore(
    subscribeAssistantRegistry,
    () => hasBillStreaming(billId),
    () => false,
  )
}

export function registerAssistantResetHandler(handler: () => void): () => void {
  resetHandlers.add(handler)
  return () => {
    resetHandlers.delete(handler)
  }
}

export function resetAssistantRuntime() {
  for (const handler of resetHandlers) {
    try {
      handler()
    } catch {
      /* 忽略清理异常 */
    }
  }
  if (streamingBills.size > 0) {
    streamingBills = new Set()
    emit()
  }
}

let trackedUserId = useSessionStore.getState().userInfo?.userId || ''

useSessionStore.subscribe((state) => {
  const nextUserId = state.userInfo?.userId || ''
  if (nextUserId !== trackedUserId) {
    trackedUserId = nextUserId
    resetAssistantRuntime()
  }
})
