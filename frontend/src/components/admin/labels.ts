import i18n from '@/i18n'

export const SECURITY_ACTION_KEYS = [
  'password_mismatch',
  'login_password',
  'login_paused',
  'login_paused_reject',
  'source_rate_limited',
  'login_wechat',
  'wechat_need_bind',
  'wechat_bind',
  'wechat_bind_error',
  'logout',
  'tokens_revoked',
] as const

export const ACTION_LOG_KEYS = [
  'catalog_create',
  'catalog_rename',
  'catalog_delete',
  'encryption_rotate',
  'member_create',
  'member_join',
  'member_quit',
  'member_remove',
] as const

export const CHANNEL_KEYS = ['pc', 'h5', 'miniapp', 'unknown'] as const

export function getSecurityActionLabel(code: string) {
  return i18n.t(`admin:securityActions.${code}`, { defaultValue: code })
}

export function getActionLogLabel(code: string) {
  return i18n.t(`admin:actionLogs.${code}`, { defaultValue: code })
}

export function getChannelLabel(code: string) {
  return i18n.t(`admin:channels.${code}`, { defaultValue: code })
}

export function getSecurityActionOptions() {
  return SECURITY_ACTION_KEYS.map((value) => ({ value, label: getSecurityActionLabel(value) }))
}

export function getActionLogOptions() {
  return ACTION_LOG_KEYS.map((value) => ({ value, label: getActionLogLabel(value) }))
}

export type AdminTab = 'overview' | 'security' | 'users' | 'bills' | 'ai' | 'catalog' | 'actions'

export type AdminJump = {
  tab: AdminTab
  action?: string
  userId?: string
  today?: boolean
}

const ADMIN_TAB_IDS: AdminTab[] = ['overview', 'security', 'users', 'bills', 'ai', 'catalog', 'actions']

export function getAdminNav(): Array<{ value: AdminTab; label: string; description: string }> {
  return ADMIN_TAB_IDS.map((value) => ({
    value,
    label: i18n.t(`admin:nav.${value}.label`),
    description: i18n.t(`admin:nav.${value}.description`),
  }))
}
