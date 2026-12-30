import { createFileRoute, useSearch } from '@tanstack/react-router'
import dayjs from 'dayjs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/utils/toast'
import { exportData, getRecordList } from '@/api/transaction'
import { RecordBatchParse, type BatchDraftRow } from '@/components/RecordBatchParse'
import { RecordForm } from '@/components/RecordForm'
import { RecordImageParse } from '@/components/RecordImageParse'
import { RecordPhotos } from '@/components/RecordPhotos'
import { Button, DatePicker, Form, Input, InputNumber, Modal, Select } from 'antd'
import { useBillDetail } from '@/queries/bills'
import { useDeleteTransaction } from '@/queries/transactions'
import { getUserInfo } from '@/session'
import { resolveCategoryIcon } from '@/utils/category-icon'
import { dayEndTs, dayStartTs, formatDate, pickerString, weekLabel } from '@/utils/date'
import '@/styles/record.css'

type Search = {
  costTypeId?: string
  incomesTypeId?: string
  beginDate?: string
  endDate?: string
  type?: 1 | 2
  belongUserId?: string
}

export const Route = createFileRoute('/layout/bill/$billId/record')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    costTypeId: typeof s.costTypeId === 'string' ? s.costTypeId : undefined,
    incomesTypeId: typeof s.incomesTypeId === 'string' ? s.incomesTypeId : undefined,
    beginDate: typeof s.beginDate === 'string' ? s.beginDate : undefined,
    endDate: typeof s.endDate === 'string' ? s.endDate : undefined,
    type: s.type === 1 || s.type === '1' ? 1 : s.type === 2 || s.type === '2' ? 2 : undefined,
    belongUserId: typeof s.belongUserId === 'string' ? s.belongUserId : undefined,
  }),
  component: RecordPage,
})

const CONDITIONS = [
  { name: '≥', id: 'gte' },
  { name: '＞', id: 'gt' },
  { name: '=', id: 'eq' },
  { name: '≤', id: 'lte' },
  { name: '＜', id: 'lt' },
]
const BELONG_PALETTE = ['#f8f1e6', '#e7f3ef', '#e8f5ee', '#f8eeec', '#f6f1ea', '#eef2f0', '#f3f7f5', '#f6f0ea']
const MULTI_BELONG_BG = '#e7e5e0'

type DayGroup = { date: string; week: string; details: any[]; types: { name: string; money: number }[] }
type MonthGroup = { month: string; label: string; count: number; money: number; days: DayGroup[] }

