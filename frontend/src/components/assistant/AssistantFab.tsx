import { useParams } from '@tanstack/react-router'
import { Button } from 'antd'
import { useEffect, useState } from 'react'
import { AssistantHistory } from './AssistantHistory'
import { AssistantPrefs } from './AssistantPrefs'
import { AssistantThread } from './AssistantThread'
import { useAssistantChat } from './use-assistant-chat'

/** 仅账本子路由显示 */
export function AssistantFab() {
  const params = useParams({ strict: false }) as { billId?: string }
  const billId = params.billId || ''
  const [open, setOpen] = useState(false)
  const [showPrefs, setShowPrefs] = useState(false)
  const assistant = useAssistantChat(billId)

  useEffect(() => {
    if (open && billId) {
      void assistant.refreshHistory()
      void assistant.loadPrefs()
    }
  }, [open, billId])

  if (!billId) return null

  return (
    <div className="assistant-root">
      {open ? (
        <div className="assistant-panel" role="dialog" aria-label="账本助手">
          <header className="panel-header">
            <div className="header-main">
              <span className="brand">账本助手</span>
              <span className="session-name" title={assistant.sessionTitle}>
                {assistant.sessionTitle}
              </span>
            </div>
            <div className="header-actions">
              <Button type="text" size="small" onClick={() => setShowPrefs((v) => !v)}>
                {showPrefs ? '对话' : '偏好'}
              </Button>
              <Button type="text" size="small" onClick={() => setOpen(false)}>
                收起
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
        aria-label="打开账本助手"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="fab-label">{open ? '收起' : '问'}</span>
      </button>
    </div>
  )
}
