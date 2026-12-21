import { create } from 'zustand'

export interface BillMember {
  id: string
  name: string
}

export interface BillDetail {
  id: string
  name: string
  creator?: string
  users?: BillMember[]
  costTypes?: any[]
  incomesTypes?: any[]
  [key: string]: any
}

const LAST_BILL_KEY = 'lastBillId'

interface BillContextState {
  currentBillId: string
  currentBillName: string
  currentBill: BillDetail | null
  setCurrentBill: (bill: BillDetail | null) => void
  setCurrentBillId: (id: string, name?: string) => void
  clearBillContext: () => void
}

export const useBillContextStore = create<BillContextState>((set) => ({
  currentBillId: sessionStorage.getItem(LAST_BILL_KEY) || '',
  currentBillName: '',
  currentBill: null,

  setCurrentBill(bill) {
    set({
      currentBill: bill,
      currentBillId: bill?.id || '',
      currentBillName: bill?.name || '',
    })
    if (bill?.id) sessionStorage.setItem(LAST_BILL_KEY, bill.id)
  },

  setCurrentBillId(id, name) {
    set((state) => ({
      currentBillId: id,
      currentBillName: name || state.currentBillName,
    }))
    if (id) sessionStorage.setItem(LAST_BILL_KEY, id)
  },

  clearBillContext() {
    set({ currentBill: null, currentBillId: '', currentBillName: '' })
  },
}))
