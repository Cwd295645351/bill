import { useEffect, useState } from 'react'
import { Button, Popup, Selector, TextArea, Toast } from 'antd-mobile'
import type { ChatPreferences } from '@/api/assistant'

type Props = {
  visible: boolean
  preferences: ChatPreferences
  onClose: () => void
  onSave: (p: ChatPreferences) => Promise<boolean>
  onClear: () => Promise<void>
}

const STYLE_OPTIONS: { label: string; value: ChatPreferences['answerStyle'] }[] = [
  { label: '简洁', value: 'concise' },
  { label: '详细', value: 'detailed' },
]

const FOCUS_OPTIONS: { label: string; value: ChatPreferences['amountFocus'] }[] = [
  { label: '总消费', value: 'consumption' },
  { label: '总支出', value: 'expense' },
]

export function AssistantPrefs({ visible, preferences, onClose, onSave, onClear }: Props) {
  const [answerStyle, setAnswerStyle] = useState<ChatPreferences['answerStyle']>(preferences.answerStyle)
  const [amountFocus, setAmountFocus] = useState<ChatPreferences['amountFocus']>(preferences.amountFocus)
  const [note, setNote] = useState(preferences.note || '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (visible) {
      setAnswerStyle(preferences.answerStyle)
      setAmountFocus(preferences.amountFocus)
      setNote(preferences.note || '')
    }
  }, [visible, preferences.answerStyle, preferences.amountFocus, preferences.note])

  async function handleSave() {
    const trimmed = note.trim()
    if ([...trimmed].length > 100) {
      Toast.show({ content: '备注不能超过 100 字' })
      return
    }
    setSaving(true)
    try {
      const ok = await onSave({
        answerStyle,
        amountFocus,
        note: trimmed || null,
      })
      if (ok) onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleClear() {
    setSaving(true)
    try {
      await onClear()
      setAnswerStyle('concise')
      setAmountFocus('consumption')
      setNote('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Popup
      visible={visible}
      position="bottom"
      onMaskClick={onClose}
      bodyStyle={{ borderTopLeftRadius: 16, borderTopRightRadius: 16 }}
    >
      <div className="assistant-prefs">
        <div className="assistant-prefs-head">
          <span className="assistant-prefs-title">回答偏好</span>
          <button type="button" className="assistant-prefs-close" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="assistant-prefs-section">
          <div className="assistant-prefs-label">风格</div>
          <Selector
            options={STYLE_OPTIONS}
            value={[answerStyle]}
            onChange={(arr) => {
              if (arr[0]) setAnswerStyle(arr[0])
            }}
          />
        </div>

        <div className="assistant-prefs-section">
          <div className="assistant-prefs-label">金额侧重点</div>
          <Selector
            options={FOCUS_OPTIONS}
            value={[amountFocus]}
            onChange={(arr) => {
              if (arr[0]) setAmountFocus(arr[0])
            }}
          />
        </div>

        <div className="assistant-prefs-section">
          <div className="assistant-prefs-label">备注（可选，最多 100 字）</div>
          <div className="assistant-prefs-note">
            <TextArea
              value={note}
              rows={3}
              maxLength={100}
              showCount
              placeholder="例如：回答尽量用列表"
              onChange={(val) => setNote(val)}
            />
          </div>
        </div>

        <div className="assistant-prefs-actions">
          <Button block color="primary" loading={saving} onClick={() => void handleSave()}>
            保存
          </Button>
          <Button block fill="outline" disabled={saving} onClick={() => void handleClear()}>
            清空偏好
          </Button>
        </div>
      </div>
    </Popup>
  )
}
