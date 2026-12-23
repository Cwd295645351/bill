import { request } from './http'

export function getRecordList(data: Record<string, unknown>) {
  return request({ url: 'transaction/list', method: 'POST', data })
}

export function addTransaction(data: Record<string, unknown>) {
  return request({ url: 'transaction', method: 'POST', data })
}

export function batchAddTransaction(data: Record<string, unknown>) {
  return request({ url: 'transaction/batch', method: 'POST', data })
}

export function editTransaction(data: Record<string, unknown>) {
  return request({ url: 'transaction', method: 'PUT', data })
}

export function deleteTransaction(data: Record<string, unknown>) {
  return request({ url: 'transaction', method: 'DELETE', params: data })
}

export function parseBatchTransactions(data: Record<string, unknown>) {
  return request({ url: 'ai/parse-batch', method: 'POST', data })
}

export function parseImageTransactions(payload: { billId: string; files: File[]; timezone?: string }) {
  const formData = new FormData()
  formData.append('billId', payload.billId)
  if (payload.timezone) formData.append('timezone', payload.timezone)
  for (const file of (payload.files || []).slice(0, 9)) {
    formData.append('file', file)
  }
  return request({ url: 'ai/parse-image', method: 'POST', data: formData, timeout: 5 * 60 * 1000 })
}

export function uploadTransactionImage(file: File, billId: string) {
  const form = new FormData()
  form.append('file', file)
  form.append('billId', billId)
  return request({ url: 'transaction/image', method: 'POST', data: form })
}

export function exportData(data: Record<string, unknown>) {
  return request<{ blob: Blob; headers: Headers }>({
    url: 'transaction/export',
    method: 'POST',
    data,
    blob: true,
  })
}
