import { useMemo, useState } from 'react'
import { DatePicker } from 'antd-mobile'
import { useTranslation } from 'react-i18next'

type Props = {
  value: string
  onChange: (next: string) => void
  precision?: 'day' | 'month'
  min?: string
  max?: string
  title?: string
  placeholder?: string
  allowClear?: boolean
  variant?: 'field' | 'chip'
}

function parseValue(raw: string | undefined, precision: 'day' | 'month'): Date | null {
  if (!raw) return null
  const m =
    precision === 'month'
      ? /^(\d{4})-(\d{2})$/.exec(raw.trim())
      : /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2]) - 1
  const d = precision === 'month' ? 1 : Number(m[3])
  const dt = new Date(y, mo, d)
  return Number.isNaN(dt.getTime()) ? null : dt
}

function formatValue(dt: Date, precision: 'day' | 'month'): string {
  const y = dt.getFullYear()
  const mo = String(dt.getMonth() + 1).padStart(2, '0')
  if (precision === 'month') return `${y}-${mo}`
  const d = String(dt.getDate()).padStart(2, '0')
  return `${y}-${mo}-${d}`
}

export default function AssetDatePicker({
  value,
  onChange,
  precision = 'day',
  min,
  max,
  title,
  placeholder,
  allowClear = false,
  variant = 'field',
}: Props) {
  const { t } = useTranslation('common')
  const [open, setOpen] = useState(false)

  const minDate = useMemo(
    () => parseValue(min, precision) || new Date(1990, 0, 1),
    [min, precision],
  )
  const maxDate = useMemo(
    () => parseValue(max, precision) || new Date(precision === 'month' ? 2080 : 2040, 11, 31),
    [max, precision],
  )
  const pickerValue = useMemo(() => {
    const parsed = parseValue(value, precision)
    const base = parsed || new Date()
    if (base.getTime() < minDate.getTime()) return minDate
    if (base.getTime() > maxDate.getTime()) return maxDate
    return base
  }, [value, precision, minDate, maxDate])

  const displayPlaceholder = placeholder || t('selectPlaceholder', { defaultValue: '请选择' })

  return (
    <>
      <span className={variant === 'chip' ? 'a-date-chip-wrap' : 'a-date-field-wrap'}>
        <button
          type="button"
          className={variant === 'chip' ? 'a-date-chip' : 'a-date-trigger'}
          onClick={() => setOpen(true)}
        >
          <span className={value ? 'a-date-val' : 'a-date-placeholder'}>
            {value || displayPlaceholder}
          </span>
          {variant === 'field' ? <span className="a-date-arrow">›</span> : null}
        </button>
        {allowClear && value ? (
          <button
            type="button"
            className="a-date-clear"
            aria-label={t('clear', { defaultValue: '清空' })}
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
          >
            ×
          </button>
        ) : null}
      </span>
      <DatePicker
        title={title}
        visible={open}
        precision={precision}
        min={minDate}
        max={maxDate}
        value={pickerValue}
        onClose={() => setOpen(false)}
        onConfirm={(dt) => {
          onChange(formatValue(dt, precision))
          setOpen(false)
        }}
      />
    </>
  )
}