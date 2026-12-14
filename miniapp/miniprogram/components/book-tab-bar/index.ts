import { resetAssetView } from '../../utils/asset-view'

/** 账本五大模块都在 packageBook，包内 redirectTo 即可 */
const BOOK_ROUTES: Record<string, (billId: string) => string> = {
  detail: (id) => `/packageBook/pages/bill-detail/index?id=${id}`,
  overview: (id) => `/packageBook/pages/overview/index?billId=${id}`,
  budget: (id) => `/packageBook/pages/budget/index?billId=${id}`,
  plan: (id) => `/packageBook/pages/plan/index?billId=${id}`,
  asset: (id) => `/packageBook/pages/asset/index?billId=${id}`
}

Component({
  properties: {
    billId: { type: String, value: '' },
    active: { type: String, value: 'detail' }
  },
  data: {
    switching: false
  },
  methods: {
    onTap(e: WechatMiniprogram.TouchEvent) {
      const key = e.currentTarget.dataset.key as string
      const billId = this.data.billId
      if (!billId || this.data.switching) return
      if (key === this.data.active) return
      if (this.data.active === 'asset' && key !== 'asset') resetAssetView()
      const toUrl = BOOK_ROUTES[key]
      if (!toUrl) return
      this.setData({ switching: true })
      wx.redirectTo({
        url: toUrl(billId),
        fail: () => this.setData({ switching: false })
      })
    }
  }
})
