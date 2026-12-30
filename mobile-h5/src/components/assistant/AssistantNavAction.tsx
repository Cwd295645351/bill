import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useBillStreaming } from './streaming-indicator'

type Props = {
  billId: string
}

/**
 * 账本内 5 个主页面共用的「助手」顶部入口按钮。
 * 仅订阅轻量运行态，不引入 ai / markstream-react，保持主包精简。
 */
export function AssistantNavAction({ billId }: Props) {
  const { t } = useTranslation('assistant')
  const navigate = useNavigate()
  const streaming = useBillStreaming(billId)

  if (!billId) return null

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/bill/${billId}/assistant`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          navigate(`/bill/${billId}/assistant`)
        }
      }}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        fontSize: 15,
        color: '#1f6f5b',
        cursor: 'pointer',
        userSelect: 'none',
      }}
    >
      {t('navAction')}
      {streaming ? (
        <span
          aria-label={t('navStreamingAria')}
          style={{
            position: 'absolute',
            top: 0,
            right: -6,
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: '#c2413a',
          }}
        />
      ) : null}
    </span>
  )
}
