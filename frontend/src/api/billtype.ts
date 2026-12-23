import { request } from './http'

export function createCostType(data: { billId: string; name: string }) {
  return request({ url: 'billtype/costType/create', method: 'POST', data })
}
export function editCostType(data: { id: string; billId: string; name: string }) {
  return request({ url: 'billtype/costType/edit', method: 'PUT', data })
}
export function deleteCostType(data: { id: string; billId: string }) {
  return request({ url: 'billtype/costType/delete', method: 'POST', data })
}
export function createIncomeType(data: { billId: string; name: string }) {
  return request({ url: 'billtype/incomeType/create', method: 'POST', data })
}
export function editIncomeType(data: { id: string; billId: string; name: string }) {
  return request({ url: 'billtype/incomeType/edit', method: 'PUT', data })
}
export function deleteIncomeType(data: { id: string; billId: string }) {
  return request({ url: 'billtype/incomeType/delete', method: 'POST', data })
}
export function toggleCostTypeShow(data: { id: string; billId: string }) {
  return request({ url: 'billtype/costType/toggle', method: 'POST', data })
}
export function toggleIncomeTypeShow(data: { id: string; billId: string }) {
  return request({ url: 'billtype/incomeType/toggle', method: 'POST', data })
}
export function createOverviewRule(data: Record<string, unknown>) {
  return request({ url: 'billtype/overviewRule/create', method: 'POST', data })
}
export function editOverviewRule(data: Record<string, unknown>) {
  return request({ url: 'billtype/overviewRule/edit', method: 'PUT', data })
}
export function toggleOverviewRule(data: { id: string; billId: string }) {
  return request({ url: 'billtype/overviewRule/toggle', method: 'POST', data })
}
export function deleteOverviewRule(data: { id: string; billId: string }) {
  return request({ url: 'billtype/overviewRule/delete', method: 'POST', data })
}
export function getOverviewRuleYearlyList(params: Record<string, unknown>) {
  return request({ url: 'billtype/overviewRule/yearlyList', method: 'GET', params })
}
export function saveOverviewRuleYearly(data: Record<string, unknown>) {
  return request({ url: 'billtype/overviewRule/saveYearly', method: 'POST', data })
}
export function deleteOverviewRuleYearly(data: Record<string, unknown>) {
  return request({ url: 'billtype/overviewRule/deleteYearly', method: 'POST', data })
}
