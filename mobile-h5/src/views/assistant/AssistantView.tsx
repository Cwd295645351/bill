import { useTranslation } from 'react-i18next'
import { useEffect, useState, type CSSProperties } from 'react'
import { useNavigate, useParams } from 'react-router'
import { NavBar } from 'antd-mobile'
import 'markstream-react/index.css'
import '@/styles/assistant.css'
import { getQuota } from '@/api/assistant'
import { useAssistantChat } from '@/components/assistant/use-assistant-chat'
import { AssistantThread } from '@/components/assistant/AssistantThread'
import { AssistantHistoryDrawer } from '@/components/assistant/AssistantHistoryDrawer'
import { AssistantPrefs } from '@/components/assistant/AssistantPrefs'

export default function AssistantView() {
  const { t } = useTranslation('assistant')
  const navigate = useNavigate()
  const { id } = useParams()
  const billId = String(id || '')

  const assistant = useAssistantChat(billId)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null)
  const [viewportStyle, setViewportStyle] = useState<CSSProperties | undefined>(undefined)
  const chatStatus = assistant.chat.status

  useEffect(() => {
    if (!billId) return
    void getQuota({ billId }).then((res) => {
      if (res.retCode === 0 && res.data) setQuota({ remaining: res.data.remaining, limit: res.data.limit })
    })
  }, [billId, chatStatus])

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return

    const syncViewport = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      setViewportStyle({
        height: `${Math.round(vv.height)}px`,
        ['--assistant-kb' as string]: `${Math.round(kb)}px`,
      })
    }

    syncViewport()
    vv.addEventListener('resize', syncViewport)
    vv.addEventListener('scroll', syncViewport)
    return () => {
      vv.removeEventListener('resize', syncViewport)
      vv.removeEventListener('scroll', syncViewport)
    }
  }, [])

  function goBack() {
    const idx = (window.history.state as { idx?: number } | null)?.idx
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1)
    } else if (billId) {
      navigate(`/bill/${billId}`, { replace: true })
    } else {
      navigate('/bills', { replace: true })
    }
  }

  const hasOtherStreaming = assistant.streamingIds.some((sid) => sid !== assistant.sessionId)

  return (
    <div className="assistant-page" style={viewportStyle}>
      <NavBar
        className="assistant-navbar"
        onBack={goBack}
        right={
          <div className="assistant-nav-actions">
            <button
              type="button"
              className="assistant-nav-btn"
              disabled={Boolean(assistant.accessError)}
              onClick={() => {
                if (assistant.accessError) return
                setHistoryOpen(true)
                void assistant.refreshHistory()
              }}
            >
              {t('history')}
              {hasOtherStreaming ? <span className="assistant-nav-dot" aria-label={t('otherStreamingAria')} /> : null}
            </button>
            <button
              type="button"
              className="assistant-nav-btn"
              disabled={Boolean(assistant.accessError)}
              onClick={() => {
                if (assistant.accessError) return
                setPrefsOpen(true)
                void assistant.loadPrefs()
              }}
            >
              {t('prefs')}
            </button>
          </div>
        }
      >
        <div className="assistant-nav-title">
          <span className="assistant-nav-title-main">{t('title')}</span>
          <span className="assistant-nav-title-sub">{assistant.sessionTitle}</span>
        </div>
      </NavBar>

      <AssistantThread
        chat={assistant.chat}
        loading={assistant.viewLoading || assistant.historyLoading}
        quota={quota}
        accessError={assistant.accessError}
        onSend={assistant.send}
        onStop={assistant.stop}
        onRetry={assistant.retry}
      />

      <AssistantHistoryDrawer
        visible={historyOpen}
        groups={assistant.groups}
        activeId={assistant.sessionId}
        loading={assistant.historyLoading}
        streamingIds={assistant.streamingIds}
        onClose={() => setHistoryOpen(false)}
        onNew={assistant.startNew}
        onSelect={(sid) => void assistant.switchSession(sid)}
        onRemove={assistant.remove}
      />

      <AssistantPrefs
        visible={prefsOpen}
        preferences={assistant.prefs}
        onClose={() => setPrefsOpen(false)}
        onSave={assistant.savePrefs}
        onClear={assistant.clearPrefs}
      />
    </div>
  )
}
