import { useEffect, useState } from 'react'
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
      toast.warning('备注不能超过 100 字')
      return
    }
    onSave({ answerStyle, amountFocus, note: text || null })
  }

  return (
    <div className="assistant-prefs">
      <div className="prefs-title">回答偏好</div>
      <Form layout="vertical" size="small">
        <Form.Item label="风格">
          <Radio.Group value={answerStyle} onChange={(e) => setAnswerStyle(e.target.value)} optionType="button" buttonStyle="solid">
            <Radio.Button value="concise">简洁</Radio.Button>
            <Radio.Button value="detailed">详细</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="金额侧重点">
          <Radio.Group value={amountFocus} onChange={(e) => setAmountFocus(e.target.value)} optionType="button" buttonStyle="solid">
            <Radio.Button value="consumption">总消费</Radio.Button>
            <Radio.Button value="expense">总支出</Radio.Button>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="备注（可选，最多 100 字）">
          <Input.TextArea
            value={note}
            rows={2}
            maxLength={100}
            showCount
            placeholder="例如：回答尽量用列表"
            onChange={(e) => setNote(e.target.value.slice(0, 100))}
          />
        </Form.Item>
        <div className="prefs-actions">
          <Button type="primary" size="small" loading={saving} onClick={save}>
            保存
          </Button>
          <Button size="small" disabled={saving} onClick={onClear}>
            清空偏好
          </Button>
        </div>
      </Form>
    </div>
  )
}
