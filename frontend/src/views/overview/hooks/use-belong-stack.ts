import { nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import * as echarts from 'echarts'
import type { CostTypeByBelong, OpenCategoryRecordsOptions } from '../type'

const EMPTY_TEXT = '该区间暂无支出'
const STACK_NAME = 'belong'

interface StackBarDatum {
  value: number
  costTypeId: string
  costTypeName: string
  belongUserIds: string[]
  belongUserName: string
}

/**
 * 电脑端概览：按记账归属原额绘制「支出类型 × 归属人」堆叠柱。
 * 悬停某一类型列出全部归属层的金额、占比和合计；不提供底部缩放条。
 */
export const useBelongStack = (options: {
  colorOptions: string[]
  onSelect: (payload: Omit<OpenCategoryRecordsOptions, 'beginDate' | 'endDate'>) => void
}) => {
  const { colorOptions, onSelect } = options
  const chart = shallowRef<echarts.ECharts | null>(null)
  let pendingRows: CostTypeByBelong[] = []

  const typeTotals = (rows: CostTypeByBelong[]) => {
    const map = new Map<string, { costTypeId: string; name: string; money: number }>()
    rows.forEach((owner) => {
      ;(owner.slices || []).forEach((slice) => {
        const current = map.get(slice.costTypeId) || { costTypeId: slice.costTypeId, name: slice.name, money: 0 }
        current.money += Number(slice.money) || 0
        if (slice.name) current.name = slice.name
        map.set(slice.costTypeId, current)
      })
    })
    return [...map.values()].sort((left, right) => {
      const byMoney = right.money - left.money
      if (byMoney) return byMoney
      return left.name.localeCompare(right.name, 'zh')
    })
  }

  const ensureChart = () => {
    const el = document.getElementById('belongStackChart')
    if (!el) return null
    if (!chart.value) {
      chart.value = echarts.init(el)
      chart.value.on('click', (params: unknown) => {
        const clicked = params as { data?: StackBarDatum }
        const data = clicked.data
        if (!data || !Number(data.value)) return
        onSelect({
          costTypeId: data.costTypeId,
          categoryName: data.costTypeName,
          money: Number(data.value).toFixed(2),
          belongExact: true,
          belongUserIds: data.belongUserIds || [],
          belongName: data.belongUserName,
        })
      })
    }
    return chart.value
  }

  const render = (owners: CostTypeByBelong[]) => {
    const instance = ensureChart()
    if (!instance) return
    const types = typeTotals(owners)
    const empty = types.length === 0
    const typeMoney = new Map(types.map((item) => [item.costTypeId, item.money]))

    instance.setOption(
      {
        title: {
          text: '各支出类型的归属构成',
          textStyle: { color: '#1f2430', fontSize: 14, fontWeight: 600 },
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params: unknown) => {
            const items = (Array.isArray(params) ? params : [params]) as {
              marker?: string
              data?: StackBarDatum
            }[]
            const first = items.find((item) => item.data)?.data
            if (!first) return ''
            const total = typeMoney.get(first.costTypeId) || 0
            const lines = items.map((item) => {
              const data = item.data
              if (!data) return ''
              const value = Number(data.value) || 0
              const percent = total ? ((value / total) * 100).toFixed(2) : '0.00'
              return `${item.marker || ''}${data.belongUserName}: ${value.toFixed(2)}（${percent}%）`
            })
            return `${first.costTypeName}<br/>合计: ${total.toFixed(2)}<br/>${lines.filter(Boolean).join('<br/>')}`
          },
        },
        legend: {
          type: 'scroll',
          data: owners.map((owner) => owner.belongUserName),
          textStyle: { color: '#6b7280' },
        },
        color: colorOptions,
        grid: {
          top: 48,
          left: '1%',
          right: '1%',
          bottom: 8,
          containLabel: true,
        },
        xAxis: {
          type: 'category',
          data: types.map((item) => item.name),
          axisLabel: { fontSize: 13, interval: 0, color: '#6b7280' },
        },
        yAxis: { type: 'value', axisLabel: { fontSize: 13, color: '#6b7280' } },
        graphic: empty
          ? [
              {
                type: 'text',
                left: 'center',
                top: 'middle',
                silent: true,
                style: { text: EMPTY_TEXT, fill: '#6b7280', fontSize: 14 },
              },
            ]
          : [],
        series: owners.map((owner) => ({
          name: owner.belongUserName,
          type: 'bar',
          stack: STACK_NAME,
          data: types.map((type) => {
            const slice = (owner.slices || []).find((item) => item.costTypeId === type.costTypeId)
            return {
              value: Number(slice?.money) || 0,
              costTypeId: type.costTypeId,
              costTypeName: type.name,
              belongUserIds: owner.belongUserIds || [],
              belongUserName: owner.belongUserName,
            } as StackBarDatum
          }),
        })),
      },
      true,
    )
    instance.resize()
  }

  const setCostTypeByBelong = async (rows: CostTypeByBelong[] | null | undefined) => {
    pendingRows = rows || []
    await nextTick()
    render(pendingRows)
  }

  const handleResize = () => {
    chart.value?.resize()
  }

  onMounted(() => {
    window.addEventListener('resize', handleResize)
    if (pendingRows.length || document.getElementById('belongStackChart')) {
      render(pendingRows)
    }
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', handleResize)
    chart.value?.dispose()
    chart.value = null
  })

  return { setCostTypeByBelong }
}
