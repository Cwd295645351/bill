import * as echarts from 'echarts'
import { useEffect, useRef, useState } from 'react'

const THEME = 'asset-v5'

// 现网是 ECharts 5，这里把坐标轴与图例的默认色拉回 5 的样子
const axisCommon = {
  axisLine: { lineStyle: { color: '#6E7079' } },
  axisLabel: { color: '#6E7079' },
  splitLine: { lineStyle: { color: ['#E0E6F1'] } },
}
echarts.registerTheme(THEME, {
  categoryAxis: { ...axisCommon, axisTick: { show: true }, splitLine: { show: false } },
  valueAxis: { ...axisCommon, axisLine: { show: false }, axisTick: { show: false } },
  legend: { textStyle: { color: '#333' } },
})

/**
 * 图表生命周期。返回的回调 ref 挂到容器上。
 * @param option 图表配置；null 表示清空，undefined 表示保留上一次的画面
 * @param active 所在页签可见时才绘制，隐藏状态下容器宽高为 0
 * @param onClick 点击图元时回传名称
 */
export function useEChart(option: object | null | undefined, active: boolean, onClick?: (name: string) => void) {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const clickRef = useRef(onClick)
  clickRef.current = onClick

  // 容器卸载或重建时释放旧实例
  useEffect(() => {
    if (!el) return
    const observer = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight) chartRef.current?.resize()
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [el])

  useEffect(() => {
    if (!el || !active || option === undefined) return
    let chart = chartRef.current
    if (!chart) {
      chart = echarts.init(el, THEME)
      chart.on('click', (params) => {
        if (params.name) clickRef.current?.(String(params.name))
      })
      chartRef.current = chart
    }
    chart.resize()
    if (option === null) chart.clear()
    else chart.setOption(option as echarts.EChartsCoreOption, true)
  }, [el, active, option])

  return setEl
}
