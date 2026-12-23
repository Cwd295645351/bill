import { request } from './http'

export function getBalance(params: Record<string, unknown>) {
  return request({ url: 'overview/balance', method: 'GET', params })
}

export function getFiveYearCost(params: Record<string, unknown>) {
  return request({ url: 'overview/fiveYearCost', method: 'GET', params })
}

export function getSettlement(data: Record<string, unknown>) {
  return request({ url: 'overview/settlement', method: 'POST', data })
}

export function getCategoryRecords(params: Record<string, unknown>) {
  return request({ url: 'overview/records', method: 'GET', params })
}
