import type { InjectionKey, Ref } from 'vue'

export type AdminTab = 'overview' | 'security' | 'users' | 'bills' | 'ai' | 'catalog' | 'actions'

export type AdminJump = {
  tab: AdminTab
  action?: string
  userId?: string
  today?: boolean
}

export const ADMIN_NAVIGATE: InjectionKey<(jump: AdminJump) => void> = Symbol('adminNavigate')
export const ADMIN_PENDING_JUMP: InjectionKey<Ref<AdminJump | null>> = Symbol('adminPendingJump')
