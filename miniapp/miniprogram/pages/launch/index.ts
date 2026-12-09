import { openAfterLogin, startLogin } from '../../utils/auth'
import { showTip } from '../../utils/tip'
import { getManualLogout, getUser, isExpired } from '../../utils/storage'

type Phase = 'checking' | 'ready' | 'fail'

/**
 * 可选登录页（已非启动首页）。保留给旧链接；有会话直接进账本。
 */
Page({
  data: {
    phase: 'checking' as Phase,
    message: '',
    loggingIn: false
  },

  onShow() {
    void this.bootstrap()
  },

  async bootstrap() {
    if (this.data.loggingIn) return

    if (getUser() && !isExpired() && !getManualLogout()) {
      openAfterLogin('/pages/bills/index')
      return
    }

    this.setData({
      phase: 'ready',
      message: getManualLogout()
        ? '已退出登录，可返回首页继续浏览，或重新登录'
        : '登录后可同步账本与记账；也可先返回首页浏览'
    })
  },

  async onLogin() {
    if (this.data.loggingIn) return
    this.setData({ loggingIn: true, phase: 'checking', message: '' })
    const ret = await startLogin('/pages/bills/index')
    this.setData({ loggingIn: false })
    if (ret.status === 'ok') {
      openAfterLogin('/pages/bills/index')
      return
    }
    if (ret.status === 'fail') {
      this.setData({
        phase: 'fail',
        message: ret.message || '登录失败，请检查网络后重试'
      })
      showTip(ret.message || '登录失败')
    }
  },

  onBrowse() {
    wx.switchTab({ url: '/pages/bills/index' })
  }
})
