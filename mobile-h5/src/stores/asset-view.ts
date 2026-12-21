import { create } from 'zustand'

/** 本次查看的显示开关。不入库。离开资产或换账本后回到默认。 */
interface AssetViewState {
  billId: string
  memberId: string
  excludeFixed: boolean
  hideAmount: boolean
  compareDay: string
  ledgerYear: number | null
  reset: () => void
  bindBill: (id: string) => void
  setMemberId: (id: string) => void
  setExcludeFixed: (value: boolean) => void
  setHideAmount: (value: boolean) => void
  setCompareDay: (value: string) => void
  setLedgerYear: (value: number | null) => void
}

const defaults = {
  memberId: '',
  excludeFixed: false,
  hideAmount: false,
  compareDay: '',
  ledgerYear: null as number | null,
}

export const useAssetViewStore = create<AssetViewState>((set, get) => ({
  billId: '',
  ...defaults,

  reset() {
    set({ ...defaults })
  },

  /** 换账本时清空筛选和开关。同一账本重复进入不在这里重置。 */
  bindBill(id) {
    if (get().billId === id) return
    set({ billId: id, ...defaults })
  },

  setMemberId: (memberId) => set({ memberId }),
  setExcludeFixed: (excludeFixed) => set({ excludeFixed }),
  setHideAmount: (hideAmount) => set({ hideAmount }),
  setCompareDay: (compareDay) => set({ compareDay }),
  setLedgerYear: (ledgerYear) => set({ ledgerYear }),
}))
