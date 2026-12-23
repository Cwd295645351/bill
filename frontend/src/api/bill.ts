import { request } from './http'

export function getBillList() {
  return request({ url: 'bill/list', method: 'GET' })
}

export function createBill(data: { name: string }) {
  return request({ url: 'bill', method: 'POST', data })
}

export function editBill(data: { id: string; name: string }) {
  return request({ url: 'bill', method: 'PUT', data })
}

export function deleteBill(data: { id: string }) {
  return request({ url: 'bill', method: 'DELETE', params: data })
}

export function shareBill(data: { id: string }) {
  return request({ url: 'bill/invite', method: 'POST', data })
}

export function getBillDetail(id: string) {
  return request({ url: 'bill/', method: 'GET', params: { id } })
}

export function quitBill(data: { id: string; userId?: string }) {
  return request({ url: 'bill/quit', method: 'POST', data })
}
