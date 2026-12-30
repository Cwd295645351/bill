import { request } from './http'

export function getAdminOverview(params?: Record<string, unknown>) {
  return request({ url: 'admin/overview', method: 'GET', params })
}
export function getAdminUsers(params?: Record<string, unknown>) {
  return request({ url: 'admin/users', method: 'GET', params })
}
export function getAdminUserDetail(id: string) {
  return request({ url: `admin/users/${encodeURIComponent(id)}`, method: 'GET' })
}
export function getAdminBills(params?: Record<string, unknown>) {
  return request({ url: 'admin/bills', method: 'GET', params })
}
export function getAdminBillDetail(id: string) {
  return request({ url: `admin/bills/${encodeURIComponent(id)}`, method: 'GET' })
}
export function getAdminAiAudits(params?: Record<string, unknown>) {
  return request({ url: 'admin/ai-audits', method: 'GET', params })
}
export function getAdminSecurityEvents(params?: Record<string, unknown>) {
  return request({ url: 'admin/security-events', method: 'GET', params })
}
export function getAdminActionLogs(params?: Record<string, unknown>) {
  return request({ url: 'admin/action-logs', method: 'GET', params })
}
export function exportAdminAiAudits(params?: Record<string, unknown>) {
  return request<{ blob: Blob; headers: Headers }>({
    url: 'admin/ai-audits/export',
    method: 'GET',
    params,
    blob: true,
  })
}
export function getCatalogDefaults(params?: Record<string, unknown>) {
  return request({ url: 'admin/catalog-defaults', method: 'GET', params })
}
export function createCatalogDefault(data: Record<string, unknown>) {
  return request({ url: 'admin/catalog-defaults', method: 'POST', data })
}
export function renameCatalogDefault(kind: string, id: string, name: string, nameEn?: string | null) {
  return request({
    url: `admin/catalog-defaults/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
    method: 'PUT',
    data: nameEn === undefined ? { name } : { name, nameEn },
  })
}
export function deleteCatalogDefault(kind: string, id: string) {
  return request({
    url: `admin/catalog-defaults/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/delete`,
    method: 'POST',
  })
}