function RecordPage() {
  const { billId } = Route.useParams()
  const search = useSearch({ from: '/layout/bill/$billId/record' })
  const billQ = useBillDetail(billId)
  const bill = billQ.data as any
  const delMut = useDeleteTransaction(billId)
  const me = getUserInfo()
  const members = (bill?.users || bill?.members || []) as { id: string; name?: string; nickName?: string }[]
  const costTypes = (bill?.costTypes || []) as { id: string; name: string; hidden?: boolean }[]
  const incomeTypes = (bill?.incomesTypes || bill?.incomeTypes || []) as { id: string; name: string; hidden?: boolean }[]

  const [type, setType] = useState<1 | 2>(search.type === 2 ? 2 : 1)
  const [beginDate, setBeginDate] = useState(search.beginDate || '')
  const [endDate, setEndDate] = useState(search.endDate || '')
  const [userId, setUserId] = useState('')
  const [belongUserId, setBelongUserId] = useState(search.belongUserId || '')
  const [costTypeId, setCostTypeId] = useState(search.costTypeId || '')
  const [incomesTypeId, setIncomesTypeId] = useState(search.incomesTypeId || '')
  const [remark, setRemark] = useState('')
  const [condition, setCondition] = useState('gte')
  const [rangeMoney, setRangeMoney] = useState('0')
  const [days, setDays] = useState<DayGroup[]>([])
  const [monthSummaries, setMonthSummaries] = useState<{ month: string; count: number; money: number }[]>([])
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [hasOlder, setHasOlder] = useState(false)
  const [fetched, setFetched] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [editRow, setEditRow] = useState<any>(null)
  const [photoRow, setPhotoRow] = useState<any>(null)
  const [batchOpen, setBatchOpen] = useState(false)
  const [batchSeed, setBatchSeed] = useState<BatchDraftRow[] | undefined>()
  const [imageOpen, setImageOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [locateDate, setLocateDate] = useState('')
  const oldestRef = useRef<{ date: number; id: string } | null>(null)
  const hasOlderRef = useRef(false)
  const loadingRef = useRef(false)
  const listTokenRef = useRef(0)
  const scrollRef = useRef<HTMLDivElement>(null)
  /** 定位成功后等列表渲染完再滚到目标日 */
  const pendingLocateRef = useRef<string | null>(null)
  const filtersRef = useRef({ beginDate, endDate, userId, belongUserId, costTypeId, incomesTypeId, remark, condition, rangeMoney, type, billId })
  filtersRef.current = { beginDate, endDate, userId, belongUserId, costTypeId, incomesTypeId, remark, condition, rangeMoney, type, billId }

  useEffect(() => {
    if (search.beginDate) setBeginDate(search.beginDate)
    if (search.endDate) setEndDate(search.endDate)
    if (search.type === 1 || search.type === 2) setType(search.type)
    if (search.belongUserId) setBelongUserId(search.belongUserId)
    if (search.costTypeId) {
      setCostTypeId(search.costTypeId)
      if (!search.beginDate) {
        setBeginDate(dayjs().startOf('year').format('YYYY-MM-DD'))
        setEndDate(dayjs().endOf('year').format('YYYY-MM-DD'))
      }
    }
    if (search.incomesTypeId) {
      setIncomesTypeId(search.incomesTypeId)
      if (!search.beginDate) {
        setBeginDate(dayjs().startOf('year').format('YYYY-MM-DD'))
        setEndDate(dayjs().endOf('year').format('YYYY-MM-DD'))
      }
    }
  }, [search.costTypeId, search.incomesTypeId, search.beginDate, search.endDate, search.type, search.belongUserId])

  function buildParams(mode: 'latest' | 'older' | 'anchor', extra?: Record<string, unknown>) {
    const f = filtersRef.current
    const belong = f.belongUserId ? [f.belongUserId] : []
    const params: Record<string, unknown> = {
      billId: f.billId,
      type: f.type,
      beginDate: f.beginDate ? dayStartTs(f.beginDate) : null,
      endDate: f.endDate ? dayEndTs(f.endDate) : null,
      userId: f.userId || '',
      belongUserIds: belong,
      costTypeId: f.type === 1 ? f.costTypeId || '' : '',
      payMethodId: '',
      incomesTypeId: f.type === 2 ? f.incomesTypeId || '' : '',
      remark: f.remark || '',
      condition: f.condition,
      rangeMoney: f.type === 1 ? Number(f.rangeMoney) || 0 : 0,
      pageSize: 60,
      withMonthSummary: mode === 'latest' || mode === 'anchor',
    }
    if (mode === 'anchor' && extra?.anchorDate) {
      params.anchorDate = extra.anchorDate
    } else {
      params.direction = mode
    }
    if (mode === 'older' && oldestRef.current) {
      params.cursorDate = oldestRef.current.date
      params.cursorId = oldestRef.current.id
    }
    return params
  }

  function appendRows(rows: any[], reset: boolean) {
    setDays((prev) => {
      const grouped = new Map<string, DayGroup>()
      if (!reset) {
        for (const day of prev) grouped.set(day.date, { ...day, details: [...day.details], types: [...day.types] })
      }
      for (const row of rows) {
        const date = formatDate(row.date)
        if (!grouped.has(date)) {
          grouped.set(date, { date, week: weekLabel(row.date), details: [], types: [] })
        }
        const day = grouped.get(date)!
        day.details.push(row)
        const name = row.costTypeName || row.incomesTypeName || ''
        const found = day.types.find((t) => t.name === name)
        if (found) found.money += Number(row.money) || 0
        else day.types.push({ name, money: Number(row.money) || 0 })
      }
      return Array.from(grouped.values())
    })
    const last = rows[rows.length - 1]
    if (last) oldestRef.current = { date: last.date, id: last.id }
    else if (reset) oldestRef.current = null
  }

  async function load(mode: 'latest' | 'older' | 'anchor' = 'latest', extra?: Record<string, unknown>) {
    if (mode === 'older') {
      if (loadingRef.current || !oldestRef.current) return
    } else {
      oldestRef.current = null
      listTokenRef.current += 1
    }
    const token = listTokenRef.current
    loadingRef.current = true
    setLoading(true)
    try {
      const res = await getRecordList(buildParams(mode, extra))
      if (token !== listTokenRef.current) return
      if (res.retCode !== 0) {
        toast.error(res.message ? `查询交易明细失败，${res.message}` : '查询失败')
        return
      }
      const data = res.data as any
      const rows = (data?.datas || []) as any[]
      appendRows(rows, mode !== 'older')
      hasOlderRef.current = !!data?.hasOlder
      setHasOlder(hasOlderRef.current)
      setFetched(true)
      if (data?.monthSummaries) setMonthSummaries(data.monthSummaries)
      if (mode !== 'older') {
        requestAnimationFrame(() => {
          if (token === listTokenRef.current) void fillIfNeeded()
        })
      }
    } finally {
      if (token === listTokenRef.current) {
        loadingRef.current = false
        setLoading(false)
      }
    }
  }

  async function fillIfNeeded() {
    const wrap = scrollRef.current
    if (!wrap || wrap.clientHeight <= 0 || loadingRef.current || !oldestRef.current || !hasOlderRef.current) return
    if (wrap.scrollHeight > wrap.clientHeight + 40) return
    const prev = oldestRef.current
    await load('older')
    if (oldestRef.current?.date === prev.date && oldestRef.current?.id === prev.id) return
    await fillIfNeeded()
  }

  /** 把指定日期滚到时间轴可视区域靠上位置 */
  function scrollToDate(date: string) {
    const wrap = scrollRef.current
    const el = wrap?.querySelector(`[data-date="${date}"]`) as HTMLElement | null
    if (!wrap || !el) return false
    const top = el.getBoundingClientRect().top - wrap.getBoundingClientRect().top + wrap.scrollTop
    wrap.scrollTop = Math.max(top - 12, 0)
    return true
  }

  useEffect(() => {
    const target = pendingLocateRef.current
    if (!target || loading) return
    pendingLocateRef.current = null
    const frame = requestAnimationFrame(() => {
      if (scrollToDate(target)) return
      const nearest = days.find((day) => day.date <= target) || days[days.length - 1]
      if (nearest && scrollToDate(nearest.date)) {
        toast.info('该日期暂无明细，已定位到最近记录')
      } else if (!days.length) {
        toast.info('该日期暂无明细')
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [days, collapsed, loading])

  async function locateToDate() {
    if (!locateDate) {
      toast.warning('请选择日期')
      return
    }
    const month = dayjs(locateDate).format('YYYY-MM')
    pendingLocateRef.current = formatDate(locateDate)
    setCollapsed((prev) => {
      const next = new Set(prev)
      next.delete(month)
      return next
    })
    await load('anchor', { anchorDate: dayEndTs(locateDate) })
  }

  useEffect(() => {
    oldestRef.current = null
    setDays([])
    if (billId) void load('latest')
  }, [billId, type, search.costTypeId, search.incomesTypeId])

  const months: MonthGroup[] = useMemo(() => {
    const byMonth = new Map<string, DayGroup[]>()
    for (const day of days) {
      const month = day.date.slice(0, 7)
      if (!byMonth.has(month)) byMonth.set(month, [])
      byMonth.get(month)!.push(day)
    }
    const keys = monthSummaries.length ? monthSummaries.map((m) => m.month) : Array.from(byMonth.keys())
    return keys
      .filter((month) => byMonth.has(month) || monthSummaries.some((m) => m.month === month))
      .map((month) => {
        const sum = monthSummaries.find((m) => m.month === month)
        const monthDays = byMonth.get(month) || []
        return {
          month,
          label: month ? `${month.slice(0, 4)}年${Number(month.slice(5))}月` : month,
          count: sum?.count ?? monthDays.reduce((n, d) => n + d.details.length, 0),
          money: sum?.money ?? monthDays.reduce((n, d) => n + d.details.reduce((s, r) => s + Number(r.money || 0), 0), 0),
          days: monthDays,
        }
      })
  }, [days, monthSummaries])

  function belongBg(ids: string[] = []) {
    if (!ids.length) return '#fffcf8'
    if (ids.length > 1) return MULTI_BELONG_BG
    const index = members.findIndex((u) => u.id === ids[0])
    if (index >= 0) return BELONG_PALETTE[index % BELONG_PALETTE.length]
    return BELONG_PALETTE[0]
  }

  function canManage(detail: { userId?: string }) {
    const mine = String(me?.userId || '')
    if (!mine) return false
    if (String(detail.userId || '') === mine) return true
    const stillHere = members.some((item) => String(item.id) === String(detail.userId || ''))
    return !stillHere && String(bill?.creator || bill?.creatorId) === mine
  }

  async function onExport() {
    const res = await exportData(buildParams('latest'))
    if (res.retCode !== 0 || !(res.data as any)?.blob) {
      toast.error(res.message || '导出失败')
      return
    }
    const url = URL.createObjectURL((res.data as any).blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `记账信息${dayjs().format('YYYYMMDDHHmmss')}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className={`pc-record${type === 2 ? ' is-income' : ''}`}>
      <div className="timeline-container">
        <div className="locate-bar">
          <span className="locate-label">定位日期</span>
          <DatePicker
            value={locateDate ? dayjs(locateDate) : null}
            onChange={(_, s) => setLocateDate(pickerString(s))}
            placeholder="请选择日期"
            allowClear
            getPopupContainer={() => document.body}
          />
          <Button type="primary" size="small" onClick={() => void locateToDate()}>
            定位
          </Button>
        </div>
        <div
          ref={scrollRef}
          className="timeline-scroll"
          onScroll={(e) => {
            const el = e.currentTarget
            if (loading || !hasOlderRef.current || !oldestRef.current) return
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) void load('older')
          }}
        >
          {months.map((month) => (
            <div key={month.month} className="month-group">
              <div
                className="month-header"
                onClick={() => {
                  const next = new Set(collapsed)
                  if (next.has(month.month)) next.delete(month.month)
                  else next.add(month.month)
                  setCollapsed(next)
                }}
              >
                <span className="month-label">{month.label}</span>
                <span className="month-summary">
                  {month.count} 笔 · {Number(month.money).toFixed(2)}
                </span>
              </div>
              {collapsed.has(month.month)
                ? null
                : month.days.map((day, dayIndex) => (
                    <div key={day.date} data-date={day.date} className={`day-item${dayIndex % 2 === 1 ? ' is-reverse' : ''}`}>
                      <div className="decorate">
                        <div className="line" />
                        <div className="circle" />
                      </div>
                      <div className="date">
                        {day.date} {day.week}
                      </div>
                      <div className="types">
                        {day.types.map((t) => (
                          <div key={t.name} className="type-item">
                            {t.name}: <span>{t.money.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="detail">
                        {day.details.map((detail) => {
                          const name = type === 1 ? detail.costTypeName : detail.incomesTypeName
                          const icon = resolveCategoryIcon(name)
                          return (
                            <div
                              key={detail.id}
                              className={`detail-item${detail.reimbursement !== 0 ? ' gray-background' : ''}`}
                              style={{ ['--belong-bg' as string]: belongBg(detail.belongUserIds) }}
                            >
                              <div className="top">
                                <div className="top-main">
                                  <div className="cat-badge">
                                    {icon.iconClass ? <i className={`iconfont ${icon.iconClass}`} /> : icon.short}
                                  </div>
                                  <div className="top-text">
                                    <span className="cat-name">{name}</span>
                                    <span className="sep">·</span>
                                    <span className="belong-user">{detail.belongUserName}</span>
                                    {type === 1 && detail.payMethodName ? <span className="pay-tip">{detail.payMethodName}</span> : null}
                                  </div>
                                </div>
                                <div className="money">{detail.money}</div>
                              </div>
                              <div className="remark-container">
                                <div className="remark">
                                  <span>{detail.remark}</span>
                                  {detail.images?.length ? (
                                    <button type="button" className="photo-link" onClick={() => setPhotoRow(detail)}>
                                      查看照片 {detail.images.length}
                                    </button>
                                  ) : null}
                                </div>
                                {canManage(detail) ? (
                                  <div className="operate">
                                    <button type="button" onClick={() => setEditRow(detail)}>
                                      编辑
                                    </button>
                                    <button
                                      type="button"
                                      className="text-[var(--ledger-expense)]"
                                      onClick={() => {
                                        Modal.confirm({
                                          title: '您确定要删除吗？',
                                          content: '删除后数据将无法恢复',
                                          okText: '确定',
                                          cancelText: '取消',
                                          onOk: async () => {
                                            const res = await delMut.mutateAsync({ id: detail.id })
                                            if (res.retCode === 0) {
                                              toast.success('删除交易明细成功')
                                              void load('latest')
                                            } else toast.error(res.message ? `删除交易明细失败，${res.message}` : '删除失败')
                                          },
                                        })
                                      }}
                                    >
                                      删除
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
            </div>
          ))}
          {loading ? <div className="tips-label">正在加载数据...</div> : null}
          {fetched && !loading && !hasOlder ? <div className="tips-label">没有更多了</div> : null}
        </div>
      </div>
      <aside className="header">
        <div className="type-box">
          <button type="button" className={type === 1 ? 'active' : ''} onClick={() => setType(1)}>
            支出
          </button>
          <button type="button" className={type === 2 ? 'active' : ''} onClick={() => setType(2)}>
            收入
          </button>
        </div>
        {showAdd ? (
          <RecordForm
            billId={billId}
            type={type}
            members={members}
            costTypes={costTypes.filter((t) => !t.hidden)}
            incomeTypes={incomeTypes.filter((t) => !t.hidden)}
            selfId={String(me?.userId || '')}
            onCancel={() => setShowAdd(false)}
            onSaved={() => {
              setShowAdd(false)
              void load('latest')
            }}
          />
        ) : (
          <Form className="record-query" layout="vertical" colon={false}>
            <Form.Item label="开始日期">
              <DatePicker
                className="w-full"
                value={beginDate ? dayjs(beginDate) : null}
                onChange={(_, s) => setBeginDate(pickerString(s))}
                placeholder="请选择"
                allowClear
                disabledDate={(d) => (endDate ? d.isAfter(dayjs(endDate), 'day') : false)}
                getPopupContainer={() => document.body}
              />
            </Form.Item>
            <Form.Item label="结束日期">
              <DatePicker
                className="w-full"
                value={endDate ? dayjs(endDate) : null}
                onChange={(_, s) => setEndDate(pickerString(s))}
                placeholder="请选择"
                allowClear
                disabledDate={(d) => (beginDate ? d.isBefore(dayjs(beginDate), 'day') : false)}
                getPopupContainer={() => document.body}
              />
            </Form.Item>
            <Form.Item label="记账人">
              <Select
                className="w-full"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="请选择"
                value={userId || undefined}
                onChange={(v) => setUserId(v || '')}
                options={members.map((m) => ({ value: m.id, label: m.nickName || m.name }))}
                getPopupContainer={() => document.body}
              />
            </Form.Item>
            {type === 1 ? (
              <Form.Item label="支出类型">
                <Select
                  className="w-full"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="请选择"
                  value={costTypeId || undefined}
                  onChange={(v) => setCostTypeId(v || '')}
                  options={costTypes.filter((t) => !t.hidden).map((t) => ({ value: t.id, label: t.name }))}
                  getPopupContainer={() => document.body}
                />
              </Form.Item>
            ) : (
              <Form.Item label="收入类型">
                <Select
                  className="w-full"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="请选择"
                  value={incomesTypeId || undefined}
                  onChange={(v) => setIncomesTypeId(v || '')}
                  options={incomeTypes.filter((t) => !t.hidden).map((t) => ({ value: t.id, label: t.name }))}
                  getPopupContainer={() => document.body}
                />
              </Form.Item>
            )}
            <Form.Item label="归属人">
              <Select
                className="w-full"
                showSearch
                optionFilterProp="label"
                placeholder="请选择"
                value={belongUserId || 'ALL'}
                onChange={(v) => setBelongUserId(v === 'ALL' ? '' : v)}
                options={[{ value: 'ALL', label: '全部' }, ...members.map((m) => ({ value: m.id, label: m.nickName || m.name }))]}
                getPopupContainer={() => document.body}
              />
            </Form.Item>
            <Form.Item label="内容">
              <Input value={remark} placeholder="请输入" allowClear onChange={(e) => setRemark(e.target.value)} />
            </Form.Item>
            {type === 1 ? (
              <Form.Item label="金额范围">
                <div className="range-row">
                  <Select
                    value={condition}
                    onChange={setCondition}
                    options={CONDITIONS.map((c) => ({ value: c.id, label: c.name }))}
                    getPopupContainer={() => document.body}
                  />
                  <div className="range-money">
                    <InputNumber
                      style={{ width: '100%' }}
                      min={0}
                      precision={2}
                      step={0.01}
                      controls={false}
                      value={rangeMoney === '' ? null : Number(rangeMoney)}
                      onChange={(v) => setRangeMoney(v == null ? '0' : String(v))}
                    />
                  </div>
                </div>
              </Form.Item>
            ) : null}
            <Form.Item className="form-actions">
              <div className="side-actions">
                <Button onClick={() => void load('latest')}>查询</Button>
                <Button onClick={() => void onExport()}>导出</Button>
                <Button onClick={() => setShowAdd(true)}>新增</Button>
              </div>
            </Form.Item>
            <Form.Item className="form-actions">
              <div className="side-actions">
                <Button onClick={() => { setBatchSeed(undefined); setBatchOpen(true) }}>批量解析</Button>
                <Button onClick={() => setImageOpen(true)}>账单截图解析</Button>
              </div>
            </Form.Item>
          </Form>
        )}
      </aside>
      <Modal
        title="编辑明细"
        className="edit-transaction-dialog"
        open={Boolean(editRow)}
        onCancel={() => setEditRow(null)}
        footer={null}
        width={430}
        destroyOnHidden
      >
        {editRow ? (
          <RecordForm
            billId={billId}
            type={type}
            members={members}
            costTypes={costTypes.filter((t) => !t.hidden)}
            incomeTypes={incomeTypes.filter((t) => !t.hidden)}
            selfId={String(me?.userId || '')}
            editing={editRow}
            onCancel={() => setEditRow(null)}
            onSaved={() => {
              setEditRow(null)
              void load('latest')
            }}
          />
        ) : null}
      </Modal>
      <RecordPhotos open={Boolean(photoRow)} detail={photoRow} canEdit={photoRow ? canManage(photoRow) : false} billId={billId} onOpenChange={(v) => !v && setPhotoRow(null)} onChanged={() => void load('latest')} />
      <RecordBatchParse
        open={batchOpen}
        billId={billId}
        members={members}
        costTypes={costTypes}
        incomeTypes={incomeTypes}
        selfId={String(me?.userId || '')}
        seedRows={batchSeed}
        onOpenChange={(v) => {
          setBatchOpen(v)
          if (!v) setBatchSeed(undefined)
        }}
        onSaved={() => void load('latest')}
      />
      <RecordImageParse
        open={imageOpen}
        billId={billId}
        onOpenChange={setImageOpen}
        onParsed={(rows) => {
          setBatchSeed(rows)
          setBatchOpen(true)
        }}
      />
    </div>
  )
}
