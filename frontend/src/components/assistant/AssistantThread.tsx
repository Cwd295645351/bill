import { useEffect, useRef, useState } from 'react'
import { Button, Input } from 'antd'
import { ASSISTANT_CUSTOM_ID, ASSISTANT_RENDER_OPTIONS, MarkdownRender } from './assistant-markdown'

type ChatLike = {
  messages: any[]
  status?: string
  error?: Error
}

type Props = {
  chat: ChatLike
  loading?: boolean
  onSend: (text: string) => void
  onStop: () => void
  onRetry: () => void
}

function textOf(m: any) {
  const parts = Array.isArray(m.parts) ? m.parts : []
  return parts.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('')
}

export function AssistantThread({ chat, loading, onSend, onStop, onRetry }: Props) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const busy = chat.status === 'submitted' || chat.status === 'streaming'
  const messages = chat.messages || []
  const last = messages[messages.length - 1]
  const statusLabel = busy ? '正在查询…' : chat.status === 'error' ? '出错了，可重试' : ''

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
            <p className="welcome-title">{loading ? '正在载入…' : '账本助手'}</p>
            <p className="welcome-text">{loading ? '正在载入这段对话' : '想查本账本的花销、预算或年度数据，直接问我。'}</p>
          </div>
        ) : null}
        {messages.map((m) => {
          const body = textOf(m)
          return (
            <div key={m.id} className={`bubble ${m.role}`}>
              {m.role === 'user' ? (
                <div className="bubble-body user-body">{body}</div>
              ) : (
                <div className="bubble-body assistant-body">
                  {body ? (
                    <MarkdownRender content={body} customId={ASSISTANT_CUSTOM_ID} {...ASSISTANT_RENDER_OPTIONS} />
                  ) : null}
                </div>
              )}
            </div>
          )
        })}
        {statusLabel ? <div className="status-line">{statusLabel}</div> : null}
        {chat.error ? (
          <div className="error-line">
            <span>{chat.error.message || '请求失败'}</span>
            <button type="button" className="retry-btn" onClick={onRetry}>
              重试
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
            placeholder="例如：这个月花了多少？预算还剩多少？"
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
            停止
          </Button>
        ) : (
          <Button className="composer-action" type="primary" disabled={!draft.trim()} htmlType="submit">
            发送
          </Button>
        )}
      </form>
    </div>
  )
}
