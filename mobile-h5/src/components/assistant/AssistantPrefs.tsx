import { useTranslation } from 'react-i18next'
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

const STYLE_KEYS: { key: string; value: ChatPreferences['answerStyle'] }[] = [
  { key: 'prefsModal.concise', value: 'concise' },
  { key: 'prefsModal.detailed', value: 'detailed' },
]

const FOCUS_KEYS: { key: string; value: ChatPreferences['amountFocus'] }[] = [
  { key: 'prefsModal.consumption', value: 'consumption' },
  { key: 'prefsModal.expense', value: 'expense' },
]

export function AssistantPrefs({ visible, preferences, onClose, onSave, onClear }: Props) {
  const { t } = useTranslation('assistant')
  const STYLE_OPTIONS = STYLE_KEYS.map((o) => ({ label: t(o.key), value: o.value }))
  const FOCUS_OPTIONS = FOCUS_KEYS.map((o) => ({ label: t(o.key), value: o.value }))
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
      Toast.show({ content: t('prefsModal.noteTooLong') })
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
          <span className="assistant-prefs-title">{t('prefsModal.title')}</span>
          <button type="button" className="assistant-prefs-close" onClick={onClose}>
            {t('common:close')}
          </button>
        </div>

        <div className="assistant-prefs-section">
          <div className="assistant-prefs-label">{t('prefsModal.style')}</div>
          <Selector
            options={STYLE_OPTIONS}
            value={[answerStyle]}
            onChange={(arr) => {
              if (arr[0]) setAnswerStyle(arr[0])
            }}
          />
        </div>

        <div className="assistant-prefs-section">
          <div className="assistant-prefs-label">{t('prefsModal.amountFocus')}</div>
          <Selector
            options={FOCUS_OPTIONS}
            value={[amountFocus]}
            onChange={(arr) => {
              if (arr[0]) setAmountFocus(arr[0])
            }}
          />
        </div>

        <div className="assistant-prefs-section">
          <div className="assistant-prefs-label">{t('prefsModal.noteLabel')}</div>
          <div className="assistant-prefs-note">
            <TextArea
              value={note}
              rows={3}
              maxLength={100}
              showCount
              placeholder={t('prefsModal.notePlaceholder')}
              onChange={(val) => setNote(val)}
            />
          </div>
        </div>

        <div className="assistant-prefs-actions">
          <Button block color="primary" loading={saving} onClick={() => void handleSave()}>
            {t('common:save')}
          </Button>
          <Button block fill="outline" disabled={saving} onClick={() => void handleClear()}>
            {t('prefsModal.clear')}
          </Button>
        </div>
      </div>
    </Popup>
  )
}
