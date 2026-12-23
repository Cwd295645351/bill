/** 安全事件种类文案 */
export const SECURITY_ACTION_LABEL: Record<string, string> = {
  password_mismatch: '密码不匹配',
  login_password: '密码登录成功',
  login_paused: '暂停开始',
  login_paused_reject: '已暂停拒绝',
  source_rate_limited: '来源过频',
  login_wechat: '微信登录成功',
  wechat_need_bind: '微信需绑定',
  wechat_bind: '绑定成功',
  wechat_bind_error: '绑定失败',
  logout: '退出登录',
  tokens_revoked: '凭证吊销',
}

/** 管理操作 / 成员变更文案 */
export const ACTION_LOG_LABEL: Record<string, string> = {
  catalog_create: '新增默认类型',
  catalog_rename: '改名默认类型',
  catalog_delete: '删除默认类型',
  encryption_rotate: '轮换登录密钥',
  member_create: '创建',
  member_join: '加入',
  member_quit: '退出',
  member_remove: '移除',
}

export const CHANNEL_LABEL: Record<string, string> = {
  pc: '电脑',
  h5: 'H5',
  miniapp: '小程序',
  unknown: '未知',
}

export function actionLabel(map: Record<string, string>, action: string) {
  return map[action] || action
}

export type AdminTab = 'overview' | 'security' | 'users' | 'bills' | 'ai' | 'catalog' | 'actions'

export type AdminJump = {
  tab: AdminTab
  action?: string
  userId?: string
  today?: boolean
}

export const ADMIN_NAV: Array<{ value: AdminTab; label: string; description: string }> = [
  { value: 'overview', label: '数据总览', description: '查看核心运营指标和近期趋势' },
  { value: 'security', label: '安全事件', description: '检索登录失败、暂停与来源过频' },
  { value: 'users', label: '用户管理', description: '查询用户状态、账本和近期 AI 调用' },
  { value: 'bills', label: '账本管理', description: '查看账本规模、收支和成员信息' },
  { value: 'ai', label: 'AI 审计', description: '追踪 AI 调用结果、耗时和用量' },
  { value: 'catalog', label: '默认类型', description: '维护新建账本使用的默认类型' },
  { value: 'actions', label: '管理操作', description: '追溯默认类型与密钥轮换' },
]
