import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchCaptcha } from '@/api/common'

export type SliderCaptchaHandle = { reload: () => void }

type Props = {
  onUpdate: (payload: { captchaId: string; captchaX: number; ready: boolean }) => void
}

const SliderCaptcha = forwardRef<SliderCaptchaHandle, Props>(function SliderCaptcha({ onUpdate }, ref) {
  const { t } = useTranslation('common')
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
  draggingRef.current = dragging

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
    try {
      const res = await fetchCaptcha()
      if (res.retCode !== 0 || !res.data) {
        setError(res.message || t('captcha.fetchFailed'))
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
    } catch {
      setError(t('captcha.fetchFailed'))
    }
  }, [emitState])

  useImperativeHandle(ref, () => ({ reload }), [reload])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    function onMove(e: MouseEvent | TouchEvent) {
      if (!draggingRef.current) return
      if ('touches' in e) e.preventDefault()
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX
      const next = Math.min(maxSlide(), Math.max(0, startSlideX.current + (clientX - startClientX.current)))
      slideXRef.current = next
      setSlideX(next)
    }
    function onEnd() {
      if (!draggingRef.current) return
      draggingRef.current = false
      setDragging(false)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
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
    if (!dragging) return
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onEnd)
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onEnd)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
    }
  }, [dragging, emitState])

  function onStart(e: React.MouseEvent | React.TouchEvent) {
    if (!captchaId) return
    if ('touches' in e) e.preventDefault()
    draggingRef.current = true
    setDragging(true)
    setReady(false)
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX
    startClientX.current = clientX
    startSlideX.current = slideX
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
              style={{
                transform: `translateX(${slideX}px)`,
                top: y,
                width: puzzleSize,
                height: puzzleSize,
              }}
            />
          ) : null}
          <button type="button" className="sc__refresh" onClick={() => void reload()}>
            ↻
          </button>
        </div>
        <div className="sc__track" onTouchStart={onStart} onMouseDown={onStart}>
          <div className="sc__fill" style={{ width: slideX + puzzleSize / 2 }} />
          <div
            className={`sc__knob${ready ? ' ok' : ''}${error && !ready ? ' fail' : ''}`}
            style={{ transform: `translateX(${slideX}px)` }}
          >
            <span className="sc__knob-ico" aria-hidden="true">
              {ready ? '✓' : '→'}
            </span>
          </div>
          {!dragging && slideX < 4 ? <span className="sc__hint">{t('captcha.dragHint')}</span> : null}
        </div>
      </div>
      {error ? <p className="sc__error">{error}</p> : null}
      <style>{`
        .sc { margin: 16px; }
        .sc__panel { user-select: none; margin: 0 auto; }
        .sc__bg { position: relative; overflow: hidden; border-radius: 8px; background: #f2f3f5; }
        .sc__bg-img { width: 100%; height: 100%; display: block; }
        .sc__puzzle { position: absolute; left: 0; pointer-events: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
        .sc__refresh { position: absolute; top: 6px; right: 6px; border: 0; width: 28px; height: 28px; border-radius: 50%; background: rgba(0,0,0,.45); color: #fff; }
        .sc__track { position: relative; margin-top: 10px; height: 40px; border-radius: 20px; background: #f2f3f5; border: 1px solid #ebedf0; overflow: hidden; touch-action: none; }
        .sc__fill { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(31, 111, 91, 0.18); }
        .sc__knob { position: absolute; top: 2px; left: 0; width: 36px; height: 36px; border-radius: 50%; background: #1f6f5b; color: #fff; display: flex; align-items: center; justify-content: center; box-sizing: border-box; padding: 0; margin: 0; line-height: 0; font-size: 0; overflow: hidden; }
        .sc__knob-ico { width: 100%; height: 100%; font-size: 20px; font-weight: 700; line-height: 31px; text-align: center; }
        .sc__knob.ok { background: #1f7a4d; }
        .sc__knob.fail { background: #c2413a; }
        .sc__hint { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #969799; font-size: 13px; pointer-events: none; }
        .sc__error { margin: 8px 0 0; color: #c2413a; font-size: 12px; }
      `}</style>
    </div>
  )
})

export default SliderCaptcha
