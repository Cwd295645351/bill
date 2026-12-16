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

export const actionLabel = (map: Record<string, string>, action: string) => map[action] || action
