import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useBillStore } from '@/store'
import { storeToRefs } from 'pinia'
import { getFiveYearCost } from '../api'
import * as echarts from 'echarts'

export const useOverview = (options: { colorOptions: string[] }) => {
  const { colorOptions } = options

  const store = useBillStore()
  const { bill, billId } = storeToRefs(store)

  const perYearCostDatas = ref<any>({ type: [], members: [], datas: [] })

  /** 近五年分组柱配置。仅显示各类支出；悬停某一类型列出各年金额，不含占比和合计 */
  const perYearOptions = {
    title: { text: '近五年收支趋势', textStyle: { color: '#1f2430', fontSize: 14, fontWeight: 600 } },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const items = (Array.isArray(params) ? params : [params]) as {
          marker?: string
          seriesName?: string
          axisValue?: string
          value?: number | string
        }[]
        if (!items.length) return ''
        const title = items[0].axisValue || ''
        const lines = items.map((item) => {
          const value = Number(item.value) || 0
          return `${item.marker || ''}${item.seriesName || ''}: ${value.toFixed(2)}`
        })
        return `${title}<br/>${lines.join('<br/>')}`
      },
    },
    legend: { data: [] as string[], textStyle: { color: '#6b7280' } },
    color: [] as string[],
    grid: {
      top: 40,
      left: '1%',
      right: '1%',
      bottom: '0%',
      containLabel: true,
    },
    xAxis: {
      type: 'category' as const,
      boundaryGap: true,
      axisLabel: { fontSize: 13, interval: 0, color: '#6b7280' },
      data: [] as string[],
    },
    yAxis: { type: 'value' as const, axisLabel: { fontSize: 13, color: '#6b7280' } },
    series: [] as any[],
  }

  /** 年度收支趋势图实例（使用 shallowRef 避免被 Vue 深度响应式 Proxy 代理破坏 ECharts 内部状态） */
  const perYearChart = shallowRef<echarts.ECharts | null>(null)

  /** 设置柱状图数据 */
  const setYearLineChartData = () => {
    if (!perYearChart.value) return
    const options = {
      ...perYearOptions,
      color: colorOptions,
      xAxis: {
        ...perYearOptions.xAxis,
        data: perYearCostDatas.value.type || [],
      },
      legend: {
        data: (perYearCostDatas.value.datas || []).map((item: any) => item.name),
      },
      series: (perYearCostDatas.value.datas || []).map((item: any) => ({
        name: item.name,
        type: 'bar',
        data: item.datas,
      })),
    }
    perYearChart.value.setOption(options, true)
  }

  /** 查询近五年收支概况 */
  const getFiveYearCostData = async () => {
    const params = { billId: billId.value }
    const [err, res] = await getFiveYearCost({ params })
    if (err) return
    if (res.retCode === 0) {
      perYearCostDatas.value = res.data
      setYearLineChartData()
    } else {
      ElMessage.error('查询近五年收支概况失败，' + res.message)
    }
  }

  watch(
    bill,
    (val) => {
      if (!val) return
      getFiveYearCostData()
    },
    { immediate: true },
  )

  const handleResize = () => {
    perYearChart.value?.resize()
  }

  onMounted(() => {
    const el = document.getElementById('perYearChart')
    if (el) {
      perYearChart.value = echarts.init(el)
    }
    window.addEventListener('resize', handleResize)
    if (perYearCostDatas.value.datas?.length) {
      setYearLineChartData()
    }
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', handleResize)
    perYearChart.value?.dispose()
    perYearChart.value = null
  })

  return { perYearCostDatas }
}
