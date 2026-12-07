import { addTransaction, getBillDetail, getBillList, parseOne, readClientTimeZone } from '../../apis/index'
import { appShareBehavior } from '../../behaviors/app-share'
import { guardPage } from '../../utils/auth'
import { getLastBillId, setBillDict, setLastBillId, setLastPref } from '../../utils/storage'
import { hideSaveLoading, showSaveLoading, uploadPendingPhotos } from '../../utils/upload-photos'

const PREFILL_HINT = '已预填，请确认后保存；归属沿用默认，请手改'

/** 把草稿收成列表展示字段 */
function toDraftView(item: any) {
  const type = Number(item?.type) === 2 ? 2 : 1
  return {
    ...item,
    type,
    typeName: type === 2 ? item?.incomesTypeName || '' : item?.costTypeName || ''
  }
}

Page({
  behaviors: [appShareBehavior],
  data: {
    bills: [] as any[],
    billNames: [] as string[],
    bill: null as any,
    billName: '请选择账本',
    showBills: false,
    saving: false,
    /** 默认进入手工记账；一句话解析是另一页，用顶部按钮切换 */
    entryMode: 'manual' as 'manual' | 'sentence',
    sentenceText: '',
    parsing: false,
    prefillHint: '',
    showDraftList: false,
    draftList: [] as any[],
    draftQueue: [] as any[],
    queueHint: '',
    canSkip: false
  },

  async onShow() {
    const ok = await guardPage()
    if (!ok) return
    // tab 页再次打开时回到手工记账；不清理队列和表单，避免选图回来丢掉待确认草稿
    if (this.data.entryMode !== 'manual') {
      this.setData({ entryMode: 'manual' })
    }
    await this.loadBills()
  },

  async loadBills() {
    const res = await getBillList()
    const bills = res.retCode === 0 && Array.isArray(res.data) ? res.data : []
    const names = bills.map((item) => item.name)
    this.setData({ bills, billNames: names })
    if (!bills.length) {
      this.setData({ bill: null, billName: '还没有账本' })
      return
    }
    const last = getLastBillId()
    const current = bills.find((item) => item.id === last) || bills[0]
    if (!this.data.bill || this.data.bill.id !== current.id) {
      await this.useBill(current.id, current.name)
    }
  },

  async useBill(id: string, name: string) {
    setLastBillId(id)
    const res = await getBillDetail(id)
    if (res.retCode !== 0 || !res.data) return
    setBillDict(id, res.data)
    this.setData({
      bill: res.data,
      billName: name || res.data.name,
      entryMode: 'manual',
      sentenceText: '',
      prefillHint: '',
      showDraftList: false,
      draftList: [],
      draftQueue: [],
      queueHint: '',
      canSkip: false
    })
  },

  /** 在手工记账和一句话解析两页之间切换 */
  onSwitchMode(e: WechatMiniprogram.TouchEvent) {
    const mode = e.currentTarget.dataset.mode === 'sentence' ? 'sentence' : 'manual'
    this.setData({ entryMode: mode })
  },

  openBills() {
    if (!this.data.bills.length) {
      wx.switchTab({ url: '/pages/bills/index' })
      return
    }
    this.setData({ showBills: true })
  },

  closeBills() {
    this.setData({ showBills: false })
  },

  onPickBill(e: WechatMiniprogram.CustomEvent) {
    const raw = e.detail.index
    const index = Array.isArray(raw) ? raw[0] : raw
    const bill = this.data.bills[index]
    this.setData({ showBills: false })
    if (bill) this.useBill(bill.id, bill.name)
  },

  goBills() {
    wx.switchTab({ url: '/pages/bills/index' })
  },

  onSentenceInput(e: WechatMiniprogram.CustomEvent) {
    this.setData({ sentenceText: String(e.detail.value || '') })
  },

  /** 把一条草稿预填到表单，不改保存路径 */
  applyDraft(item: any, remain: number) {
    const form = this.selectComponent('#form') as any
    if (form && form.applyAiDraft) form.applyAiDraft(item)
    this.setData({
      entryMode: 'manual',
      prefillHint: PREFILL_HINT,
      queueHint: remain > 0 ? `还剩 ${remain} 条待确认` : '',
      canSkip: true
    })
  },

  async onParseSentence() {
    if (this.data.parsing) return
    if (!this.data.bill || !this.data.bill.id) {
      wx.showToast({ title: '请选择账本', icon: 'none' })
      return
    }
    const text = String(this.data.sentenceText || '').trim()
    if (!text) {
      wx.showToast({ title: '请输入一句话', icon: 'none' })
      return
    }
    this.setData({ parsing: true })
    try {
      const res = await parseOne({
        billId: this.data.bill.id,
        text,
        timezone: readClientTimeZone()
      })
      if (res.retCode !== 0 || !res.data || !Array.isArray(res.data.items) || !res.data.items.length) {
        wx.showToast({ title: res.message || '解析失败，可继续手填', icon: 'none' })
        return
      }
      const items = res.data.items.map(toDraftView)
      if (items.length === 1) {
        this.setData({ draftQueue: [], showDraftList: false, draftList: [], canSkip: false })
        this.applyDraft(items[0], 0)
        return
      }
      this.setData({ showDraftList: true, draftList: items, draftQueue: [], canSkip: false, queueHint: '' })
    } finally {
      this.setData({ parsing: false })
    }
  },

  /** 未点选就关闭：放弃本次多条结果，表单保持解析前内容 */
  onCloseDraftList() {
    this.setData({ showDraftList: false, draftList: [] })
  },

  onPickDraft(e: WechatMiniprogram.TouchEvent) {
    const index = Number(e.currentTarget.dataset.index)
    const list = this.data.draftList || []
    const picked = list[index]
    if (!picked) return
    const queue = list.filter((_, i) => i !== index)
    this.setData({ showDraftList: false, draftList: [], draftQueue: queue })
    this.applyDraft(picked, queue.length)
  },

  /** 跳过当前预填条：不保存、丢弃，有后续则预填下一条，没有后续则回到可手填 */
  onSkipDraft() {
    const queue = (this.data.draftQueue || []).slice()
    if (!queue.length) {
      const form = this.selectComponent('#form') as any
      if (form && form.discardAiDraft) form.discardAiDraft()
      this.setData({ canSkip: false, queueHint: '', prefillHint: '', draftQueue: [] })
      return
    }
    const next = queue.shift()
    this.setData({ draftQueue: queue })
    this.applyDraft(next, queue.length)
  },

  async onSubmit(e: WechatMiniprogram.CustomEvent) {
    if (this.data.saving) return
    const { payload, pref, photos, again } = e.detail
    this.setData({ saving: true })
    const form = this.selectComponent('#form') as any
    const list = Array.isArray(photos) ? photos : []

    try {
      if (list.length) {
        const serverIds = await uploadPendingPhotos(payload.billId, list, (ids) => {
          if (form && form.setPhotoServerIds) form.setPhotoServerIds(ids)
        })
        if (!serverIds) {
          this.setData({ saving: false })
          return
        }
        showSaveLoading('保存中')
        const body = { ...payload, imageIds: serverIds }
        const res = await addTransaction(body)
        if (res.retCode !== 0) return
      } else {
        showSaveLoading('保存中')
        const res = await addTransaction(payload)
        if (res.retCode !== 0) return
      }
      setLastPref(pref)
      setLastBillId(payload.billId)
      hideSaveLoading()
      wx.showToast({ title: '已保存' })
      // 再记一笔：留在本页并重置表单；完成：进入账本详情并丢弃剩余草稿
      if (again) {
        if (form && form.resetForAgain) form.resetForAgain()
        const queue = (this.data.draftQueue || []).slice()
        if (queue.length) {
          const next = queue.shift()
          this.setData({ draftQueue: queue, sentenceText: '' })
          this.applyDraft(next, queue.length)
        } else {
          this.setData({ sentenceText: '', prefillHint: '', queueHint: '', canSkip: false, draftQueue: [] })
        }
      } else {
        this.setData({ draftQueue: [], queueHint: '', canSkip: false, prefillHint: '', sentenceText: '' })
        wx.navigateTo({ url: `/packageDetail/pages/bill-detail/index?id=${payload.billId}` })
      }
    } finally {
      hideSaveLoading()
      this.setData({ saving: false })
    }
  }
})
