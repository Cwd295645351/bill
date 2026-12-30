import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Input } from 'antd'
import { ASSISTANT_CUSTOM_ID, ASSISTANT_RENDER_OPTIONS, MarkdownRender } from './assistant-markdown'
import { AssistantCitations, citationsFromMessage } from './assistant-citations'

type ChatLike = {
  messages: any[]
  status?: string
  error?: Error
}

type QuotaInfo = { remaining: number; limit: number } | null

type Props = {
  chat: ChatLike
  loading?: boolean
  quota?: QuotaInfo
  onSend: (text: string) => void
  onStop: () => void
  onRetry: () => void
}


function textOf(m: any) {
  const parts = Array.isArray(m.parts) ? m.parts : []
  return parts.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('')
}

export function AssistantThread({ chat, loading, quota, onSend, onStop, onRetry }: Props) {
  const { t } = useTranslation('assistant')
    const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const busy = chat.status === 'submitted' || chat.status === 'streaming'
  const messages = chat.messages || []
  const last = messages[messages.length - 1]
  const statusLabel = busy ? t('thread.statusBusy') : chat.status === 'error' ? t('thread.statusError') : ''

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, statusLabel, last ? textOf(last) : ''])

  function submit() {
    const text = draft.trim()
    if (!text || busy) return
    setDraft('')
    onSend(text)
  }

  return (
    <div className="assistant-thread">
      <div ref={scrollRef} className="thread-scroll">
        {!messages.length ? (
          <div className="welcome">
            <p className="welcome-title">{loading ? t('thread.loadingTitle') : t('title')}</p>
            <p className="welcome-text">{loading ? t('thread.loadingText') : t('thread.welcomeText')}</p>
            {quota ? (
              <p className="welcome-quota">{t('quotaRemaining', { remaining: quota.remaining, limit: quota.limit })}</p>
            ) : null}
            {!loading ? (
              <div className="assistant-samples">
                {(t('thread.starters', { returnObjects: true }) as string[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="assistant-sample-btn"
                    disabled={busy}
                    onClick={() => onSend(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {messages.map((m) => {
          const body = textOf(m)
          const citations = m.role === 'assistant' ? citationsFromMessage(m) : null
          return (
            <div key={m.id} className={`bubble ${m.role}`}>
              {m.role === 'user' ? (
                <div className="bubble-body user-body">{body}</div>
              ) : (
                <div className="bubble-body assistant-body">
                  {body ? (
                    <MarkdownRender content={body} customId={ASSISTANT_CUSTOM_ID} {...ASSISTANT_RENDER_OPTIONS} />
                  ) : null}
                  <AssistantCitations citations={citations} />
                </div>
              )}
            </div>
          )
        })}
        {statusLabel ? <div className="status-line">{statusLabel}</div> : null}
        {chat.error ? (
          <div className="error-line">
            <span>{chat.error.message || t('thread.requestFailed')}</span>
            <button type="button" className="retry-btn" onClick={onRetry}>
              {t('thread.retry')}
            </button>
          </div>
        ) : null}
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="composer-field">
          <Input.TextArea
            value={draft}
            rows={2}
            maxLength={2000}
            placeholder={t('thread.inputPlaceholder')}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value.slice(0, 2000))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
          />
          <span className="word-limit">{[...draft].length} / 2000</span>
        </div>
        {busy ? (
          <Button className="composer-action stop-btn" htmlType="button" onClick={onStop}>
            <span className="stop-icon" aria-hidden />
            {t('thread.stop')}
          </Button>
        ) : (
          <Button className="composer-action" type="primary" disabled={!draft.trim()} htmlType="submit">
            {t('thread.send')}
          </Button>
        )}
      </form>
    </div>
  )
}
