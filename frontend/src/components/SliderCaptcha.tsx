import { useTranslation } from 'react-i18next'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { fetchCaptcha } from '@/api/common'

export type SliderCaptchaHandle = { reload: () => void }

type Props = {
  onUpdate: (payload: { captchaId: string; captchaX: number; ready: boolean }) => void
}

/** 拼图滑块，对照现网 SliderCaptcha.vue */
const SliderCaptcha = forwardRef<SliderCaptchaHandle, Props>(function SliderCaptcha({ onUpdate }, ref) {
  const { t } = useTranslation('auth')
  const [captchaId, setCaptchaId] = useState('')
  const [backgroundImage, setBackgroundImage] = useState('')
  const [puzzleImage, setPuzzleImage] = useState('')
  const [y, setY] = useState(40)
  const [width, setWidth] = useState(300)
  const [height, setHeight] = useState(150)
  const [puzzleSize, setPuzzleSize] = useState(42)
  const [slideX, setSlideX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  const panelRef = useRef<HTMLDivElement | null>(null)
  const startClientX = useRef(0)
  const startSlideX = useRef(0)
  const slideXRef = useRef(0)
  const draggingRef = useRef(false)
  const widthRef = useRef(width)
  const puzzleSizeRef = useRef(puzzleSize)
  const captchaIdRef = useRef(captchaId)
  const onUpdateRef = useRef(onUpdate)

  widthRef.current = width
  puzzleSizeRef.current = puzzleSize
  captchaIdRef.current = captchaId
  onUpdateRef.current = onUpdate
  slideXRef.current = slideX

  const maxSlide = () => {
    const logical = widthRef.current
    const rendered = panelRef.current?.getBoundingClientRect().width || logical
    return Math.max(0, rendered - puzzleSizeRef.current)
  }

  const emitState = useCallback((isReady: boolean, id: string, x: number) => {
    const logical = widthRef.current || 300
    const rendered = panelRef.current?.getBoundingClientRect().width || logical
    const captchaX = rendered > 0 ? Math.round((x * logical) / rendered) : Math.round(x)
    onUpdateRef.current({ captchaId: id, captchaX, ready: isReady })
  }, [])

  const reload = useCallback(async () => {
    setError('')
    setReady(false)
    setSlideX(0)
    emitState(false, '', 0)
    const res = await fetchCaptcha()
    if (res.retCode !== 0 || !res.data) {
      setError(res.message || t('captcha.loadFailed'))
      return
    }
    const d = res.data
    setCaptchaId(d.captchaId)
    setBackgroundImage(d.backgroundImage)
    setPuzzleImage(d.puzzleImage)
    setY(d.y)
    setWidth(d.width)
    setHeight(d.height)
    setPuzzleSize(d.puzzleSize)
  }, [emitState])

  useImperativeHandle(ref, () => ({ reload }), [reload])

  useEffect(() => {
    void reload()
  }, [reload])

  function finishDrag() {
    if (!draggingRef.current) return
    draggingRef.current = false
    setDragging(false)
    if (slideXRef.current < 8) {
      setReady(false)
      setError(t('captcha.dragRequired'))
      emitState(false, captchaIdRef.current, slideXRef.current)
      return
    }
    setReady(true)
    setError('')
    emitState(true, captchaIdRef.current, slideXRef.current)
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!captchaId) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    draggingRef.current = true
    setDragging(true)
    setReady(false)
    startClientX.current = e.clientX
    startSlideX.current = slideX
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return
    const next = Math.min(maxSlide(), Math.max(0, startSlideX.current + (e.clientX - startClientX.current)))
    slideXRef.current = next
    setSlideX(next)
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    finishDrag()
  }

  return (
    <div className="sc">
      <div ref={panelRef} className="sc__panel" style={{ width, maxWidth: '100%' }}>
        <div className="sc__bg" style={{ height }}>
          {backgroundImage ? <img className="sc__bg-img" src={backgroundImage} alt="" /> : null}
          {puzzleImage ? (
            <img
              className="sc__puzzle"
              src={puzzleImage}
              alt=""
              style={{ transform: `translateX(${slideX}px)`, top: y, width: puzzleSize, height: puzzleSize }}
            />
          ) : null}
          <button type="button" className="sc__refresh" onClick={() => void reload()} title={t('captcha.refresh')}>
            ↻
          </button>
        </div>
        <div
          className="sc__track"
          role="slider"
          aria-label={t('captcha.trackAria')}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, width - puzzleSize)}
          aria-valuenow={slideX}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="sc__fill" style={{ width: slideX + puzzleSize / 2 }} />
          <div className={`sc__knob${ready ? ' ok' : ''}${error && !ready ? ' fail' : ''}`} style={{ transform: `translateX(${slideX}px)` }}>
            {ready ? '✓' : '→'}
          </div>
          {!dragging && slideX < 4 ? <span className="sc__hint">{t('captcha.hint')}</span> : null}
        </div>
      </div>
      {error ? <p className="sc__error">{error}</p> : null}
      <style>{`
        .sc { margin: 8px 0; }
        .sc__panel { user-select: none; margin: 0 auto; }
        .sc__bg { position: relative; overflow: hidden; border-radius: 8px; background: #f2f3f5; }
        .sc__bg-img { width: 100%; height: 100%; display: block; }
        .sc__puzzle { position: absolute; left: 0; pointer-events: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
        .sc__refresh { position: absolute; top: 6px; right: 6px; border: 0; width: 28px; height: 28px; border-radius: 50%; background: rgba(0,0,0,.45); color: #fff; cursor: pointer; }
        .sc__track { position: relative; margin-top: 10px; height: 40px; border-radius: 20px; background: #f2f3f5; border: 1px solid #ebedf0; overflow: hidden; touch-action: none; }
        .sc__fill { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(31, 111, 91, 0.18); }
        .sc__knob { position: absolute; top: 2px; left: 0; width: 36px; height: 36px; border-radius: 50%; background: #1f6f5b; color: #fff; display: flex; align-items: center; justify-content: center; cursor: grab; touch-action: none; }
        .sc__knob.ok { background: #1f7a4d; }
        .sc__knob.fail { background: #c2413a; }
        .sc__hint { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #969799; font-size: 13px; pointer-events: none; }
        .sc__error { margin: 8px 0 0; color: #c2413a; font-size: 12px; }
      `}</style>
    </div>
  )
})

export default SliderCaptcha
