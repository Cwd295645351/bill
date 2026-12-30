import { BookOutlined } from '@ant-design/icons'
import { Button, Checkbox, Drawer, Input, Pagination, Spin, Table } from 'antd'
import { useEffect, useState } from 'react'
import { getAdminBillDetail, getAdminBills } from '@/api/admin'
import { toast } from '@/utils/toast'
import { fmtLocale } from './format'
import { detailTableScroll } from './table-scroll'
import { useTranslation } from 'react-i18next'
import { getActionLogLabel } from './labels'

export function BillsPanel() {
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
      const res = await getAdminBills({
        keyword: nextKeyword.trim(),
        includeDeleted: nextDeleted,
        page: nextPage,
        pageSize,
      })
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:bills.loadFailed'))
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
      const res = await getAdminBillDetail(row.id)
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:bills.loadDetailFailed'))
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
          <Input allowClear placeholder={t('admin:bills.searchPlaceholder')} value={keyword} onChange={(e) => setKeyword(e.target.value)} onPressEnter={search} />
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
          {t('admin:bills.includeDeleted')}
        </Checkbox>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div><strong>{t('admin:bills.listTitle')}</strong><span>{t('admin:bills.totalCount', { total })}</span></div>
          <span>{t('admin:bills.clickRowHint')}</span>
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
              { title: t('admin:bills.colBill'), dataIndex: 'name', ellipsis: true },
              { title: t('admin:bills.colCreator'), dataIndex: 'creatorName', ellipsis: true },
              { title: t('admin:bills.colMembers'), dataIndex: 'memberCount', width: 100 },
              { title: t('admin:bills.colTx'), dataIndex: 'transactionCount', width: 100 },
              { title: t('admin:bills.colCreatedAt'), ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
              {
                title: t('admin:bills.colStatus'),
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
      <Drawer title={t('admin:bills.drawerTitle')} open={drawer} onClose={() => setDrawer(false)} width={420}>
        <Spin spinning={detailLoading}>
          {detail ? (
            <>
              <div className="admin-profile">
                <div className="admin-notice-icon"><BookOutlined /></div>
                <div>
                  <strong>{detail.name}</strong>
                  <em>{t('admin:bills.creatorPrefix', { name: detail.creatorName })}</em>
                </div>
              </div>
              <div className="admin-detail-stats">
                <div><span>{t('admin:bills.memberCount')}</span><strong>{detail.memberCount}</strong></div>
                <div><span>{t('admin:bills.txCount')}</span><strong>{detail.transactionCount}</strong></div>
              </div>
              <div className="admin-created-time">{t('admin:bills.createdAtPrefix', { time: fmtLocale(detail.createdAt) })}</div>
              <div className="admin-section-title">{t('admin:bills.sectionTimeline')}</div>
              <Table
                className="admin-detail-table"
                size="small"
                tableLayout="fixed"
                pagination={false}
                rowKey={(r: any, i) => r.id || String(i)}
                dataSource={detail.memberEvents || []}
                scroll={detailTableScroll((detail.memberEvents || []).length)}
                columns={[
                  { title: t('admin:users.colTime'), ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
                  { title: t('admin:actionsPanel.colAction'), render: (_: unknown, row: any) => getActionLogLabel(row.action) },
                ]}
              />
            </>
          ) : null}
        </Spin>
      </Drawer>
    </div>
  )
}
