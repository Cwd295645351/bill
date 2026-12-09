import { ref } from 'vue'
import dayjs from 'dayjs'
import { storeToRefs } from 'pinia'
import { useBillStore } from '@/store'
import { parseBatchTransactions, parseImageTransactions } from '../api'

/** 读取浏览器 IANA 时区，供服务端补全「今天」 */
const readClientTimeZone = () => {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return typeof timeZone === 'string' && timeZone ? timeZone : undefined
  } catch {
    return undefined
  }
}

interface ParsedItem {
  index: number
  type?: number
  costTypeId: string
  incomesTypeId?: string
  incomesTypeName?: string
  money: number
  date: string
}

export interface BatchDraftRow {
  remark: string
  type: 1 | 2
  costTypeId: string
  incomesTypeId: string
  money: number
  date: number
  belongUserId: string
}

export const useParse = () => {
  const loading = ref(false)
  const { bill } = storeToRefs(useBillStore())

  /** 批量解析：由后端代理调用 AI 服务 */
  const parseBatch = async (text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) return [] as BatchDraftRow[]

    const todayTs = dayjs().startOf('day').valueOf()
    const fallbackResults = (): BatchDraftRow[] =>
      lines.map((line) => ({
        remark: line,
        type: 1,
        costTypeId: '',
        incomesTypeId: '',
        money: 0,
        date: todayTs,
        belongUserId: '',
      }))

    loading.value = true
    try {
      const billId = bill.value?.id
      const timezone = readClientTimeZone()
      const [requestError, response] = await parseBatchTransactions({
        data: {
          text,
          ...(billId ? { billId } : {}),
          ...(timezone ? { timezone } : {}),
        },
      })
      if (requestError || response?.retCode !== 0 || !Array.isArray(response?.data)) {
        ElMessage.error(response?.message || '批量解析失败')
        return fallbackResults()
      }

      const parsed = response.data as ParsedItem[]
      const parsedMap = new Map(parsed.map((item) => [item.index, item]))
      return lines.map((line, index): BatchDraftRow => {
        const info = parsedMap.get(index + 1)
        if (!info) {
          return { remark: line, type: 1, costTypeId: '', incomesTypeId: '', money: 0, date: todayTs, belongUserId: '' }
        }
        const type: 1 | 2 = Number(info.type) === 2 ? 2 : 1
        return {
          remark: line,
          type,
          costTypeId: type === 1 ? info.costTypeId || '' : '',
          incomesTypeId: type === 2 ? info.incomesTypeId || '' : '',
          money: info.money || 0,
          // 转为毫秒时间戳，与日期组件及后端接口保持一致
          date: info.date ? dayjs(info.date).startOf('day').valueOf() : todayTs,
          belongUserId: '',
        }
      })
    } catch (error) {
      ElMessage.error('批量解析失败')
      return fallbackResults()
    } finally {
      loading.value = false
    }
  }

  /** 账单截图解析：结果写入与批量解析同形的草稿行，不截断条数 */
  const parseImage = async (files: File[]) => {
    const list = (files || []).slice(0, 9)
    if (!list.length) {
      ElMessage.warning('请选择 1～9 张图片')
      return [] as BatchDraftRow[]
    }
    const billId = bill.value?.id
    if (!billId) {
      ElMessage.warning('请选择账本')
      return [] as BatchDraftRow[]
    }
    const todayTs = dayjs().startOf('day').valueOf()
    loading.value = true
    try {
      const timezone = readClientTimeZone()
      const [requestError, response] = await parseImageTransactions({
        billId,
        files: list,
        ...(timezone ? { timezone } : {}),
      })
      if (requestError || response?.retCode !== 0 || !response?.data?.items?.length) {
        ElMessage.error(response?.message || '账单截图解析失败')
        return [] as BatchDraftRow[]
      }
      const items = response.data.items as Array<{
        type?: number
        costTypeId?: string
        incomesTypeId?: string
        money?: number
        date?: string
        remark?: string
      }>
      return items.map((info): BatchDraftRow => {
        const type: 1 | 2 = Number(info.type) === 2 ? 2 : 1
        return {
          remark: String(info.remark || ''),
          type,
          costTypeId: type === 1 ? info.costTypeId || '' : '',
          incomesTypeId: type === 2 ? info.incomesTypeId || '' : '',
          money: Number(info.money) || 0,
          date: info.date ? dayjs(info.date).startOf('day').valueOf() : todayTs,
          belongUserId: '',
        }
      })
    } catch {
      ElMessage.error('账单截图解析失败')
      return [] as BatchDraftRow[]
    } finally {
      loading.value = false
    }
  }

  return { parseBatch, parseImage, loading }
}
