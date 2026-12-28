import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AssistantNavAction } from '@/components/assistant/AssistantNavAction'
import {
  Button,
  Dialog,
  Empty,
  InfiniteScroll,
  List,
  NavBar,
  Popup,
  PullToRefresh,
  SpinLoading,
  SwipeAction,
  Tabs,
  Toast,
} from 'antd-mobile'
import { getRecordList } from '@/api/transaction'
import BookTabBar from '@/components/BookTabBar'
import { isolatePhotoTap, sortedViewUrls, usePhotoViewer } from '@/components/PhotoViewer'
import {
  useBillDetailQuery,
  useInviteBillMutation,
  useQuitBillMutation,
} from '@/queries/bills'
import {
  useBalanceQuery,
  useDeleteTransactionMutation,
  useMonthCostQuery,
  useYearBudgetQuery,
} from '@/queries/transactions'
import { useBillContextStore } from '@/stores/bill-context'
import { useSessionStore } from '@/stores/session'
import { dayEndTs, moneyText, thisYear, today, yearStartTs } from '@/utils/date'
import { groupRecords, type RecordItem } from '@/utils/records'

const PAGE_SIZE = 20

type Member = { id: string; name: string }

export default function BillDetailView() {
  const { id } = useParams()
  const billId = String(id || '')
  const navigate = useNavigate()
  const setCurrentBill = useBillContextStore((s) => s.setCurrentBill)
  const setCurrentBillId = useBillContextStore((s) => s.setCurrentBillId)
  const userId = useSessionStore((s) => s.userInfo?.userId || '')

  const billQuery = useBillDetailQuery(billId, !!billId)
  const bill = billQuery.data
  const billOk = !!bill
  const year = thisYear()
  const budgetQuery = useYearBudgetQuery(billId, year, billOk)
  const monthQuery = useMonthCostQuery(billId, billOk)
  const balanceQuery = useBalanceQuery(billId, yearStartTs(year), dayEndTs(today()), billOk)
  const deleteMut = useDeleteTransactionMutation(billId)
  const inviteMut = useInviteBillMutation()
  const quitMut = useQuitBillMutation()
  const photos = usePhotoViewer()

  const billName = bill?.name || ''
  const loadError = !billId
    ? '缺少账本'
    : billQuery.isError
      ? billQuery.error instanceof Error
        ? billQuery.error.message
        : '无权查看或账本不存在'
      : ''

  const [type, setType] = useState(1)
  const [records, setRecords] = useState<RecordItem[]>([])
  const [finished, setFinished] = useState(false)
  const [listLoading, setListLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [members, setMembers] = useState<Member[]>([])
  const [users, setUsers] = useState<{ id: string }[]>([])
  const [creatorId, setCreatorId] = useState('')
  const [isCreator, setIsCreator] = useState(false)
  const [inviteVisible, setInviteVisible] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [membersVisible, setMembersVisible] = useState(false)
  const [membersLoading, setMembersLoading] = useState(false)
  const [removingId, setRemovingId] = useState('')

  const typeRef = useRef(type)
  const recordsRef = useRef<RecordItem[]>([])
  const pageIndexRef = useRef(1)
  const finishedRef = useRef(false)
  const billIdRef = useRef(billId)
  const genRef = useRef(0)
  const loadingLock = useRef(false)

  typeRef.current = type
  billIdRef.current = billId

  const budget = budgetQuery.data || { totalBudget: 0, currCost: 0 }
  const month = monthQuery.data ?? 0
  const rest = Number(budget.totalBudget || 0) - Number(budget.currCost || 0)
  const balance = balanceQuery.data || { totalCost: 0, totalIncomes: 0, investCost: 0 }
  const invest = Number(balance.investCost || 0)
  const consumption = Number(balance.totalCost || 0) - invest
  const yearCost = moneyText(budget.currCost)
  const monthCost = moneyText(month)
  const restBudget = moneyText(rest)
  const investCost = moneyText(invest)
  const consumptionCost = moneyText(consumption)
  const totalIncomes = moneyText(balance.totalIncomes)

  const groups = useMemo(
    () => groupRecords(records, userId, users, creatorId),
    [records, userId, users, creatorId],
  )

  useEffect(() => {
    typeRef.current = 1
    setType(1)
    recordsRef.current = []
    setRecords([])
    pageIndexRef.current = 1
    finishedRef.current = false
    setFinished(false)
    setSearched(false)
  }, [billId])

  useEffect(() => {
    if (!bill) return
    const userList = (bill.users || []).map((u: { id: string; name?: string }) => ({
      id: u.id,
      name: u.name || '',
    }))
    setMembers(userList)
    setUsers(userList.map((u: { id: string }) => ({ id: u.id })))
    setCreatorId(bill.creator || '')
    setIsCreator(!!(userId && bill.creator === userId))
    setCurrentBill(bill)
  }, [bill, userId, setCurrentBill])

  async function loadList(reset: boolean) {
    if (!reset && finishedRef.current) return
    if (!reset && loadingLock.current) return
    const gen = reset ? ++genRef.current : genRef.current
    loadingLock.current = true
    setListLoading(true)
    try {
      const page = reset ? 1 : pageIndexRef.current
      const res = await getRecordList({
        billId: billIdRef.current,
        type: typeRef.current,
        pageIndex: page,
        pageSize: PAGE_SIZE,
        condition: 'gte',
        rangeMoney: 0,
      })
      if (gen !== genRef.current) return
      if (res.retCode !== 0 || !res.data) {
        if (reset) {
          recordsRef.current = []
          setRecords([])
        }
        throw new Error(res.message || '加载失败')
      }
      const incoming = (res.data.datas || []) as RecordItem[]
      const next = reset ? incoming : recordsRef.current.concat(incoming)
      recordsRef.current = next
      setRecords(next)
      const total = Number(res.data.total || 0)
      pageIndexRef.current = page + 1
      const done = next.length >= total
      finishedRef.current = done
      setFinished(done)
      setSearched(true)
    } finally {
      if (gen === genRef.current) {
        loadingLock.current = false
        setListLoading(false)
      }
    }
  }

  function onTypeChange(key: string) {
    const next = Number(key)
    typeRef.current = next
    recordsRef.current = []
    setRecords([])
    pageIndexRef.current = 1
    finishedRef.current = false
    setFinished(false)
    setSearched(false)
    setType(next)
  }

  async function onRefresh() {
    finishedRef.current = false
    setFinished(false)
    await Promise.all([
      billQuery.refetch(),
      budgetQuery.refetch(),
      monthQuery.refetch(),
      balanceQuery.refetch(),
      loadList(true),
    ])
  }

  async function loadMore() {
    await loadList(false)
  }

  function goBack() {
    navigate('/bills', { replace: true })
  }

  function goSearch() {
    navigate(`/record/search?billId=${encodeURIComponent(billId)}`)
  }

  function goCreate() {
    setCurrentBillId(billId, billName)
    navigate(`/record/create?billId=${encodeURIComponent(billId)}`)
  }

  function onEdit(item: RecordItem) {
    if (photos.isOpen) return
    if (!item.canManage) {
      Toast.show({ content: '只能编辑自己记的账单' })
      return
    }
    sessionStorage.setItem('editingRecord', JSON.stringify(item))
    navigate(`/record/edit?billId=${encodeURIComponent(billId)}`)
  }

  function onPreviewImages(record: RecordItem, e: MouseEvent) {
    isolatePhotoTap(e)
    e.preventDefault()
    photos.open(sortedViewUrls(record.images))
  }

  async function onDelete(record: RecordItem) {
    if (!record.canManage) {
      Toast.show({ content: '只能删除自己记的账单' })
      return
    }
    const ok = await Dialog.confirm({
      title: '确定删除吗？',
      content: '删除后无法恢复',
      confirmText: '确认',
      cancelText: '取消',
      className: 'detail-danger-dialog',
    }).catch(() => false)
    if (!ok) return
    const ret = await deleteMut.mutateAsync(record.id)
    if (ret.retCode === 0) {
      Toast.show({ content: '已删除' })
      void loadList(true)
    } else {
      Toast.show({ content: ret.message || '删除失败' })
    }
  }

  function memberTitle(m: Member) {
    let label = m.name || '未命名'
    if (m.id === creatorId) label += '（创建者）'
    else if (m.id === userId) label += '（我）'
    return label
  }

  function openMembers() {
    setMembersVisible(true)
    setMembersLoading(false)
  }

  async function removeMember(m: Member) {
    if (m.id === userId) {
      Toast.show({ content: '不能移除自己' })
      return
    }
    if (m.id === creatorId) {
      Toast.show({ content: '不能移除账本创建者' })
      return
    }
    const ok = await Dialog.confirm({
      title: '移除成员',
      content: `确定将「${m.name || '该成员'}」移出账本吗？`,
      confirmText: '确认',
      cancelText: '取消',
      className: 'detail-danger-dialog',
    }).catch(() => false)
    if (!ok) return
    setRemovingId(m.id)
    try {
      const ret = await quitMut.mutateAsync({ billId, userId: m.id })
      if (ret.retCode === 0) {
        Toast.show({ content: '已移除成员' })
        setMembers((prev) => prev.filter((x) => x.id !== m.id))
        setUsers((prev) => prev.filter((x) => x.id !== m.id))
      } else {
        Toast.show({ content: ret.message || '移除失败' })
      }
    } finally {
      setRemovingId('')
    }
  }

  async function onInvite() {
    const res = await inviteMut.mutateAsync(billId)
    if (res.retCode !== 0 || !res.data) {
      Toast.show({ content: res.message || '只有创建者可以邀请' })
      return
    }
    setInviteCode(String(res.data))
    setInviteVisible(true)
  }

  async function copyInviteCode() {
    const text = inviteCode
    if (!text) return
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      Toast.show({ content: '邀请码已复制' })
    } catch {
      Toast.show({ content: '复制失败，请手动复制' })
    }
  }

  async function init() {
    if (!billId) return
    await billQuery.refetch()
  }

  return (
    <div className="page detail-page">
      <NavBar
        onBack={goBack}
        right={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <span onClick={goSearch} style={{ fontSize: 15, color: '#1f6f5b', cursor: 'pointer' }}>搜索</span>
            <AssistantNavAction billId={billId} />
          </div>
        }
      >
        {billName || '账单详情'}
      </NavBar>

      {loadError ? (
        <div className="page-pad">
          <Empty description={loadError} />
          <div className="detail-empty-action">
            <Button size="small" color="primary" onClick={() => void init()}>
              重试
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="detail-summary">
            <div className="detail-summary-actions">
              {isCreator ? (
                <button type="button" className="detail-invite" onClick={openMembers}>
                  成员
                </button>
              ) : null}
              {isCreator ? (
                <button type="button" className="detail-invite" onClick={() => void onInvite()}>
                  邀请成员
                </button>
              ) : null}
            </div>
            <div className="detail-item">
              <div className="detail-label">年度支出</div>
              <div className="detail-num">{yearCost}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">当月支出</div>
              <div className="detail-num">{monthCost}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">剩余预算</div>
              <div className="detail-num">{restBudget}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">总投资</div>
              <div className="detail-num">{investCost}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">总消费</div>
              <div className="detail-num">{consumptionCost}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">总收入</div>
              <div className="detail-num income">{totalIncomes}</div>
            </div>
          </div>

          <Tabs
            activeKey={String(type)}
            onChange={onTypeChange}
            style={{ '--active-line-color': '#1f6f5b', '--active-title-color': '#1f6f5b' }}
          >
            <Tabs.Tab title="支出" key="1" />
            <Tabs.Tab title="收入" key="2" />
          </Tabs>

          <PullToRefresh onRefresh={onRefresh}>
            <div className="detail-list-area">
              {!bill && billQuery.isPending ? (
                <div className="detail-center">
                  <SpinLoading color="primary" />
                </div>
              ) : (
                <>
                  {!groups.length && !listLoading && searched ? (
                    <Empty description="暂无记录" />
                  ) : null}
                  {groups.map((group) => (
                    <div key={group.date}>
                      <div className="detail-day">
                        <span>
                          {group.date} {group.week}
                        </span>
                        {type === 2 ? (
                          <span className="detail-sum">收 ¥{group.incomes}</span>
                        ) : (
                          <span className="detail-sum">支 ¥{group.cost}</span>
                        )}
                      </div>
                      {group.arr.map((record) => (
                        <div key={record.id} className="detail-swipe-wrap">
                          <SwipeAction
                            rightActions={
                              record.canManage
                                ? [
                                    {
                                      key: 'delete',
                                      text: '删除',
                                      color: 'danger',
                                      onClick: () => void onDelete(record),
                                    },
                                  ]
                                : []
                            }
                          >
                            <div
                              className={`detail-row${record.mine ? ' mine' : ''}`}
                              style={record.belongBg ? { backgroundColor: record.belongBg } : undefined}
                              onClick={() => onEdit(record)}
                            >
                              <div className="detail-cat-badge">
                                {record.categoryIconClass ? (
                                  <i className={`iconfont ${record.categoryIconClass}`} />
                                ) : (
                                  <span>{record.categoryShort}</span>
                                )}
                              </div>
                              <div className="detail-meta">
                                <div className="detail-title">
                                  <span className="detail-cat-name">{record.category}</span>
                                  <span className="detail-sep">·</span>
                                  <span className="detail-belong">{record.belongUserName || '全部'}</span>
                                  {record.mine ? <span className="detail-mine-tag">我</span> : null}
                                </div>
                                {record.remark ? <div className="detail-remark">{record.remark}</div> : null}
                                {record.images && record.images.length ? (
                                  <button
                                    type="button"
                                    className="detail-photo-entry"
                                    onPointerDown={isolatePhotoTap}
                                    onTouchStart={isolatePhotoTap}
                                    onClick={(e) => onPreviewImages(record, e)}
                                  >
                                    查看照片 {record.images.length}
                                  </button>
                                ) : null}
                              </div>
                              <div className={`detail-money ${record.type === 1 ? 'cost' : 'income'}`}>
                                {record.moneyText}
                              </div>
                            </div>
                          </SwipeAction>
                        </div>
                      ))}
                    </div>
                  ))}
                  {billOk ? (
                    <InfiniteScroll
                      key={`${billId}-${type}`}
                      loadMore={loadMore}
                      hasMore={!finished}
                    />
                  ) : null}
                </>
              )}
            </div>
          </PullToRefresh>

          <button type="button" className="detail-fab" aria-label="记一笔" onClick={goCreate}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </>
      )}

      <Dialog
        visible={inviteVisible}
        title="邀请成员"
        closeOnAction
        onClose={() => setInviteVisible(false)}
        content={
          <div className="detail-invite-body">
            <p className="detail-invite-tip">将邀请码发给家人，对方在「加入账本」中输入即可</p>
            <p className="detail-invite-code">{inviteCode}</p>
          </div>
        }
        actions={[
          [
            { key: 'cancel', text: '关闭' },
            {
              key: 'confirm',
              text: '复制邀请码',
              bold: true,
              style: { color: '#1f6f5b' },
            },
          ],
        ]}
        onAction={(action) => {
          if (action.key === 'confirm') void copyInviteCode()
        }}
      />

      <Popup
        visible={membersVisible}
        onMaskClick={() => setMembersVisible(false)}
        position="bottom"
        bodyStyle={{ minHeight: '40%', borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="detail-members-sheet">
          <div className="detail-members-title">成员管理</div>
          {membersLoading ? (
            <div className="detail-members-loading">
              <SpinLoading color="primary" />
            </div>
          ) : !members.length ? (
            <Empty description="暂无成员" />
          ) : (
            <List>
              {members.map((m) => (
                <List.Item
                  key={m.id}
                  extra={
                    m.id !== creatorId && m.id !== userId ? (
                      <Button
                        size="mini"
                        color="danger"
                        fill="outline"
                        loading={removingId === m.id}
                        onClick={() => void removeMember(m)}
                      >
                        移除
                      </Button>
                    ) : null
                  }
                >
                  {memberTitle(m)}
                </List.Item>
              ))}
            </List>
          )}
        </div>
      </Popup>

      {billId ? <BookTabBar billId={billId} active="detail" /> : null}
      {photos.node}

      <style>{`
        .detail-page {
          min-height: 100vh;
          padding-bottom: 120px;
        }
        .detail-page .adm-nav-bar {
          position: sticky;
          top: 0;
          z-index: 10;
          background: var(--ledger-surface);
          border-bottom: 1px solid var(--ledger-line);
        }
        .detail-page .adm-tabs-content {
          display: none;
        }
        .detail-summary {
          display: flex;
          flex-wrap: wrap;
          margin: 12px 16px;
          padding: 12px 14px 14px;
          border-radius: 10px;
          color: #333;
          background: linear-gradient(135deg, #e7f3ef, #bcd4ce);
        }
        .detail-summary-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          width: 100%;
          margin-bottom: 8px;
        }
        .detail-invite {
          height: 28px;
          margin: 0;
          padding: 0 12px;
          color: #1f6f5b;
          font-size: 12px;
          line-height: 28px;
          background: rgba(255, 255, 255, 0.92);
          border: none;
          border-radius: 14px;
        }
        .detail-summary-actions .detail-invite + .detail-invite {
          margin-left: 8px;
        }
        .detail-item {
          width: 33.33%;
          margin-top: 6px;
        }
        .detail-label {
          color: #5f6b7a;
          font-size: 12px;
        }
        .detail-num {
          margin-top: 4px;
          font-size: 16px;
          font-weight: 600;
        }
        .detail-num.income {
          color: #1f7a4d;
        }
        .detail-empty-action {
          display: flex;
          justify-content: center;
          margin-top: 16px;
        }
        .detail-center {
          display: flex;
          justify-content: center;
          padding: 48px 0;
        }
        .detail-day {
          display: flex;
          justify-content: space-between;
          padding: 10px 16px;
          color: #666;
          font-size: 12px;
        }
        .detail-sum {
          color: #666;
        }
        .detail-swipe-wrap {
          margin: 0 16px 8px;
        }
        .detail-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 14px;
          background: #fff;
          border-radius: 8px;
        }
        .detail-row.mine {
          box-shadow: inset 3px 0 0 #1f6f5b;
        }
        .detail-cat-badge {
          flex-shrink: 0;
          width: 36px;
          height: 36px;
          margin-right: 10px;
          border-radius: 18px;
          border: 1px solid #d1d5db;
          color: #4b5563;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
          background: #f3f4f6;
          box-sizing: border-box;
        }
        .detail-cat-badge .iconfont {
          font-size: 16px;
          line-height: 1;
        }
        .detail-meta {
          min-width: 0;
          flex: 1;
          padding-right: 8px;
        }
        .detail-title {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          font-size: 14px;
          line-height: 1.35;
        }
        .detail-cat-name,
        .detail-belong {
          max-width: 46%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .detail-sep {
          margin: 0 4px;
          color: #9aa193;
          font-weight: 400;
        }
        .detail-mine-tag {
          flex-shrink: 0;
          margin-left: 8px;
          padding: 0 6px;
          color: #1f6f5b;
          font-size: 10px;
          line-height: 16px;
          background: #e7f3ef;
          border-radius: 4px;
          font-weight: 400;
        }
        .detail-remark {
          margin-top: 4px;
          color: #999;
          font-size: 12px;
        }
        .detail-photo-entry {
          display: inline;
          margin: 6px 0 0;
          padding: 0;
          border: none;
          background: none;
          color: #1f6f5b;
          font-size: 12px;
          line-height: 1.4;
          touch-action: manipulation;
        }
        .detail-money {
          margin-left: 12px;
          font-size: 16px;
          font-weight: 600;
          white-space: nowrap;
        }
        .detail-money.cost {
          color: #c2413a;
        }
        .detail-money.income {
          color: #1f7a4d;
        }
        .detail-fab {
          position: fixed;
          right: 20px;
          /* 抬高悬浮按钮，避免遮住底部资产页签 */
          bottom: calc(74px + env(safe-area-inset-bottom));
          z-index: 10;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 56px;
          margin: 0;
          padding: 0;
          border: none;
          border-radius: 28px;
          color: #fff;
          font-size: 0;
          line-height: 0;
          background: #1f6f5b;
          box-shadow: 0 4px 12px rgba(31, 111, 91, 0.28);
        }
        .detail-invite-body {
          padding: 16px 20px 8px;
          text-align: center;
        }
        .detail-invite-tip {
          margin: 0 0 12px;
          color: #969799;
          font-size: 13px;
          line-height: 1.5;
        }
        .detail-invite-code {
          margin: 0;
          padding: 12px;
          font-size: 20px;
          font-weight: 600;
          letter-spacing: 1px;
          word-break: break-all;
          background: #f6f5f2;
          border-radius: 8px;
        }
        .detail-members-sheet {
          padding: 16px 0 24px;
        }
        .detail-members-title {
          padding: 0 16px 12px;
          font-size: 16px;
          font-weight: 600;
          text-align: center;
        }
        .detail-members-loading {
          display: flex;
          justify-content: center;
          padding: 24px 0;
        }
        .detail-danger-dialog .adm-dialog-button-bold {
          color: #c2413a !important;
        }
      `}</style>
    </div>
  )
}
