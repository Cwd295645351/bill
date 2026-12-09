import { AI, TRANSACTION } from '@/utils/api-services'

export const getRecordList = TRANSACTION.post('list') // 查询列表
export const addTransaction = TRANSACTION.post('') // 新增交易明细
export const batchAddTransaction = TRANSACTION.post('batch') // 批量新增交易明细
export const editTransaction = TRANSACTION.put('') // 编辑交易明细
export const deleteTransaction = TRANSACTION.delete('') // 删除交易明细
export const parseBatchTransactions = AI.post('parse-batch') // 批量 AI 解析

/** 账单截图解析：同名多 file + billId（FormData，axios 自动带 boundary） */
export const parseImageTransactions = (payload: {
  billId: string
  files: File[]
  timezone?: string
}) => {
  const formData = new FormData()
  formData.append('billId', payload.billId)
  if (payload.timezone) formData.append('timezone', payload.timezone)
  for (const file of (payload.files || []).slice(0, 9)) {
    formData.append('file', file)
  }
  return AI.post('parse-image')(
    { data: formData },
    (config) => {
      config.timeout = 5 * 60 * 1000
      return config
    }
  )
}

/** 上传一张记账照片（multipart：file + billId） */
export const uploadTransactionImage = TRANSACTION.post('image', (config) => {
  config.headers = { ...config.headers, 'Content-Type': 'multipart/form-data' }
  return config
})

// 导出交易明细
export const exportData = TRANSACTION.post('export', (config) => {
  config.responseType = 'blob'
  return config
})
