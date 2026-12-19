import { createBill, deleteBill, editBill, getBillList, quitBill } from '../../apis/index'
import { appShareBehavior } from '../../behaviors/app-share'
import { startLogin, trySilentLogin } from '../../utils/auth'
import { getManualLogout, getUser, isExpired, setLastBillId } from '../../utils/storage'
import { showTip } from '../../utils/tip'

const NAME_REG = /^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/

Page({
  behaviors: [appShareBehavior],
  data: {
    bills: [] as any[],
    loading: true,
    loggedIn: false,
    loggingIn: false,
    userId: ''
  },

  async onShow() {
    await this.bootstrap()
  },

  /** 首页可游客浏览：不强制登录/绑定；已绑定则静默拉账本 */
  async bootstrap() {
    this.setData({ loading: true })

    if (getManualLogout()) {
      this.setData({ loggedIn: false, bills: [], loading: false, userId: '' })
      return
    }

    if (getUser() && !isExpired()) {
      const user = getUser()
      this.setData({ loggedIn: true, userId: user ? user.userId : '' })
      await this.load()
      return
    }

    const status = await trySilentLogin()
    if (status === 'ok') {
      const user = getUser()
      this.setData({ loggedIn: true, userId: user ? user.userId : '' })
      await this.load()
      return
    }

    // needBind / fail：停留游客态，不打断浏览
    this.setData({ loggedIn: false, bills: [], loading: false, userId: '' })
  },

  async load() {
    this.setData({ loading: true })
    const res = await getBillList()
    const bills = res.retCode === 0 && Array.isArray(res.data) ? res.data : []
    this.setData({ bills, loading: false })
  },

  async onLogin() {
    if (this.data.loggingIn) return
    this.setData({ loggingIn: true })
    const ret = await startLogin('/pages/bills/index')
    this.setData({ loggingIn: false })
    if (ret.status === 'ok') {
      const user = getUser()
      this.setData({ loggedIn: true, userId: user ? user.userId : '' })
      await this.load()
      return
    }
    if (ret.status === 'fail') showTip(ret.message || '登录失败，请稍后重试')
  },

  onOpen(e: WechatMiniprogram.TouchEvent) {
    if (!this.data.loggedIn) {
      void this.onLogin()
      return
    }
    const id = e.currentTarget.dataset.id
    setLastBillId(id)
    wx.navigateTo({ url: `/packageBook/pages/bill-detail/index?id=${id}` })
  },

  onCreate() {
    if (!this.data.loggedIn) {
      void this.onLogin()
      return
    }
    wx.showModal({
      title: '新建账本',
      editable: true,
      placeholderText: '3-10个字，中文、字母或数字',
      success: async (res) => {
        if (!res.confirm) return
        const name = (res.content || '').trim()
        if (!NAME_REG.test(name)) {
          wx.showModal({ title: '提示', content: '名称需为 3-10 位中文、字母或数字', showCancel: false })
          return
        }
        const ret = await createBill(name)
        if (ret.retCode === 0) {
          wx.showToast({ title: '已创建' })
          this.load()
        }
      }
    })
  },

  onRename(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    const current = (this.data.bills || []).find((item: any) => String(item.id) === String(id))
    wx.showModal({
      title: '修改账本名称',
      editable: true,
      placeholderText: '3-10个字，中文、字母或数字',
      content: current ? current.name : '',
      success: async (res) => {
        if (!res.confirm) return
        const name = (res.content || '').trim()
        if (!NAME_REG.test(name)) {
          wx.showModal({ title: '提示', content: '名称需为 3-10 位中文、字母或数字', showCancel: false })
          return
        }
        const ret = await editBill(id, name)
        if (ret.retCode === 0) {
          wx.showToast({ title: '已改名' })
          this.load()
        }
      }
    })
  },

  onDelete(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确定删除吗？',
      content: '删除后账本相关数据将无法恢复',
      success: async (res) => {
        if (!res.confirm) return
        const ret = await deleteBill(id)
        if (ret.retCode === 0) {
          wx.showToast({ title: '已删除' })
          this.load()
        }
      }
    })
  },

  onQuit(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    const user = getUser()
    if (!user) return
    wx.showModal({
      title: '退出账本',
      content: '退出后将无法再查看该账本，历史记账仍保留在账本中。',
      success: async (res) => {
        if (!res.confirm) return
        const ret = await quitBill(id, user.userId)
        if (ret.retCode === 0) {
          wx.showToast({ title: '已退出' })
          this.load()
        }
      }
    })
  }
})
