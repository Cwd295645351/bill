import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { Button, Dialog, Popup } from 'antd-mobile'
import type { SessionGroup, SessionSummary } from '@/api/assistant'

type Props = {
  visible: boolean
  groups: SessionGroup[]
  activeId: string
  loading?: boolean
  streamingIds?: string[]
  onClose: () => void
  onNew: () => void
  onSelect: (id: string) => void
  onRemove: (id: string) => Promise<void> | void
}

type FloatingMenu = {
  session: SessionSummary
  top: number
  left: number
}

const LONG_PRESS_MS = 500
const MOVE_CANCEL_PX = 10
const MENU_WIDTH = 132
const MENU_HEIGHT = 48

export function AssistantHistoryDrawer({
  visible,
  groups,
  activeId,
  loading,
  streamingIds = [],
  onClose,
  onNew,
  onSelect,
  onRemove,
}: Props) {
  const { t } = useTranslation('assistant')
  const [menu, setMenu] = useState<FloatingMenu | null>(null)
  const timerRef = useRef<number | null>(null)
  const startPosRef = useRef<{ x: number; y: number } | null>(null)
  const longPressedRef = useRef(false)
  /**
   * 长按弹出菜单后，手指抬起会在遮罩上补发 mousedown/mouseup/click（触点落在刚出现的遮罩上），
   * 必须忽略这次「抬手点击」，否则菜单刚弹出就被收起。手指仍按住期间一直抑制，抬起后再保留一小段时间。
   */
  const suppressOutsideRef = useRef(false)
  const suppressTimerRef = useRef<number | null>(null)

  function clearSuppressTimer() {
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current)
      suppressTimerRef.current = null
    }
  }

  function armOutsideSuppress() {
    clearSuppressTimer()
    suppressOutsideRef.current = true
  }

  function releaseOutsideSuppressSoon() {
    if (!suppressOutsideRef.current) return
    clearSuppressTimer()
    suppressTimerRef.current = window.setTimeout(() => {
      suppressTimerRef.current = null
      suppressOutsideRef.current = false
    }, 400)
  }

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    startPosRef.current = null
  }

  useEffect(() => {
    if (!visible) {
      clearTimer()
      setMenu(null)
    }
    return () => {
      clearTimer()
      clearSuppressTimer()
    }
  }, [visible])

  function openAnchoredMenu(session: SessionSummary, el: HTMLElement) {
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const left = Math.max(12, Math.min(rect.right - MENU_WIDTH, vw - MENU_WIDTH - 12))
    const flipUp = rect.bottom + MENU_HEIGHT + 12 > vh
    const top = flipUp ? Math.max(12, rect.top - MENU_HEIGHT - 4) : rect.bottom + 4
    setMenu({ session, top, left })
  }

  function startLongPress(session: SessionSummary, x: number, y: number, el: HTMLElement) {
    clearTimer()
    longPressedRef.current = false
    startPosRef.current = { x, y }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      longPressedRef.current = true
      armOutsideSuppress()
      openAnchoredMenu(session, el)
    }, LONG_PRESS_MS)
  }

  function checkMoveCancel(x: number, y: number) {
    const start = startPosRef.current
    if (!start) return
    const dx = x - start.x
    const dy = y - start.y
    if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
      clearTimer()
    }
  }

  function handleRowClick(id: string) {
    if (longPressedRef.current) {
      longPressedRef.current = false
      return
    }
    if (menu) {
      setMenu(null)
      return
    }
    onSelect(id)
    onClose()
  }

  async function handleDeleteClick() {
    const target = menu?.session
    setMenu(null)
    if (!target) return
    const confirmed = await Dialog.confirm({
      title: t('deleteConfirmTitle'),
      content: t('deleteConfirmContent'),
      confirmText: t('common:delete'),
      cancelText: t('common:cancel'),
    })
    if (confirmed) {
      await onRemove(target.id)
    }
  }

  return (
    <Popup
      visible={visible}
      position="left"
      onMaskClick={() => {
        setMenu(null)
        onClose()
      }}
      bodyStyle={{ width: '80vw', maxWidth: '320px', height: '100%' }}
    >
      <div className="assistant-drawer">
        <div className="assistant-drawer-head">
          <Button
            block
            color="primary"
            fill="outline"
            size="small"
            onClick={() => {
              setMenu(null)
              onNew()
              onClose()
            }}
          >
            {t('startNewChat')}
          </Button>
        </div>

        <div
          className="assistant-drawer-list"
          onScroll={() => {
            clearTimer()
            if (menu) setMenu(null)
          }}
        >
          {!groups.length && !loading ? <div className="assistant-drawer-empty">{t('noHistory')}</div> : null}

          {groups.map((g) => (
            <div key={g.groupKey || g.label} className="assistant-drawer-group">
              <div className="assistant-drawer-group-label">{g.groupKey ? t(`groups.${g.groupKey}`) : g.label}</div>
              {g.sessions.map((s) => {
                const isActive = s.id === activeId
                const isStreaming = streamingIds.includes(s.id)
                const isMenuTarget = menu?.session.id === s.id
                return (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    className={`assistant-drawer-row ${isActive ? 'active' : ''} ${isMenuTarget ? 'menu-target' : ''}`}
                    onContextMenu={(e) => e.preventDefault()}
                    onTouchStart={(e) => {
                      const t = e.touches[0]
                      if (t) startLongPress(s, t.clientX, t.clientY, e.currentTarget)
                    }}
                    onTouchMove={(e) => {
                      const t = e.touches[0]
                      if (t) checkMoveCancel(t.clientX, t.clientY)
                    }}
                    onTouchEnd={() => {
                      clearTimer()
                      releaseOutsideSuppressSoon()
                    }}
                    onTouchCancel={() => {
                      clearTimer()
                      releaseOutsideSuppressSoon()
                    }}
                    onMouseDown={(e) => {
                      if (e.button === 0) startLongPress(s, e.clientX, e.clientY, e.currentTarget)
                    }}
                    onMouseMove={(e) => checkMoveCancel(e.clientX, e.clientY)}
                    onMouseUp={() => {
                      clearTimer()
                      releaseOutsideSuppressSoon()
                    }}
                    onMouseLeave={clearTimer}
                    onClick={() => handleRowClick(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleRowClick(s.id)
                      }
                    }}
                  >
                    <span className="assistant-drawer-row-title">{s.title}</span>
                    {isStreaming ? <span className="assistant-pulse-dot" aria-label={t('streamingAria')} /> : null}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        {menu ? (
          <>
            <div
              className="assistant-float-backdrop"
              onClick={() => {
                if (suppressOutsideRef.current) return
                setMenu(null)
              }}
              onTouchStart={() => {
                if (suppressOutsideRef.current) return
                setMenu(null)
              }}
            />
            <div
              className="assistant-float-menu"
              style={{ top: menu.top, left: menu.left, width: MENU_WIDTH }}
              role="menu"
            >
              <button
                type="button"
                className="assistant-float-menu-delete"
                role="menuitem"
                onClick={() => void handleDeleteClick()}
              >
                {t('common:delete')}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </Popup>
  )
}
