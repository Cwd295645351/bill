import { Button, Checkbox, Drawer, Input, Pagination, Spin, Table, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { getAdminUserDetail, getAdminUsers } from '@/api/admin'
import { toast } from '@/utils/toast'
import { fmtLocale } from './format'
import { detailTableScroll } from './table-scroll'
import { useTranslation } from 'react-i18next'
import { getSecurityActionLabel, type AdminJump } from './labels'

type Props = { onJump: (jump: AdminJump) => void }

export function UsersPanel({ onJump }: Props) {
  const { t } = useTranslation(['admin', 'common'])
  const [keyword, setKeyword] = useState('')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [drawer, setDrawer] = useState(false)
  const [detail, setDetail] = useState<any>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const pageSize = 20

  async function load(nextPage = page, nextKeyword = keyword, nextDeleted = includeDeleted) {
    setLoading(true)
    try {
      const res = await getAdminUsers({
        keyword: nextKeyword.trim(),
        includeDeleted: nextDeleted,
        page: nextPage,
        pageSize,
      })
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:users.loadFailed'))
        return
      }
      const data = res.data as { list?: any[]; total?: number }
      setList(data?.list || [])
      setTotal(Number(data?.total) || 0)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load(1) }, [])

  function search() {
    setPage(1)
    void load(1)
  }

  async function openDetail(row: { id: string }) {
    setDrawer(true)
    setDetail(null)
    setDetailLoading(true)
    try {
      const res = await getAdminUserDetail(row.id)
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:users.loadDetailFailed'))
        return
      }
      setDetail(res.data)
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-filter">
        <div className="admin-filter-main" style={{ width: 'min(430px, 70%)' }}>
          <Input
            allowClear
            placeholder={t('admin:users.searchPlaceholder')}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={search}
          />
          <Button type="primary" onClick={search}>{t('common:actions.search')}</Button>
        </div>
        <Checkbox
          checked={includeDeleted}
          onChange={(e) => {
            setIncludeDeleted(e.target.checked)
            setPage(1)
            void load(1, keyword, e.target.checked)
          }}
        >
          {t('admin:users.includeDeleted')}
        </Checkbox>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div><strong>{t('admin:users.listTitle')}</strong><span>{t('admin:users.totalCount', { total })}</span></div>
          <span>{t('admin:users.clickRowHint')}</span>
        </div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey="id"
            loading={loading}
            pagination={false}
            dataSource={list}
            onRow={(row) => ({ onClick: () => void openDetail(row), className: 'admin-click-row' })}
            columns={[
              { title: t('admin:users.colUsername'), dataIndex: 'username', ellipsis: true },
              { title: t('admin:users.colNickname'), dataIndex: 'nickName', ellipsis: true },
              {
                title: t('admin:users.colWechat'),
                render: (_: unknown, row: any) => (
                  <Tag color={row.wechatBound ? 'success' : 'default'}>{row.wechatBound ? t('admin:users.bound') : t('admin:users.unbound')}</Tag>
                ),
              },
              { title: t('admin:users.colCreatedAt'), ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
              { title: t('admin:users.colBills'), dataIndex: 'billCount', width: 96 },
              {
                title: t('admin:users.colStatus'),
                width: 96,
                render: (_: unknown, row: any) => (
                  <span className={`admin-status${row.isDel ? ' deleted' : ''}`}><i />{row.isDel ? t('admin:deleted') : t('admin:normal')}</span>
                ),
              },
            ]}
          />
        </div>
        <div className="admin-pager">
          <Pagination current={page} pageSize={pageSize} total={total} showSizeChanger={false} onChange={(p) => { setPage(p); void load(p) }} />
        </div>
      </div>
      <Drawer title={t('admin:users.drawerTitle')} open={drawer} onClose={() => setDrawer(false)} width={480}>
        <Spin spinning={detailLoading}>
          {detail ? (
            <>
              <div className="admin-profile">
                <div className="admin-avatar">{(detail.nickName || detail.username || t('admin:users.avatarFallback')).slice(0, 1)}</div>
                <div>
                  <strong>{detail.nickName || t('admin:users.noNickname')}</strong>
                  <em>@{detail.username}</em>
                </div>
                <Tag color={detail.wechatBound ? 'success' : 'default'}>{detail.wechatBound ? t('admin:users.wechatBoundTag') : t('admin:users.wechatUnboundTag')}</Tag>
              </div>
              <div className="admin-detail-stats">
                <div><span>{t('admin:users.colCreatedAt')}</span><strong>{fmtLocale(detail.createdAt)}</strong></div>
                <div><span>{t('admin:users.billCount')}</span><strong>{detail.billCount}</strong></div>
              </div>
              <div className="admin-section-title">{t('admin:users.sectionBills')}</div>
              <Table
                className="admin-detail-table"
                size="small"
                tableLayout="fixed"
                pagination={false}
                rowKey="id"
                dataSource={detail.bills || []}
                columns={[
                  { title: t('admin:users.colName'), dataIndex: 'name', ellipsis: true },
                  { title: t('admin:users.colRole'), render: (_: unknown, row: any) => (row.isCreator ? t('admin:users.roleCreator') : t('admin:users.roleMember')) },
                ]}
              />
              <div className="admin-section-title">{t('admin:users.sectionAi')}</div>
              <Table
                className="admin-detail-table"
                size="small"
                tableLayout="fixed"
                pagination={false}
                rowKey={(r: any, i) => r.id || String(i)}
                dataSource={detail.recentAi || []}
                scroll={detailTableScroll((detail.recentAi || []).length)}
                onRow={() => ({ onClick: () => onJump({ tab: 'ai', userId: detail.id }), className: 'admin-click-row' })}
                columns={[
                  { title: t('admin:users.colTime'), ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
                  { title: t('admin:users.colCapability'), dataIndex: 'capability', ellipsis: true },
                  { title: t('admin:users.colOutcome'), dataIndex: 'outcome' },
                  { title: t('admin:users.colBills'), dataIndex: 'billName', ellipsis: true },
                ]}
              />
              <div className="admin-section-title">{t('admin:users.sectionSecurity')}</div>
              <Table
                className="admin-detail-table"
                size="small"
                tableLayout="fixed"
                pagination={false}
                rowKey={(r: any, i) => r.id || String(i)}
                dataSource={detail.recentSecurity || []}
                scroll={detailTableScroll((detail.recentSecurity || []).length)}
                onRow={() => ({ onClick: () => onJump({ tab: 'security', userId: detail.id }), className: 'admin-click-row' })}
                columns={[
                  { title: t('admin:users.colTime'), ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
                  { title: t('admin:users.colKind'), ellipsis: true, render: (_: unknown, row: any) => getSecurityActionLabel(row.action) },
                  { title: t('admin:users.colOutcome'), dataIndex: 'outcome' },
                ]}
              />
            </>
          ) : null}
        </Spin>
      </Drawer>
    </div>
  )
}
