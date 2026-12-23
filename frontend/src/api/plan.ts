import { request } from './http'

export function getPlanList(params: Record<string, unknown>) {
  return request({ url: 'plan/list', method: 'GET', params })
}

export function planAdd(data: Record<string, unknown>) {
  return request({ url: 'plan/', method: 'POST', data })
}

export function planEdit(data: Record<string, unknown>) {
  return request({ url: 'plan/', method: 'PUT', data })
}

export function planDelete(data: Record<string, unknown>) {
  return request({ url: 'plan/', method: 'DELETE', params: data })
}
