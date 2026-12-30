import { displayCatalogName } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  Button,
  DatePicker,
  Empty,
  Input,
  List,
  NavBar,
  Picker,
  Toast,
} from 'antd-mobile'
import { getBillDetail } from '@/api/bill'
import { getRecordList } from '@/api/transaction'
import { isolatePhotoTap, sortedViewUrls, usePhotoViewer } from '@/components/PhotoViewer'
import { useSessionStore } from '@/stores/session'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { groupRecords, type DayGroup, type RecordItem } from '@/utils/records'
import dayjs from 'dayjs'

const PAGE_SIZE = 20


const MIN_DATE = new Date(2018, 0, 1)

function fmtDay(value: Date) {
  return dayjs(value).format('YYYY-MM-DD')
}

export default function RecordSearchView() {
  const { t, i18n } = useTranslation('record')
  const locale = i18n.language === 'en-US' ? 'en-US' : 'zh-CN'
  const CONDITION_COLUMNS = useMemo(() => [[
    { label: t('search.cond.gte'), value: 'gte' },
    { label: t('search.cond.gt'), value: 'gt' },
    { label: t('search.cond.eq'), value: 'eq' },
    { label: t('search.cond.lte'), value: 'lte' },
    { label: t('search.cond.lt'), value: 'lt' },
  ]], [t])
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const userId = useSessionStore((s) => s.userInfo?.userId) || ''

  const [billId, setBillId] = useState(String(searchParams.get('billId') || ''))
  const [type, setType] = useState(1)
  const [beginDate, setBeginDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [remark, setRemark] = useState('')
  const [belongUserId, setBelongUserId] = useState('')
  const [belongUserName, setBelongUserName] = useState(() => t('common:all'))
  const [categoryId, setCategoryId] = useState('')
  const [categoryName, setCategoryName] = useState(() => t('allCategories'))
  const [conditionId, setConditionId] = useState('gte')
  const [conditionName, setConditionName] = useState(() => t('search.cond.gte'))
  const [rangeMoney, setRangeMoney] = useState('')

  const [users, setUsers] = useState<{ id: string; name: string }[]>([])
  const [costTypes, setCostTypes] = useState<any[]>([])
  const [incomesTypes, setIncomesTypes] = useState<any[]>([])

  const [showBegin, setShowBegin] = useState(false)
  const [showEnd, setShowEnd] = useState(false)
  const [showUsers, setShowUsers] = useState(false)
  const [showCategory, setShowCategory] = useState(false)
  const [showCondition, setShowCondition] = useState(false)

  const [groups, setGroups] = useState<DayGroup[]>([])
  const [finished, setFinished] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const photos = usePhotoViewer()
  const listEl = useRef<HTMLDivElement | null>(null)
  const loadingRef = useRef(false)
  const finishedRef = useRef(false)
  const pageIndexRef = useRef(1)
  const recordsRef = useRef<RecordItem[]>([])
  const usersRef = useRef<{ id: string; name: string }[]>([])
  const creatorIdRef = useRef('')
  const userIdRef = useRef(userId)
  userIdRef.current = userId
  const filtersRef = useRef({
    billId,
    type,
    beginDate,
    endDate,
    remark,
    belongUserId,
    categoryId,
    conditionId,
    rangeMoney,
  })
  filtersRef.current = {
    billId,
    type,
    beginDate,
    endDate,
    remark,
    belongUserId,
    categoryId,
    conditionId,
    rangeMoney,
  }

  const maxDate = useMemo(() => new Date(), [])

  const userColumns = useMemo(
    () => [
      [{ label: t('common:all'), value: '' }, ...users.map((u) => ({ label: u.name, value: u.id }))],
    ],
    [users, t],
  )

  const categoryColumns = useMemo(() => {
    const list = type === 2 ? incomesTypes : costTypes
    return [
      [
        { label: t('allCategories'), value: '' },
        ...list.filter((c) => !c.isDel && !c.hidden).map((c) => ({ label: displayCatalogName(c, locale), value: c.id })),
      ],
    ]
  }, [type, incomesTypes, costTypes, t, locale])

  function rebuildGroups(list: RecordItem[]) {
    setGroups(groupRecords(list, userIdRef.current, usersRef.current, creatorIdRef.current))
  }

  function onType(next: number) {
    setType(next === 2 ? 2 : 1)
    setCategoryId('')
    setCategoryName(t('allCategories'))
  }

  async function load(reset: boolean) {
    if (loadingRef.current) return
    if (!reset && finishedRef.current) return
    const page = reset ? 1 : pageIndexRef.current
    const f = filtersRef.current
    loadingRef.current = true
    setLoading(true)
    try {
      const data: any = {
        billId: f.billId,
        type: f.type,
        pageIndex: page,
        pageSize: PAGE_SIZE,
        remark: f.remark,
        belongUserIds: f.belongUserId ? [f.belongUserId] : [],
        condition: f.conditionId,
        rangeMoney: Number(f.rangeMoney || 0),
      }
      if (f.beginDate) data.beginDate = dayStartTs(f.beginDate)
      if (f.endDate) data.endDate = dayEndTs(f.endDate)
      if (f.type === 1) data.costTypeId = f.categoryId
      else data.incomesTypeId = f.categoryId
      const res = await getRecordList(data)
      if (res.retCode !== 0 || !res.data) {
        if (reset) {
          recordsRef.current = []
          setGroups([])
        }
        return
      }
      const incoming = (res.data.datas || []) as RecordItem[]
      const nextRecords = reset ? incoming : recordsRef.current.concat(incoming)
      recordsRef.current = nextRecords
      const total = Number(res.data.total || 0)
      pageIndexRef.current = page + 1
      const done = nextRecords.length >= total
      finishedRef.current = done
      setFinished(done)
      rebuildGroups(nextRecords)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  function onSearch() {
    recordsRef.current = []
    setGroups([])
    pageIndexRef.current = 1
    setFinished(false)
    finishedRef.current = false
    setSearched(true)
    void load(true)
  }

  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget
    if (!el || loadingRef.current || finishedRef.current) return
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
      void load(false)
    }
  }

  function onEdit(item: RecordItem) {
    if (photos.isOpen) return
    if (!item.canManage) {
      Toast.show({ content: t('detail.onlyEditOwn') })
      return
    }
    sessionStorage.setItem('editingRecord', JSON.stringify(item))
    navigate(`/record/edit?billId=${billId}`)
  }

  function onPreviewImages(record: RecordItem) {
    photos.open(sortedViewUrls(record.images))
  }

  useEffect(() => {
    async function boot() {
      let id = billId
      if (!id) {
        id = String(searchParams.get('billId') || '')
        setBillId(id)
      }
      if (!id) return
      const res = await getBillDetail(id)
      let nextUsers: { id: string; name: string }[] = []
      let nextCreator = ''
      let nextCost: any[] = []
      let nextIncomes: any[] = []
      if (res.retCode === 0 && res.data) {
        nextUsers = (res.data.users || []).map((u: any) => ({ id: u.id, name: u.name }))
        nextCreator = res.data.creator || ''
        nextCost = res.data.costTypes || []
        nextIncomes = res.data.incomesTypes || []
        usersRef.current = nextUsers
        creatorIdRef.current = nextCreator
        setUsers(nextUsers)
        setCostTypes(nextCost)
        setIncomesTypes(nextIncomes)
      }

      const q = searchParams
      let nextType = 1
      if (q.get('type') === '1' || q.get('type') === '2') nextType = Number(q.get('type'))
      setType(nextType)
      const qBegin = q.get('beginDate') || ''
      const qEnd = q.get('endDate') || ''
      if (qBegin) setBeginDate(qBegin)
      if (qEnd) setEndDate(qEnd)
      const qBelong = q.get('belongUserId') || ''
      if (qBelong) {
        setBelongUserId(qBelong)
        const hitUser = nextUsers.find((u) => u.id === qBelong)
        setBelongUserName(hitUser?.name || t('selectedMember'))
      }
      const qCostTypeId = q.get('costTypeId') || ''
      const qIncomesTypeId = q.get('incomesTypeId') || ''
      const qCategoryId = nextType === 2 ? qIncomesTypeId || qCostTypeId : qCostTypeId
      let nextCategoryName = t('allCategories')
      if (qCategoryId) {
        setCategoryId(qCategoryId)
        const list = nextType === 2 ? nextIncomes : nextCost
        const hit = list.find((c: any) => c.id === qCategoryId)
        nextCategoryName = hit ? displayCatalogName(hit, locale) : t('selectedCategory')
        setCategoryName(nextCategoryName)
      }
      filtersRef.current = {
        ...filtersRef.current,
        billId: id,
        type: nextType,
        beginDate: qBegin,
        endDate: qEnd,
        belongUserId: qBelong,
        categoryId: qCategoryId,
      }
      if (q.get('autoSearch') === '1' || qBegin || qBelong || qCategoryId) {
        setSearched(true)
        void load(true)
      }
    }
    void boot()
    // 仅进入时读 query 并可能自动搜索
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const beginValue = beginDate ? dayjs(beginDate).toDate() : new Date()
  const endValue = endDate ? dayjs(endDate).toDate() : new Date()

  return (
    <div className="record-search">
      <NavBar onBack={() => navigate(-1)}>{t('search.title')}</NavBar>

      <div className="record-search__filters">
        <div className="record-search__types">
          <button
            type="button"
            className={`record-search__type${type === 1 ? ' on' : ''}`}
            onClick={() => onType(1)}
          >
            {t('expense')}
          </button>
          <button
            type="button"
            className={`record-search__type${type === 2 ? ' on' : ''}`}
            onClick={() => onType(2)}
          >
            {t('income')}
          </button>
        </div>

        <List>
          <List.Item extra={beginDate || t('search.selectPlaceholder')} clickable arrow onClick={() => setShowBegin(true)}>
            {t('search.beginDate')}
          </List.Item>
          <List.Item extra={endDate || t('search.selectPlaceholder')} clickable arrow onClick={() => setShowEnd(true)}>
            {t('search.endDate')}
          </List.Item>
          <List.Item extra={<Input value={remark} placeholder={t('search.remarkPlaceholder')} clearable onChange={setRemark} />}>
            {t('search.content')}
          </List.Item>
          <List.Item extra={belongUserName} clickable arrow onClick={() => setShowUsers(true)}>
            {t('search.belong')}
          </List.Item>
          <List.Item extra={categoryName} clickable arrow onClick={() => setShowCategory(true)}>
            {t('search.category')}
          </List.Item>
          <List.Item extra={conditionName} clickable arrow onClick={() => setShowCondition(true)}>
            {t('search.amount')}
          </List.Item>
          <List.Item extra={<Input type="number" value={rangeMoney} placeholder={t('search.valuePlaceholder')} clearable onChange={setRangeMoney} />}>
            {t('search.value')}
          </List.Item>
        </List>

        <div className="record-search__btn">
          <Button block color="primary" onClick={onSearch}>
            {t('common:search')}
          </Button>
        </div>
      </div>

      {searched ? (
        <div className="record-search__list" onScroll={onScroll} ref={listEl}>
          {!loading && !groups.length ? <Empty description={t('search.empty')} /> : null}
          {groups.map((group) => (
            <div key={group.date}>
              <div className="record-search__day">
                {group.date} {group.week}  {t('incomeShort')} {group.incomes}  {t('expenseShort')} {group.cost}
              </div>
              {group.arr.map((record) => (
                <div
                  key={record.id}
                  className={`record-search__row${record.mine ? ' mine' : ''}`}
                  style={record.belongBg ? { backgroundColor: record.belongBg } : undefined}
                  onClick={() => onEdit(record)}
                >
                  <div className="record-search__cat-badge">
                    {record.categoryIconClass ? (
                      <i className={`iconfont ${record.categoryIconClass}`} />
                    ) : (
                      <span>{record.categoryShort}</span>
                    )}
                  </div>
                  <div className="record-search__row-main">
                    <div className="record-search__title">
                      <span className="record-search__cat-name">{record.category}</span>
                      <span className="record-search__sep">·</span>
                      <span className="record-search__belong">{!record.belongUserIds?.length || record.belongUserName === '全部' ? t('common:all') : record.belongUserName}</span>
                      {record.mine ? <span className="record-search__mine-tag">{t('meTag')}</span> : null}
                    </div>
                    {record.remark ? <div className="record-search__remark">{record.remark}</div> : null}
                    {record.images && record.images.length ? (
                      <button
                        type="button"
                        className="record-search__photo-entry"
                        onPointerDown={isolatePhotoTap}
                        onTouchStart={isolatePhotoTap}
                        onClick={(e) => {
                          isolatePhotoTap(e)
                          e.preventDefault()
                          onPreviewImages(record)
                        }}
                      >
                        {t('viewPhotos', { count: record.images.length })}
                      </button>
                    ) : null}
                  </div>
                  <div className={`record-search__money ${record.type === 1 ? 'cost' : 'income'}`}>
                    {record.moneyText}
                  </div>
                </div>
              ))}
            </div>
          ))}
          {loading ? <div className="record-search__list-tip">{t('common:loading')}</div> : null}
          {!loading && finished && groups.length ? (
            <div className="record-search__list-tip">{t('noMore')}</div>
          ) : null}
        </div>
      ) : null}

      <DatePicker
        title={t('search.beginDate')}
        visible={showBegin}
        value={beginValue}
        min={MIN_DATE}
        max={maxDate}
        precision="day"
        onClose={() => setShowBegin(false)}
        onConfirm={(val) => {
          setBeginDate(fmtDay(val))
          setShowBegin(false)
        }}
      />
      <DatePicker
        title={t('search.endDate')}
        visible={showEnd}
        value={endValue}
        min={MIN_DATE}
        max={maxDate}
        precision="day"
        onClose={() => setShowEnd(false)}
        onConfirm={(val) => {
          setEndDate(fmtDay(val))
          setShowEnd(false)
        }}
      />
      <Picker
        title={t('search.belong')}
        columns={userColumns}
        visible={showUsers}
        onClose={() => setShowUsers(false)}
        onConfirm={(val, extend) => {
          setBelongUserId(String(val[0] ?? ''))
          setBelongUserName(String(extend.items[0]?.label || t('common:all')))
          setShowUsers(false)
        }}
      />
      <Picker
        title={t('search.category')}
        columns={categoryColumns}
        visible={showCategory}
        onClose={() => setShowCategory(false)}
        onConfirm={(val, extend) => {
          setCategoryId(String(val[0] ?? ''))
          setCategoryName(String(extend.items[0]?.label || t('allCategories')))
          setShowCategory(false)
        }}
      />
      <Picker
        title={t('search.amountConditionTitle')}
        columns={CONDITION_COLUMNS}
        visible={showCondition}
        onClose={() => setShowCondition(false)}
        onConfirm={(val, extend) => {
          setConditionId(String(val[0] || 'gte'))
          setConditionName(String(extend.items[0]?.label || t('search.cond.gte')))
          setShowCondition(false)
        }}
      />

      {photos.node}

      <style>{`
        .record-search {
          display: flex;
          flex-direction: column;
          height: 100vh;
          background: #f7f8fa;
        }
        .record-search__filters { flex-shrink: 0; background: #fff; }
        .record-search__types { display: flex; align-items: center; background: #fff; }
        .record-search__type {
          flex: 1;
          margin: 0;
          padding: 0;
          line-height: 36px;
          text-align: center;
          color: #666;
          font-size: 15px;
          background: transparent;
          border: none;
        }
        .record-search__type.on { color: #1f6f5b; font-weight: 600; }
        .record-search__btn { padding: 8px 12px 12px; background: #fff; }
        .record-search__list {
          flex: 1;
          height: 0;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
        }
        .record-search__day { padding: 8px 12px; color: #888; font-size: 12px; }
        .record-search__row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 0 12px 6px;
          padding: 10px 12px;
          background: #fff;
          border-radius: 6px;
        }
        .record-search__row.mine { box-shadow: inset 3px 0 0 #1f6f5b; }
        .record-search__cat-badge {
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
        .record-search__cat-badge .iconfont { font-size: 16px; line-height: 1; }
        .record-search__row-main { min-width: 0; flex: 1; padding-right: 8px; }
        .record-search__title {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          font-size: 14px;
          color: #323233;
          line-height: 1.35;
        }
        .record-search__cat-name, .record-search__belong {
          max-width: 46%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .record-search__sep { margin: 0 4px; color: #9aa193; font-weight: 400; }
        .record-search__mine-tag {
          flex-shrink: 0;
          margin-left: 6px;
          padding: 0 5px;
          color: #1f6f5b;
          font-size: 10px;
          line-height: 16px;
          background: #e7f3ef;
          border-radius: 4px;
          font-weight: 400;
        }
        .record-search__remark {
          margin-top: 3px;
          color: #999;
          font-size: 12px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .record-search__photo-entry {
          display: inline;
          margin: 4px 0 0;
          padding: 0;
          border: none;
          background: none;
          color: #1f6f5b;
          font-size: 12px;
          line-height: 1.4;
          touch-action: manipulation;
        }
        .record-search__money { flex-shrink: 0; font-weight: 600; font-size: 15px; }
        .record-search__money.cost { color: #c2413a; }
        .record-search__money.income { color: #1f7a4d; }
        .record-search__list-tip { padding: 12px; text-align: center; color: #999; font-size: 12px; }
      `}</style>
    </div>
  )
}
