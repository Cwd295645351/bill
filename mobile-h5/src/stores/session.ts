import { create } from 'zustand'

export interface SessionUserInfo {
  id?: string
  userId: string
  nickName: string
  avatarUrl?: string
  incomes?: number
  expenses?: number
  accessToken: string
  refreshToken: string
  expiresIn?: number
}

const USER_KEY = 'userInfo'
const EXPIRES_KEY = 'expiresAt'

function readStoredUser(): SessionUserInfo | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY)
    if (!raw) return null
    return JSON.parse(raw) as SessionUserInfo
  } catch {
    return null
  }
}

function readExpiresAt(): number {
  const raw = sessionStorage.getItem(EXPIRES_KEY)
  const n = Number(raw || 0)
  return Number.isFinite(n) ? n : 0
}

interface SessionState {
  userInfo: SessionUserInfo | null
  expiresAt: number
  accessToken: () => string
  refreshToken: () => string
  isAuthenticated: () => boolean
  setSession: (payload: {
    accessToken: string
    refreshToken: string
    expiresIn: number
    userInfo: Record<string, any>
  }) => void
  patchTokens: (payload: {
    accessToken: string
    refreshToken: string
    expiresIn: number
    userId?: string
  }) => void
  patchUserInfo: (partial: Partial<SessionUserInfo>) => SessionUserInfo | null
  clearSession: () => void
}

export const useSessionStore = create<SessionState>((set, get) => ({
  userInfo: readStoredUser(),
  expiresAt: readExpiresAt(),

  accessToken: () => get().userInfo?.accessToken || '',
  refreshToken: () => get().userInfo?.refreshToken || '',
  isAuthenticated: () => {
    const { userInfo, expiresAt } = get()
    if (!userInfo?.accessToken) return false
    if (!expiresAt) return true
    return Date.now() < expiresAt
  },

  setSession(payload) {
    const next: SessionUserInfo = {
      ...payload.userInfo,
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      expiresIn: payload.expiresIn,
      userId: String(payload.userInfo.id || payload.userInfo.userId || ''),
      nickName: payload.userInfo.nickName || payload.userInfo.username || '',
    }
    const exp = Date.now() + Number(payload.expiresIn || 0) * 1000
    set({ userInfo: next, expiresAt: exp })
    sessionStorage.setItem(USER_KEY, JSON.stringify(next))
    sessionStorage.setItem(EXPIRES_KEY, String(exp))
  },

  patchTokens(payload) {
    const current = get().userInfo
    if (!current) return
    const next = {
      ...current,
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      expiresIn: payload.expiresIn,
      userId: payload.userId ? String(payload.userId) : current.userId,
    }
    const exp = Date.now() + Number(payload.expiresIn || 0) * 1000
    set({ userInfo: next, expiresAt: exp })
    sessionStorage.setItem(USER_KEY, JSON.stringify(next))
    sessionStorage.setItem(EXPIRES_KEY, String(exp))
  },

  patchUserInfo(partial) {
    const current = get().userInfo
    if (!current) return null
    const next = { ...current, ...partial }
    set({ userInfo: next })
    sessionStorage.setItem(USER_KEY, JSON.stringify(next))
    return next
  },

  clearSession() {
    set({ userInfo: null, expiresAt: 0 })
    sessionStorage.removeItem(USER_KEY)
    sessionStorage.removeItem(EXPIRES_KEY)
  },
}))
