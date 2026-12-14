import {
  addTransaction,
  getBillDetail,
  parseImage,
  parseOne,
  readClientTimeZone
} from '../../../apis/index'
import { appShareBehavior } from '../../../behaviors/app-share'
import { guardPage } from '../../../utils/auth'
import { setBillDict, setLastBillId, setLastPref } from '../../../utils/storage'
import { hideSaveLoading, showSaveLoading, uploadPendingPhotos } from '../../../utils/upload-photos'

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

/** 从账本详情进入的记账页，保留页面栈，未保存也可以返回 */
Page({
  behaviors: [appShareBehavior],
  data: {
    billId: '',
    bill: null as any,
    billName: '',
    saving: false,
    /** 默认进入手工记账；一句话 / 账单截图用顶部切换 */
    entryMode: 'manual' as 'manual' | 'sentence' | 'screenshot',
    sentenceText: '',
    screenshotPaths: [] as string[],
    parsing: false,
    prefillHint: '',
    showDraftList: false,
    draftList: [] as any[],
    draftQueue: [] as any[],
    queueHint: '',
    canSkip: false
  },

  onLoad(query: Record<string, string>) {
    this.setData({ billId: query.billId || '' })
  },

  async onShow() {
    const ok = await guardPage()
    if (!ok) return
    if (!this.data.billId) {
      wx.navigateBack()
      return
    }
    if (this.data.bill) return
    const res = await getBillDetail(this.data.billId)
    if (res.retCode !== 0 || !res.data) return
    setBillDict(this.data.billId, res.data)
    setLastBillId(this.data.billId)
    wx.setNavigationBarTitle({ title: res.data.name || '记一笔' })
    this.setData({ bill: res.data, billName: res.data.name || '' })
  },

  onSentenceInput(e: WechatMiniprogram.CustomEvent) {
    this.setData({ sentenceText: String(e.detail.value || '') })
  },

  /** 手工 / 一句话 / 账单截图三态切换 */
  onSwitchMode(e: WechatMiniprogram.TouchEvent) {
    const raw = String(e.currentTarget.dataset.mode || 'manual')
    const mode = raw === 'sentence' || raw === 'screenshot' ? raw : 'manual'
    this.setData({ entryMode: mode })
  },

  onChooseScreenshot() {
    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      sourceType: ['album'],
      success: (res) => {
        const paths = (res.tempFiles || [])
          .map((f) => f.tempFilePath)
          .filter(Boolean)
          .slice(0, 9)
        // 显式留在账单截图，避免选图回调与生命周期竞态
        this.setData({ screenshotPaths: paths, entryMode: 'screenshot' })
      }
    })
  },

  onClearScreenshots() {
    this.setData({ screenshotPaths: [] })
  },

  async onParseScreenshot() {
    if (this.data.parsing) return
    if (!this.data.bill || !this.data.bill.id) {
      wx.showToast({ title: '请选择账本', icon: 'none' })
      return
    }
    const paths = this.data.screenshotPaths || []
    if (!paths.length) {
      wx.showToast({ title: '请选择 1～9 张图片', icon: 'none' })
      return
    }
    this.setData({ parsing: true })
    try {
      const res = await parseImage({
        billId: this.data.bill.id,
        filePaths: paths,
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
        const res = await addTransaction({ ...payload, imageIds: serverIds })
        if (res.retCode !== 0) return
      } else {
        showSaveLoading('保存中')
        const res = await addTransaction(payload)
        if (res.retCode !== 0) return
      }
      setLastPref(pref)
      hideSaveLoading()
      wx.showToast({ title: '已保存' })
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
        wx.navigateBack()
      }
    } finally {
      hideSaveLoading()
      this.setData({ saving: false })
    }
  }
})
