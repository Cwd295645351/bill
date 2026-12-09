import { joinBill } from '../../apis/index'
import { appShareBehavior } from '../../behaviors/app-share'
import { startLogin, trySilentLogin } from '../../utils/auth'
import { getManualLogout, getUser, isExpired } from '../../utils/storage'
import { showTip } from '../../utils/tip'

Page({
  behaviors: [appShareBehavior],
  prompted: false,
  data: {
    code: '',
    name: '共享账本',
    message: '',
    joined: false,
    needLogin: false,
    loggingIn: false
  },

  onLoad(query: Record<string, string>) {
    this.setData({
      code: query.code ? decodeURIComponent(query.code) : '',
      name: query.name ? decodeURIComponent(query.name) : '共享账本'
    })
  },

  async onShow() {
    if (this.data.joined) return
    if (getManualLogout()) {
      this.setData({ needLogin: true, message: '请先登录后再加入账本' })
      return
    }
    const status = getUser() && !isExpired() ? 'ok' : await trySilentLogin()
    if (status === 'ok') {
      this.setData({ needLogin: false })
      this.promptJoin()
      return
    }
    this.setData({
      needLogin: true,
      message: status === 'bind' ? '登录并绑定账号后即可加入账本' : '请先登录后再加入账本'
    })
  },

  promptJoin() {
    if (this.prompted) return
    this.prompted = true
    wx.showModal({
      title: '加入账本',
      content: `确认加入《${this.data.name}》？`,
      success: (res) => {
        if (res.confirm) this.doJoin()
        else this.setData({ message: '已取消。可再次点击下方按钮加入。' })
      }
    })
  },

  async onLogin() {
    if (this.data.loggingIn) return
    this.setData({ loggingIn: true })
    const redirect = `/pages/join/index?code=${encodeURIComponent(this.data.code)}&name=${encodeURIComponent(this.data.name)}`
    const ret = await startLogin(redirect)
    this.setData({ loggingIn: false })
    if (ret.status === 'ok') {
      this.setData({ needLogin: false, message: '' })
      this.promptJoin()
      return
    }
    if (ret.status === 'fail') showTip(ret.message || '登录失败，请稍后重试')
  },

  async doJoin() {
    const ret = await joinBill(this.data.code)
    if (ret.retCode === 0) {
      this.setData({ joined: true, message: '已加入账本' })
      wx.showToast({ title: '已加入' })
      setTimeout(() => wx.switchTab({ url: '/pages/bills/index' }), 500)
      return
    }
    const message =
      ret.message && ret.message.indexOf('失效') >= 0 ? '邀请已失效，请让创建者重新分享' : ret.message || '加入失败'
    this.setData({ message })
  },

  onRetry() {
    if (this.data.needLogin) {
      void this.onLogin()
      return
    }
    this.prompted = false
    this.promptJoin()
  },

  goBills() {
    wx.switchTab({ url: '/pages/bills/index' })
  }
})

