/** 电脑网页会话：键名与现网 sessionStorage 对齐 */

export interface SessionUserInfo {
  userId: string
  nickName: string
  avatarUrl?: string
  incomes?: number
  expenses?: number
  accessToken: string
  refreshToken: string
  expiresIn?: number
  isAdmin?: boolean
  id?: string
  username?: string
}

const USER_KEY = 'userInfo'
const EXPIRES_KEY = 'expiresAt'
const BILL_KEY = 'billId'
const TAB_KEY = 'tabValue'

export type BillTab = 'record' | 'overview' | 'annual-report' | 'budget' | 'plan' | 'asset' | 'bills'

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
  const n = Number(sessionStorage.getItem(EXPIRES_KEY) || 0)
  return Number.isFinite(n) ? n : 0
}

let cachedUser = readStoredUser()
let cachedExpires = readExpiresAt()
const listeners = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

/** 订阅会话变化（顶栏刷新） */
export function subscribeSession(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function getUserInfo(): SessionUserInfo | null {
  return cachedUser
}

export function getExpiresAt(): number {
  return cachedExpires
}

export function accessToken(): string {
  return cachedUser?.accessToken || ''
}

export function refreshTokenValue(): string {
  return cachedUser?.refreshToken || ''
}

/** 以 accessToken 为准，不把过期当成未登录（过期由 HTTP 预刷新处理） */
export function isAuthenticated(): boolean {
  return Boolean(cachedUser?.accessToken)
}

export function getBillId(): string {
  return sessionStorage.getItem(BILL_KEY) || ''
}

export function getTabValue(): string {
  return sessionStorage.getItem(TAB_KEY) || ''
}

export function setSession(payload: {
  accessToken: string
  refreshToken: string
  expiresIn: number
  userInfo: Record<string, any>
}) {
  const next: SessionUserInfo = {
    ...payload.userInfo,
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresIn: payload.expiresIn,
    userId: String(payload.userInfo.id || payload.userInfo.userId || ''),
    nickName: payload.userInfo.nickName || payload.userInfo.username || '',
    isAdmin: payload.userInfo.isAdmin === true,
  }
  const exp = Date.now() + Number(payload.expiresIn || 0) * 1000
  cachedUser = next
  cachedExpires = exp
  sessionStorage.setItem(USER_KEY, JSON.stringify(next))
  sessionStorage.setItem(EXPIRES_KEY, String(exp))
  emit()
}

export function patchTokens(payload: {
  accessToken: string
  refreshToken: string
  expiresIn: number
  userId?: string
}) {
  if (!cachedUser) return
  const next = {
    ...cachedUser,
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresIn: payload.expiresIn,
    userId: payload.userId ? String(payload.userId) : cachedUser.userId,
  }
  const exp = Date.now() + Number(payload.expiresIn || 0) * 1000
  cachedUser = next
  cachedExpires = exp
  sessionStorage.setItem(USER_KEY, JSON.stringify(next))
  sessionStorage.setItem(EXPIRES_KEY, String(exp))
  emit()
}

export function patchUserInfo(partial: Partial<SessionUserInfo>): SessionUserInfo | null {
  if (!cachedUser) return null
  const next = { ...cachedUser, ...partial }
  cachedUser = next
  sessionStorage.setItem(USER_KEY, JSON.stringify(next))
  emit()
  return next
}

export function setBillContext(billId: string, tabValue?: string) {
  if (billId) sessionStorage.setItem(BILL_KEY, billId)
  else sessionStorage.removeItem(BILL_KEY)
  if (tabValue) sessionStorage.setItem(TAB_KEY, tabValue)
}

export function clearSession() {
  cachedUser = null
  cachedExpires = 0
  sessionStorage.clear()
  emit()
}

/** 仅允许站内相对路径回跳 */
export function sanitizeRedirect(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!value.startsWith('/')) return null
  if (value.startsWith('//')) return null
  if (value.includes('://')) return null
  if (value === '/login' || value.startsWith('/login?')) return null
  return value
}

export function billTabPath(billId: string, tab: BillTab): string {
  if (tab === 'bills') return '/layout/bill'
  return `/layout/bill/${encodeURIComponent(billId)}/${tab}`
}
