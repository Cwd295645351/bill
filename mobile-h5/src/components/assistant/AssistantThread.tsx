import { useEffect, useRef, useState } from 'react'
import { Button, TextArea, Toast } from 'antd-mobile'
import type { UIMessage } from 'ai'
import { AssistantMarkdown } from './assistant-markdown'
import { AssistantCitations, citationsFromMessage } from './assistant-citations'

type ChatLike = {
  messages: UIMessage[]
  status?: string
  error?: Error
}

type QuotaInfo = { remaining: number; limit: number } | null

type Props = {
  chat: ChatLike
  loading?: boolean
  quota?: QuotaInfo
  /** 非成员或账本不存在时的服务端提示，有值时不展示示例问题与输入 */
  accessError?: string
  onSend: (text: string) => Promise<boolean>
  onStop: () => void
  onRetry: () => void
}

const SAMPLE_QUESTIONS = [
  '这个月花了多少',
  '本月餐饮支出明细',
  '今年预算还剩多少',
  '这个月谁该转给谁',
]

const MAX_CHARS = 2000
const COUNTER_THRESHOLD = 1800

function textOf(m: UIMessage) {
  const parts = Array.isArray(m.parts) ? m.parts : []
  return parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('')
}

export function AssistantThread({ chat, loading, quota, accessError, onSend, onStop, onRetry }: Props) {
  const [draft, setDraft] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)

  const busy = chat.status === 'submitted' || chat.status === 'streaming'
  const messages = chat.messages || []
  const last = messages[messages.length - 1]
  const lastText = last ? textOf(last) : ''
  const statusLabel = busy ? '正在查询…' : ''
  const charCount = [...draft].length
  const showCounter = charCount >= COUNTER_THRESHOLD

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottomRef.current) return
    el.scrollTop = el.scrollHeight
  }, [messages.length, statusLabel, lastText, chat.error])

  function handleScroll() {
    const el = scrollRef.current
    if (!el) return
    const gap = el.scrollHeight - el.scrollTop - el.clientHeight
    stickToBottomRef.current = gap < 48
  }

  async function triggerSend(raw: string, clearDraft: boolean) {
    const text = raw.trim()
    if (!text || submitting || loading || accessError) return
    if (busy) {
      Toast.show({ content: '本轮回答还在进行，请稍候' })
      return
    }
    if ([...text].length > MAX_CHARS) {
      Toast.show({ content: '问题不能超过 2000 字' })
      return
    }
    stickToBottomRef.current = true
    setSubmitting(true)
    try {
      const ok = await onSend(text)
      if (ok && clearDraft) {
        setDraft('')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="assistant-thread">
      <div ref={scrollRef} className="assistant-scroll" onScroll={handleScroll}>
        {accessError ? (
          <div className="assistant-welcome">
            <p className="assistant-welcome-title">账本助手</p>
            <div className="assistant-error-line">
              <span className="assistant-error-msg">{accessError}</span>
            </div>
          </div>
        ) : !messages.length ? (
          <div className="assistant-welcome">
            <p className="assistant-welcome-title">{loading ? '正在载入…' : '账本助手'}</p>
            <p className="assistant-welcome-text">
              {loading
                ? '正在载入这段对话'
                : '想查本账本的花销、预算或年度数据，直接问我。助手只读，不会改账。'}
            </p>
            {quota ? (
              <p className="assistant-welcome-quota">今日还剩 {quota.remaining} / {quota.limit} 次</p>
            ) : null}
            {!loading ? (
              <div className="assistant-samples">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="assistant-sample-btn"
                    disabled={busy || submitting}
                    onClick={() => void triggerSend(q, false)}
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
            <div key={m.id} className={`assistant-bubble ${m.role}`}>
              {m.role === 'user' ? (
                <div className="assistant-bubble-body assistant-user-body">{body}</div>
              ) : (
                <div className="assistant-bubble-body assistant-ai-body">
                  {body ? (
                    <AssistantMarkdown content={body} />
                  ) : null}
                  <AssistantCitations citations={citations} />
                </div>
              )}
            </div>
          )
        })}

        {statusLabel ? <div className="assistant-status-line">{statusLabel}</div> : null}

        {chat.error ? (
          <div className="assistant-error-line">
            <span className="assistant-error-msg">{chat.error.message || '请求失败'}</span>
            <button type="button" className="assistant-retry-btn" onClick={onRetry}>
              重试
            </button>
          </div>
        ) : null}
      </div>

      <div className="assistant-composer">
        <div className="assistant-composer-field">
          <TextArea
            value={draft}
            rows={1}
            autoSize={{ minRows: 1, maxRows: 4 }}
            placeholder="例如：这个月花了多少？预算还剩多少？"
            disabled={busy || submitting || loading || Boolean(accessError)}
            onChange={(val) => setDraft(val)}
          />
          {showCounter ? (
            <span className={`assistant-word-limit ${charCount > MAX_CHARS ? 'over' : ''}`}>
              {charCount} / {MAX_CHARS}
            </span>
          ) : null}
        </div>
        {busy ? (
          <Button className="assistant-action-btn assistant-stop-btn" size="small" onClick={onStop}>
            停止
          </Button>
        ) : (
          <Button
            className="assistant-action-btn"
            color="primary"
            size="small"
            disabled={!draft.trim() || submitting || loading || Boolean(accessError)}
            onClick={() => void triggerSend(draft, true)}
          >
            发送
          </Button>
        )}
      </div>
    </div>
  )
}
