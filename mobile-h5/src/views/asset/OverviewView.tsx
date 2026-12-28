import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AssistantNavAction } from '@/components/assistant/AssistantNavAction'
import { NavBar, Popup } from 'antd-mobile'
import BookTabBar from '@/components/BookTabBar'
import type { AssetGroup, AssetRow } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import {
  useAssetMembersQuery,
  useAssetOverviewQuery,
  useAssetStatsQuery,
  useRetirePlanQuery,
} from '@/queries/asset'
import {
  ASSET_COLORS,
  changeClass,
  currencySymbol,
  dayLabel,
  deltaText,
  fixedAmount,
  memberBlocks,
  moneyText,
  orderedGroups,
  percentText,
  shortText,
  signedText,
  todayText,
} from '@/utils/asset-format'
import LedgerCard from './LedgerCard'
import './asset.css'

export default function OverviewView() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const memberId = view.memberId || undefined
  const membersQuery = useAssetMembersQuery(billId)
  const statsQuery = useAssetStatsQuery(billId, memberId)
  const overviewQuery = useAssetOverviewQuery(billId, memberId, view.compareDay || undefined)
  const retireQuery = useRetirePlanQuery({
    billId,
    memberId,
    incomeYears: 3,
    expenseYears: 3,
    skipIdle: '1',
  })
  const members = membersQuery.data || []
  const stats = statsQuery.data || null
  const overview = overviewQuery.data || null
  const retire = retireQuery.data || null
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [compareInput, setCompareInput] = useState('')
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareError, setCompareError] = useState('')
  const today = todayText()

  useEffect(() => {
    // 进入资产时绑定账本；离开 /asset 后的 reset 由路由层 AssetResetWatcher 处理
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
  }, [members, view.memberId, view.setMemberId])

  useEffect(() => {
    if (!view.compareDay) setCompareInput(overview?.defaultAsOf || '')
  }, [view.compareDay, overview?.defaultAsOf])

  const groups = useMemo(() => orderedGroups(stats), [stats])
  const empty = !groups.length
  const fixed = useMemo(() => fixedAmount(stats), [stats])
  const cardAsset = Math.max((overview?.assetAmount || 0) - (view.excludeFixed ? fixed : 0), 0)
  const cardNet = (overview?.netAmount || 0) - (view.excludeFixed ? fixed : 0)
  const assetBase = overview?.assetAmount || 0
  const debtBase = overview?.debtAmount || 0
  const hasBaseline = !!(view.compareDay || overview?.defaultAsOf)
  const compareDay = view.compareDay || overview?.defaultAsOf || ''
  const who = (() => {
    const name = members.find((item) => item.id === view.memberId)?.name
    return name ? `${name}的净资产` : '家庭净资产'
  })()
  const compareNote = hasBaseline ? '' : '还没有更早的盘点，卡片上的变化按没有变化显示。'
  const rateLine = overview
    ? `1 港币 = ${moneyText(overview.hkdRate)} 元，1 美元 = ${moneyText(overview.usdRate)} 元${overview.ratesSaved ? '' : '，当前是尚未保存的初始值'}`
    : ''
  const fourSlices = useMemo(() => {
    const rows = groups.flatMap((group) => group.assets).filter((row) => row.type !== 'debt')
    const names = [
      { key: 'living', name: '活钱' },
      { key: 'steady', name: '稳健' },
      { key: 'longterm', name: '长期' },
    ]
    const slices = names.map((item) => ({
      ...item,
      color: ASSET_COLORS[item.name],
      amount: rows.filter((row) => row.fourMoneyType === item.key).reduce((sum, row) => sum + Number(row.latestAmount || 0), 0),
    }))
    const total = slices.reduce((sum, item) => sum + item.amount, 0)
    return slices.map((item) => ({ ...item, share: total ? `${(item.amount / total) * 100}%` : '0%', percent: percentText(item.amount, total) }))
  }, [groups])
  const fourTotal = fourSlices.reduce((sum, item) => sum + item.amount, 0)
  const retireBrief = (() => {
    const plan = retire?.plan
    const current = retire?.netWorth
    if (!plan) return '还没有设置目标 · 含固定资产'
    return `目标 ${shortText(plan.amount, view.hideAmount)} · 当前 ${shortText(current, view.hideAmount)} · 含固定资产`
  })()

  const loading = membersQuery.isLoading || statsQuery.isLoading || overviewQuery.isLoading
  const error = compareError
    ? compareError
    : membersQuery.isError
      ? (membersQuery.error as Error).message || '无权查看该账本'
      : statsQuery.isError || overviewQuery.isError
        ? (statsQuery.error as Error)?.message || (overviewQuery.error as Error)?.message || '资产没有加载出来'
        : ''

  function groupChange(group: AssetGroup) {
    return group.assets.reduce((sum, row) => sum + (Number(row.change) || 0), 0)
  }
  function fx(row: AssetRow) {
    if (!row.currency || row.currency === 'CNY' || row.rawAmount == null) return ''
    return currencySymbol(row.currency) + moneyText(row.rawAmount, view.hideAmount)
  }
  function go(path: string) {
    navigate(`/bill/${billId}/asset/${path}`)
  }
  function openRecords(assetId: string) {
    navigate(`/bill/${billId}/asset/records?assetId=${encodeURIComponent(assetId)}`)
  }
  function pickMember(idValue: string) {
    view.setMemberId(idValue)
    view.setCompareDay('')
  }
  function toggle(name: string) {
    setOpen((prev) => ({ ...prev, [name]: !prev[name] }))
  }
  function applyCompare() {
    if (compareInput && compareInput > today) {
      setCompareError('对比日不能晚于今天')
      return
    }
    setCompareError('')
    view.setCompareDay(compareInput)
    setCompareOpen(false)
  }

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate('/bills', { replace: true })} right={<AssistantNavAction billId={billId} />}>家庭资产</NavBar>
      </div>
      <div className="a-members">
        <button type="button" className={!view.memberId ? 'on' : ''} onClick={() => pickMember('')}>
          全部
        </button>
        {members.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view.memberId === item.id ? 'on' : ''}
            onClick={() => pickMember(item.id)}
          >
            {item.name}
          </button>
        ))}
        <button type="button" className="a-manage" onClick={() => go('members')}>
          管理
        </button>
      </div>
      {error ? <p className="a-hint warn">{error}</p> : null}
      {!error && loading ? <p className="a-hint">加载中</p> : null}
      {!error && !loading && empty ? (
        <>
          <div className="empty">
            <div className="illus" />
            这个账本还没有资产
          </div>
          <div className="a-hint">资产按当前账本分开。没有登录账号的家人也可以先加到资产成员里。</div>
          <LedgerCard billId={billId} memberId={view.memberId} hidden={view.hideAmount} />
        </>
      ) : null}
      {!error && !loading && !empty ? (
        <>
          <section className="a-hero">
            <div className="a-hero-top">
              <div className="label">
                {who} · {view.excludeFixed ? '已移除固定资产' : '含固定资产'}
              </div>
              <span className="a-hero-actions">
                <button
                  type="button"
                  className={`a-switch${view.hideAmount ? ' on' : ''}`}
                  onClick={() => view.setHideAmount(!view.hideAmount)}
                >
                  {view.hideAmount ? '显示金额' : '隐藏金额'}
                </button>
                <button
                  type="button"
                  className={`a-switch${view.excludeFixed ? ' on' : ''}`}
                  onClick={() => view.setExcludeFixed(!view.excludeFixed)}
                >
                  移除固定资产
                </button>
              </span>
            </div>
            <div className="num">{signedText(cardNet, view.hideAmount)}</div>
            <div className="split">
              <div>
                <div className="k">总资产</div>
                <div className="v">{shortText(cardAsset, view.hideAmount)}</div>
              </div>
              <div>
                <div className="k">总负债</div>
                <div className="v">{shortText(overview?.debtAmount, view.hideAmount)}</div>
              </div>
            </div>
            <div className="a-fx">
              金额均为人民币。{rateLine}。外币按当前汇率折算，改汇率会重算已有月份。
              {view.excludeFixed ? '只从这张卡片的总资产和净资产里去掉固定资产，总负债、分组和其他页面不变。' : ''}
            </div>
          </section>
          <section className="a-card">
            <div className="a-top">
              <span className="a-title">较 {dayLabel(compareDay)}</span>
              <button type="button" className="a-link" style={{ margin: 0 }} onClick={() => setCompareOpen(true)}>
                更换对比日
              </button>
            </div>
            <div className="a-note">
              总资产{' '}
              <span className={`a-change ${changeClass(hasBaseline ? overview?.totalChange : 0)}`}>
                {deltaText(hasBaseline ? overview?.totalChange : 0, view.hideAmount)}
              </span>
              {'　'}总负债{' '}
              <span className={`a-change ${changeClass(hasBaseline ? overview?.debtChange : 0, true)}`}>
                {deltaText(hasBaseline ? overview?.debtChange : 0, view.hideAmount)}
              </span>
            </div>
            <div className="a-note">{compareNote}分组里每一笔比的是它自己的上一笔盘点，加总不必等于这里。</div>
          </section>
          <button type="button" className="a-card" onClick={() => go('four')}>
            <div className="a-top">
              <span className="a-title">四笔钱</span>
              <span className="a-link" style={{ margin: 0 }}>
                查看
              </span>
            </div>
            <div className="a-note">活钱、稳健、长期。保障单独看，不含负债</div>
            {fourTotal ? (
              <div className="a-mix">
                {fourSlices.map((item) => (
                  <i key={item.name} style={{ width: item.share, background: item.color }} />
                ))}
              </div>
            ) : (
              <div className="a-note">暂无活钱、稳健或长期</div>
            )}
            <div className="a-mix-legend">
              {fourSlices.map((item) => (
                <span key={item.name}>
                  <i style={{ background: item.color }} />
                  {item.name} {item.percent}
                </span>
              ))}
            </div>
          </button>
          <button type="button" className="a-card" onClick={() => go('month')}>
            <div className="a-top">
              <span className="a-title">月历</span>
              <span className="a-link" style={{ margin: 0 }}>
                查看
              </span>
            </div>
            <div className="a-note">按年看每一类的月末余额。和资产趋势分开，各图按自己的最大值拉伸。</div>
          </button>
          <button type="button" className="a-card" onClick={() => go('trend')}>
            <div className="a-top">
              <span className="a-title">资产趋势</span>
              <span className="a-link" style={{ margin: 0 }}>
                查看
              </span>
            </div>
            <div className="a-note">
              按月份或年份看一段区间。可选记账以来、今年、近 1/3/5 年和自定义。当前
              {view.excludeFixed ? '卡片已移除固定资产' : '含固定资产'}。
            </div>
          </button>
          <button type="button" className="a-card" onClick={() => go('retire')}>
            <div className="a-top">
              <span className="a-title">养老计划</span>
              <span className="a-link" style={{ margin: 0 }}>
                查看
              </span>
            </div>
            <div className="a-note">含收支推算，以及账户资产和目标进度的对比。</div>
            <div className="a-sub">{retireBrief}</div>
          </button>
          {groups.map((group) => (
            <section key={group.typeName} className="a-group">
              <button
                type="button"
                className={`a-ghead${group.typeName === '负债' ? ' debt' : ''}`}
                onClick={() => toggle(group.typeName)}
              >
                <span className="grow">
                  {open[group.typeName] ? '▾ ' : '▸ '}
                  {group.typeName}
                  <small>
                    占{group.typeName === '负债' ? '负债 ' : '资产 '}
                    {percentText(group.amount, group.typeName === '负债' ? debtBase : assetBase)} · 较上一笔{' '}
                    <span className={changeClass(groupChange(group), group.typeName === '负债')}>
                      {deltaText(groupChange(group), view.hideAmount)}
                    </span>
                  </small>
                </span>
                <span>{shortText(group.amount, view.hideAmount)}</span>
              </button>
              {open[group.typeName]
                ? memberBlocks(group.assets).map((block) => (
                    <div key={block.name}>
                      <div className="a-mhead">
                        <span className="grow">{block.name}</span>
                        <span>{moneyText(block.amount, view.hideAmount)}</span>
                      </div>
                      {block.rows.map((row) => (
                        <div key={row.id} className="a-arow">
                          <button type="button" className="grow" onClick={() => openRecords(row.id)}>
                            <div className="title">{row.name}</div>
                          </button>
                          <div className="a-amt">
                            {moneyText(row.latestAmount, view.hideAmount)}
                            {fx(row) ? <em>{fx(row)}</em> : null}
                            <em className={changeClass(row.change, !!row.isDebt || row.type === 'debt')}>
                              {deltaText(row.change, view.hideAmount)}
                            </em>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
                : null}
            </section>
          ))}
          <LedgerCard billId={billId} memberId={view.memberId} hidden={view.hideAmount} />
        </>
      ) : null}
      <div className="a-foot">
        <button type="button" className="primary" onClick={() => go('form')}>
          登记资产
        </button>
      </div>
      <BookTabBar billId={billId} active="asset" />
      <Popup
        visible={compareOpen}
        onMaskClick={() => setCompareOpen(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setCompareOpen(false)}>
            取消
          </button>
          <div className="sheet-title">更换对比日</div>
          <button type="button" className="confirm" onClick={applyCompare}>
            确定
          </button>
        </div>
        <div className="field">
          <label>对比日</label>
          <input value={compareInput} onChange={(e) => setCompareInput(e.target.value)} type="date" max={today} />
        </div>
        <div className="a-hint">留空后点确定，会回到上一笔盘点日。</div>
      </Popup>
    </div>
  )
}
