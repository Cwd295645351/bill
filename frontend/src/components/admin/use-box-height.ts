import { useEffect, useRef, useState } from 'react'

/** 量容器高度，给 antd Table 的 scroll.y 用 */
export function useBoxHeight(offset = 0) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(160)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setHeight(Math.max(80, el.clientHeight - offset))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [offset])
  return { ref, height }
}
