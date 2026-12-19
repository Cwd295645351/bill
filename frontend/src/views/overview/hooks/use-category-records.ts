import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useBillStore } from '@/store'
import { formatDate } from '@/utils/dateUtil'
import { getCategoryRecords } from '../api'
import type { CategoryRecord, OpenCategoryRecordsOptions } from '../type'

/**
 * 概览分类明细弹窗。饼图走 memberId 触及语义，堆叠柱走 belongExact 精确归属。
 */
export const useCategoryRecords = () => {
  const store = useBillStore()
  const { billId } = storeToRefs(store)

  const dialogVisible = ref(false)
  const detailList = ref<CategoryRecord[]>([])
  const loading = ref(false)
  const currentCategory = ref('')
  const currentBelongName = ref('')
  const currentCategoryTotal = ref<number | string>(0)

  /** 有归属时写成「类型 · 归属 - 消费明细」 */
  const dialogTitle = computed(() => {
    const belong = currentBelongName.value
    const head = belong ? `${currentCategory.value} · ${belong}` : currentCategory.value
    return `${head} - 消费明细 (共 ${currentCategoryTotal.value} 元)`
  })

  const openCategoryRecords = async (options: OpenCategoryRecordsOptions) => {
    currentCategory.value = options.categoryName || ''
    currentBelongName.value = options.belongName || ''
    currentCategoryTotal.value = options.money ?? 0
    dialogVisible.value = true
    loading.value = true
    detailList.value = []

    if (!options.costTypeId || !options.beginDate || !options.endDate) {
      loading.value = false
      dialogVisible.value = false
      return
    }

    const params: Record<string, string | undefined> = {
      billId: String(billId.value || ''),
      beginDate: formatDate(options.beginDate),
      endDate: formatDate(options.endDate),
      costTypeId: options.costTypeId,
    }
    if (options.belongExact) {
      params.belongExact = 'true'
      params.belongUserIds = (options.belongUserIds || []).join(',')
    } else if (options.memberId) {
      params.memberId = options.memberId
    }

    const [err, res] = await getCategoryRecords({ params })
    loading.value = false
    if (err || !res || res.retCode !== 0) {
      if (res && res.retCode !== 0) ElMessage.error(res.message || '查询明细失败')
      dialogVisible.value = false
      return
    }
    detailList.value = res.data?.records || []
  }

  return {
    dialogVisible,
    detailList,
    loading,
    currentCategory,
    currentCategoryTotal,
    dialogTitle,
    openCategoryRecords,
  }
}
