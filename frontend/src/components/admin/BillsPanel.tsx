import { BookOutlined } from '@ant-design/icons'
import { Button, Checkbox, Drawer, Input, Pagination, Spin, Table } from 'antd'
import { useEffect, useState } from 'react'
import { getAdminBillDetail, getAdminBills } from '@/api/admin'
import { toast } from '@/utils/toast'
import { fmtLocale } from './format'
import { detailTableScroll } from './table-scroll'
import { ACTION_LOG_LABEL, actionLabel } from './labels'

export function BillsPanel() {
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
        toast.error(res.message || '加载账本失败')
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
        toast.error(res.message || '加载详情失败')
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
          <Input allowClear placeholder="搜索账本名称" value={keyword} onChange={(e) => setKeyword(e.target.value)} onPressEnter={search} />
          <Button type="primary" onClick={search}>查询</Button>
        </div>
        <Checkbox
          checked={includeDeleted}
          onChange={(e) => {
            setIncludeDeleted(e.target.checked)
            setPage(1)
            void load(1, keyword, e.target.checked)
          }}
        >
          包含已删除账本
        </Checkbox>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div><strong>账本列表</strong><span>共 {total} 个账本</span></div>
          <span>点击行查看详情</span>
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
              { title: '账本', dataIndex: 'name', ellipsis: true },
              { title: '创建者', dataIndex: 'creatorName', ellipsis: true },
              { title: '成员', dataIndex: 'memberCount', width: 72 },
              { title: '流水', dataIndex: 'transactionCount', width: 72 },
              { title: '创建时间', ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
              {
                title: '状态',
                width: 88,
                render: (_: unknown, row: any) => (
                  <span className={`admin-status${row.isDel ? ' deleted' : ''}`}><i />{row.isDel ? '已删除' : '正常'}</span>
                ),
              },
            ]}
          />
        </div>
        <div className="admin-pager">
          <Pagination current={page} pageSize={pageSize} total={total} showSizeChanger={false} onChange={(p) => { setPage(p); void load(p) }} />
        </div>
      </div>
      <Drawer title="账本详情" open={drawer} onClose={() => setDrawer(false)} width={420}>
        <Spin spinning={detailLoading}>
          {detail ? (
            <>
              <div className="admin-profile">
                <div className="admin-notice-icon"><BookOutlined /></div>
                <div>
                  <strong>{detail.name}</strong>
                  <em>创建者：{detail.creatorName}</em>
                </div>
              </div>
              <div className="admin-detail-stats">
                <div><span>成员数</span><strong>{detail.memberCount}</strong></div>
                <div><span>流水笔数</span><strong>{detail.transactionCount}</strong></div>
              </div>
              <div className="admin-created-time">创建于 {fmtLocale(detail.createdAt)}</div>
              <div className="admin-section-title">成员时间线</div>
              <Table
                className="admin-detail-table"
                size="small"
                tableLayout="fixed"
                pagination={false}
                rowKey={(r: any, i) => r.id || String(i)}
                dataSource={detail.memberEvents || []}
                scroll={detailTableScroll((detail.memberEvents || []).length)}
                columns={[
                  { title: '时间', ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
                  { title: '动作', render: (_: unknown, row: any) => actionLabel(ACTION_LOG_LABEL, row.action) },
                ]}
              />
            </>
          ) : null}
        </Spin>
      </Drawer>
    </div>
  )
}
