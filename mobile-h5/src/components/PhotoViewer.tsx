import { useCallback, useState, type MouseEvent, type PointerEvent, type TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { ImageViewer } from 'antd-mobile'

export function sortedViewUrls(images?: { viewUrl?: string; sort?: number }[]) {
  if (!images?.length) return []
  return images
    .slice()
    .sort((a, b) => (a.sort || 0) - (b.sort || 0))
    .map((img) => img.viewUrl)
    .filter((url): url is string => !!url)
}

/** 拦住下拉刷新、左滑删除把这次点击当成手势 */
export function isolatePhotoTap(e: MouseEvent | PointerEvent | TouchEvent) {
  e.stopPropagation()
}

const SWALLOW_MS = 400
const SWALLOW_EVENTS = ['click', 'pointerup', 'mouseup', 'touchend'] as const

/** 关掉预览后的那一下会落到下层列表，在捕获阶段吃掉 */
function swallowClosingPointer() {
  const swallow = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
  }
  const opts: AddEventListenerOptions = { capture: true }
  for (const type of SWALLOW_EVENTS) {
    document.addEventListener(type, swallow, opts)
  }
  window.setTimeout(() => {
    for (const type of SWALLOW_EVENTS) {
      document.removeEventListener(type, swallow, opts)
    }
  }, SWALLOW_MS)
}

type Preview = {
  images: string[]
  index: number
  visible: boolean
}

export function usePhotoViewer() {
  const [preview, setPreview] = useState<Preview | null>(null)

  const open = useCallback((images: string[], index = 0) => {
    if (!images.length) return
    // 等当前 tap 结束再挂层，避免同一指针把预览立刻关掉
    window.setTimeout(() => setPreview({ images, index, visible: true }), 0)
  }, [])

  const close = useCallback(() => {
    setPreview((current) => {
      if (!current?.visible) return current
      swallowClosingPointer()
      return { ...current, visible: false }
    })
    // Mask 动画结束后会 afterClose；超时兜底，避免挡板一直留着
    window.setTimeout(() => {
      setPreview((current) => (current && !current.visible ? null : current))
    }, 600)
  }, [])

  const node = (
    <>
      {preview ? (
        <ImageViewer.Multi
          key={`${preview.index}-${preview.images.join('\n')}`}
          images={preview.images}
          visible={preview.visible}
          defaultIndex={preview.index}
          getContainer={() => document.body}
          mask={{ onClick: close }}
          onClose={close}
          afterClose={() => setPreview(null)}
        />
      ) : null}
      {preview && !preview.visible
        ? createPortal(
            <div
              aria-hidden
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10000,
                touchAction: 'none',
              }}
              onPointerUp={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
            />,
            document.body,
          )
        : null}
    </>
  )

  return { open, isOpen: !!preview, node }
}
