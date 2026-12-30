import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatPreferences } from '@/api/assistant'
import { Button, Form, Input, Radio } from 'antd'
import { toast } from '@/utils/toast'

type Props = {
  preferences: ChatPreferences | null
  saving?: boolean
  onSave: (p: ChatPreferences) => void
  onClear: () => void
}

const DEFAULT: ChatPreferences = {
  answerStyle: 'concise',
  amountFocus: 'consumption',
  note: null,
}

export function AssistantPrefs({ preferences, saving, onSave, onClear }: Props) {
  const { t } = useTranslation(['assistant', 'common'])
  const source = preferences || DEFAULT
  const [answerStyle, setAnswerStyle] = useState(source.answerStyle)
  const [amountFocus, setAmountFocus] = useState(source.amountFocus)
  const [note, setNote] = useState(source.note || '')

  useEffect(() => {
    setAnswerStyle(source.answerStyle)
    setAmountFocus(source.amountFocus)
    setNote(source.note || '')
  }, [source.answerStyle, source.amountFocus, source.note])

  function save() {
    const text = note.trim()
    if (text.length > 100) {
      toast.warning(t('assistant:prefs.noteTooLong'))
      return
    }
    onSave({ answerStyle, amountFocus, note: text || null })
  }

  return (
    <div className="assistant-prefs">
      <div className="prefs-title">{t('assistant:prefs.title')}</div>
      <Form layout="vertical" size="small">
        <Form.Item label={t('assistant:prefs.style')}>
          <Radio.Group value={answerStyle} onChange={(e) => setAnswerStyle(e.target.value)} optionType="button" buttonStyle="solid">
            <Radio.Button value="concise">{t('assistant:prefs.concise')}</Radio.Button>
            <Radio.Button value="detailed">{t('assistant:prefs.detailed')}</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Form.Item label={t('assistant:prefs.amountFocus')}>
          <Radio.Group value={amountFocus} onChange={(e) => setAmountFocus(e.target.value)} optionType="button" buttonStyle="solid">
            <Radio.Button value="consumption">{t('assistant:prefs.consumption')}</Radio.Button>
            <Radio.Button value="expense">{t('assistant:prefs.expense')}</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Form.Item label={t('assistant:prefs.noteLabel')}>
          <Input.TextArea
            value={note}
            rows={2}
            maxLength={100}
            showCount
            placeholder={t('assistant:prefs.notePlaceholder')}
            onChange={(e) => setNote(e.target.value.slice(0, 100))}
          />
        </Form.Item>
        <div className="prefs-actions">
          <Button type="primary" size="small" loading={saving} onClick={save}>
            {t('common:actions.save')}
          </Button>
          <Button size="small" disabled={saving} onClick={onClear}>
            {t('assistant:prefs.clear')}
          </Button>
        </div>
      </Form>
    </div>
  )
}
