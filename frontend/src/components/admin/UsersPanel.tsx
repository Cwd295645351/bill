import { Button, Checkbox, Drawer, Input, Pagination, Spin, Table, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { getAdminUserDetail, getAdminUsers } from '@/api/admin'
import { toast } from '@/utils/toast'
import { fmtLocale } from './format'
import { detailTableScroll } from './table-scroll'
import { actionLabel, SECURITY_ACTION_LABEL, type AdminJump } from './labels'

type Props = { onJump: (jump: AdminJump) => void }

export function UsersPanel({ onJump }: Props) {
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
        toast.error(res.message || '加载用户失败')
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
          <Input
            allowClear
            placeholder="搜索用户名或昵称"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={search}
          />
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
          包含已删除用户
        </Checkbox>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div><strong>用户列表</strong><span>共 {total} 位用户</span></div>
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
              { title: '用户名', dataIndex: 'username', ellipsis: true },
              { title: '昵称', dataIndex: 'nickName', ellipsis: true },
              {
                title: '微信',
                render: (_: unknown, row: any) => (
                  <Tag color={row.wechatBound ? 'success' : 'default'}>{row.wechatBound ? '已绑定' : '未绑定'}</Tag>
                ),
              },
              { title: '创建时间', ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
              { title: '账本', dataIndex: 'billCount', width: 72 },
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
      <Drawer title="用户详情" open={drawer} onClose={() => setDrawer(false)} width={480}>
        <Spin spinning={detailLoading}>
          {detail ? (
            <>
              <div className="admin-profile">
                <div className="admin-avatar">{(detail.nickName || detail.username || '用').slice(0, 1)}</div>
                <div>
                  <strong>{detail.nickName || '未设置昵称'}</strong>
                  <em>@{detail.username}</em>
                </div>
                <Tag color={detail.wechatBound ? 'success' : 'default'}>{detail.wechatBound ? '微信已绑定' : '微信未绑定'}</Tag>
              </div>
              <div className="admin-detail-stats">
                <div><span>创建时间</span><strong>{fmtLocale(detail.createdAt)}</strong></div>
                <div><span>账本数</span><strong>{detail.billCount}</strong></div>
              </div>
              <div className="admin-section-title">账本</div>
              <Table
                className="admin-detail-table"
                size="small"
                tableLayout="fixed"
                pagination={false}
                rowKey="id"
                dataSource={detail.bills || []}
                columns={[
                  { title: '名称', dataIndex: 'name', ellipsis: true },
                  { title: '角色', render: (_: unknown, row: any) => (row.isCreator ? '创建者' : '成员') },
                ]}
              />
              <div className="admin-section-title">最近 AI（最多 20，点击跳转审计）</div>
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
                  { title: '时间', ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
                  { title: '能力', dataIndex: 'capability', ellipsis: true },
                  { title: '结果', dataIndex: 'outcome' },
                  { title: '账本', dataIndex: 'billName', ellipsis: true },
                ]}
              />
              <div className="admin-section-title">最近安全事件（最多 10，点击跳转）</div>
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
                  { title: '时间', ellipsis: true, render: (_: unknown, row: any) => fmtLocale(row.createdAt) },
                  { title: '种类', ellipsis: true, render: (_: unknown, row: any) => actionLabel(SECURITY_ACTION_LABEL, row.action) },
                  { title: '结果', dataIndex: 'outcome' },
                ]}
              />
            </>
          ) : null}
        </Spin>
      </Drawer>
    </div>
  )
}
