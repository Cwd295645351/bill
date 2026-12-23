import { Button, Modal } from 'antd'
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
  const list = Array.isArray(groups) ? groups : []
  return (
    <aside className="assistant-history">
      <div className="history-head">
        <Button className="new-chat-btn" type="primary" ghost onClick={onNew}>
          开启新对话
        </Button>
      </div>
      <div className="history-body">
        {!list.length && !loading ? <div className="empty">暂无历史对话</div> : null}
        {list.map((g) => (
          <div key={g.label} className="group">
            <div className="group-label">{g.label}</div>
            {(g.sessions || []).map((s) => (
              <div
                key={s.id}
                className={`session-row${s.id === currentId ? ' active' : ''}`}
                onClick={() => onSelect(s.id)}
              >
                <span className="session-title" title={s.title || '未命名'}>
                  {s.title || '未命名'}
                </span>
                {streamingIds.includes(s.id) ? <span className="live-dot" title="回答中" /> : null}
                <button
                  type="button"
                  className="del-btn"
                  title="删除"
                  aria-label={`删除对话：${s.title || '未命名'}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    Modal.confirm({
                      title: '删除确认',
                      content: '确定删除该对话？删除后无法从列表恢复。',
                      okText: '删除',
                      cancelText: '取消',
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
