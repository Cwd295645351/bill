import { Button, Modal } from 'antd'
import { useTranslation } from 'react-i18next'
import type { SessionGroup } from '@/api/assistant'

type Props = {
  groups: SessionGroup[]
  currentId: string
  streamingIds: string[]
  loading: boolean
  onNew: () => void
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}

export function AssistantHistory({ groups, currentId, streamingIds, loading, onNew, onSelect, onRemove }: Props) {
  const { t } = useTranslation(['assistant', 'common'])
  const list = Array.isArray(groups) ? groups : []

  function renderGroupLabel(g: SessionGroup) {
    if (g.groupKey) {
      return t(`assistant:groups.${g.groupKey}`, { defaultValue: g.label })
    }
    return g.label
  }

  return (
    <aside className="assistant-history">
      <div className="history-head">
        <Button className="new-chat-btn" type="primary" ghost onClick={onNew}>
          {t('assistant:newChat')}
        </Button>
      </div>
      <div className="history-body">
        {!list.length && !loading ? <div className="empty">{t('assistant:emptyHistory')}</div> : null}
        {list.map((g) => (
          <div key={g.groupKey || g.label} className="group">
            <div className="group-label">{renderGroupLabel(g)}</div>
            {(g.sessions || []).map((s) => (
              <div
                key={s.id}
                className={`session-row${s.id === currentId ? ' active' : ''}`}
                onClick={() => onSelect(s.id)}
              >
                <span className="session-title" title={s.title || t('assistant:unnamed')}>
                  {s.title || t('assistant:unnamed')}
                </span>
                {streamingIds.includes(s.id) ? <span className="live-dot" title={t('assistant:answering')} /> : null}
                <button
                  type="button"
                  className="del-btn"
                  title={t('common:actions.delete')}
                  aria-label={t('assistant:deleteChatAria', { title: s.title || t('assistant:unnamed') })}
                  onClick={(e) => {
                    e.stopPropagation()
                    Modal.confirm({
                      title: t('assistant:deleteConfirmTitle'),
                      content: t('assistant:deleteConfirmContent'),
                      okText: t('common:actions.delete'),
                      cancelText: t('common:actions.cancel'),
                      onOk: () => onRemove(s.id),
                    })
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </aside>
  )
}
