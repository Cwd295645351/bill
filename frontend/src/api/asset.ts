import { request } from './http'

export function getMembers(params: Record<string, unknown>) {
  return request({ url: 'asset/members', method: 'GET', params })
}
export function addMember(data: Record<string, unknown>) {
  return request({ url: 'asset/member', method: 'POST', data })
}
export function editMember(data: Record<string, unknown>) {
  return request({ url: 'asset/member', method: 'PUT', data })
}
// 删除类接口服务端从 query 读取 id
export function delMember(params: Record<string, unknown>) {
  return request({ url: 'asset/member', method: 'DELETE', params })
}
export function getAssetList(params: Record<string, unknown>) {
  return request({ url: 'asset/list', method: 'GET', params })
}
export function getAssetListStats(params: Record<string, unknown>) {
  return request({ url: 'asset/list-stats', method: 'GET', params })
}
export function addAsset(data: Record<string, unknown>) {
  return request({ url: 'asset/', method: 'POST', data })
}
export function editAsset(data: Record<string, unknown>) {
  return request({ url: 'asset/', method: 'PUT', data })
}
export function delAsset(params: Record<string, unknown>) {
  return request({ url: 'asset/', method: 'DELETE', params })
}
export function addRecord(data: Record<string, unknown>) {
  return request({ url: 'asset/record', method: 'POST', data })
}
export function getRecords(params: Record<string, unknown>) {
  return request({ url: 'asset/records', method: 'GET', params })
}
export function editRecord(data: Record<string, unknown>) {
  return request({ url: 'asset/record', method: 'PUT', data })
}
export function delRecord(params: Record<string, unknown>) {
  return request({ url: 'asset/record', method: 'DELETE', params })
}
export function getOverview(params: Record<string, unknown>) {
  return request({ url: 'asset/overview', method: 'GET', params })
}
export function getSankey(params: Record<string, unknown>) {
  return request({ url: 'asset/sankey', method: 'GET', params })
}
export function getFourMoney(params: Record<string, unknown>) {
  return request({ url: 'asset/four-money', method: 'GET', params })
}
export function getMonthlyReport(params: Record<string, unknown>) {
  return request({ url: 'asset/monthly-report', method: 'GET', params })
}
export function getAssetTrend(params: Record<string, unknown>) {
  return request({ url: 'asset/trend', method: 'GET', params })
}
export function getExchangeRate(params: Record<string, unknown>) {
  return request({ url: 'asset/exchange-rate', method: 'GET', params })
}
export function saveExchangeRate(data: Record<string, unknown>) {
  return request({ url: 'asset/exchange-rate', method: 'PUT', data })
}
export function getLedger(data: Record<string, unknown>) {
  return request({ url: 'asset/ledger', method: 'POST', data })
}
export function getRetirePlan(params: Record<string, unknown>) {
  return request({ url: 'asset/retire-plan', method: 'GET', params })
}
export function saveRetirePlan(data: Record<string, unknown>) {
  return request({ url: 'asset/retire-plan', method: 'PUT', data })
}
