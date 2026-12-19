import { BILL } from '@/utils/api-services'

export const getBillList = BILL.get('/list')
export const createBill = BILL.post('')
export const editBill = BILL.put('')
export const deleteBill = BILL.delete('')
export const shareBill = BILL.post('/invite')
export const getBillDetail = BILL.get('/')
export const quitBill = BILL.post('/quit')
