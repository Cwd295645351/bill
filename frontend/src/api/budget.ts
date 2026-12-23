import { request } from './http'

export function getBudgetList(params: Record<string, unknown>) {
  return request({ url: 'budget/list', method: 'GET', params })
}

export function budgetAdd(data: Record<string, unknown>) {
  return request({ url: 'budget', method: 'POST', data })
}

export function budgetEdit(data: Record<string, unknown>) {
  return request({ url: 'budget', method: 'PUT', data })
}

export function budgetDelete(data: Record<string, unknown>) {
  return request({ url: 'budget', method: 'DELETE', params: data })
}
