import { useParams } from '@tanstack/react-router'
import { Button } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getQuota } from '@/api/assistant'
import { AssistantHistory } from './AssistantHistory'
import { AssistantPrefs } from './AssistantPrefs'
import { AssistantThread } from './AssistantThread'
import { useAssistantChat } from './use-assistant-chat'

/** 仅账本子路由显示 */
export function AssistantFab() {
  const { t } = useTranslation('assistant')
  const params = useParams({ strict: false }) as { billId?: string }
  const billId = params.billId || ''
  const [open, setOpen] = useState(false)
  const [showPrefs, setShowPrefs] = useState(false)
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null)
  const assistant = useAssistantChat(billId)
  const chatStatus = assistant.chat.status

  useEffect(() => {
    if (open && billId) {
      void assistant.refreshHistory()
      void assistant.loadPrefs()
      void getQuota({ billId }).then((res) => {
        if (res.retCode === 0 && res.data) setQuota({ remaining: res.data.remaining, limit: res.data.limit })
      })
    }
  }, [open, billId, chatStatus])

  if (!billId) return null

  return (
    <div className="assistant-root">
      {open ? (
        <div className="assistant-panel" role="dialog" aria-label={t('title')}>
          <header className="panel-header">
            <div className="header-main">
              <span className="brand">{t('title')}</span>
              <span className="session-name" title={assistant.sessionTitle}>
                {assistant.sessionTitle}
              </span>
              {quota ? (
                <span className="quota-chip">{t('quotaRemaining', { remaining: quota.remaining, limit: quota.limit })}</span>
              ) : null}
            </div>
            <div className="header-actions">
              <Button type="text" size="small" onClick={() => setShowPrefs((v) => !v)}>
                {showPrefs ? t('tabChat') : t('tabPrefs')}
              </Button>
              <Button type="text" size="small" onClick={() => setOpen(false)}>
                {t('collapse')}
              </Button>
            </div>
          </header>
          <div className="panel-body">
            <AssistantHistory
              groups={assistant.groups}
              currentId={assistant.sessionId}
              streamingIds={assistant.streamingIds}
              loading={assistant.historyLoading}
              onNew={() => assistant.startNew()}
              onSelect={(id) => void assistant.switchSession(id)}
              onRemove={(id) => void assistant.remove(id)}
            />
            <div className="panel-main">
              {showPrefs ? (
                <AssistantPrefs
                  preferences={assistant.prefs}
                  onSave={(p) => {
                    void assistant.savePrefs(p).then((ok) => {
                      if (ok) setShowPrefs(false)
                    })
                  }}
                  onClear={() => void assistant.clearPrefs()}
                />
              ) : (
                <AssistantThread
                  chat={assistant.chat}
                  loading={assistant.viewLoading}
                  quota={quota}
                  onSend={(t) => void assistant.send(t)}
                  onStop={() => void assistant.stop()}
                  onRetry={() => void assistant.retry()}
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
      <button
        type="button"
        className={`assistant-fab${open ? ' open' : ''}`}
        aria-label={t('openAria')}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="fab-label">{open ? t('collapse') : t('fabAsk')}</span>
      </button>
    </div>
  )
}
