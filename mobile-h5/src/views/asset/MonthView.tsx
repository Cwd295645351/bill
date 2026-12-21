import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { NavBar } from 'antd-mobile'
import MonthBarChart from './MonthBarChart'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useMonthlyReportQuery } from '@/queries/asset'
import { ASSET_COLORS, changeClass, deltaText, moneyText, signedText } from '@/utils/asset-format'
import './asset.css'

const order = ['总资产', '总净资产', '流动资金', '投资理财', '固定资产', '应收款', '总负债']

export default function MonthView() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const nowYear = new Date().getFullYear()
  const [year, setYear] = useState(nowYear)
  const years = useMemo(() => Array.from({ length: 6 }, (_, index) => nowYear - index), [nowYear])
  const membersQuery = useAssetMembersQuery(billId)
  const reportQuery = useMonthlyReportQuery(billId, year, view.memberId || undefined)
  const members = membersQuery.data || []
  const report = reportQuery.data || null
  const limit = year === nowYear ? new Date().getMonth() + 1 : 12
  const error = reportQuery.isError ? (reportQuery.error as Error).message || '月历没有加载出来' : ''

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
  }, [members, view.memberId, view.setMemberId])

  const cards = order.map((name) => {
    const row = report?.[name]
    const values = (row?.monthlyData || []).slice(0, limit)
    const current = values[values.length - 1]
    const ytd = row?.yearChange
    return {
      name,
      color: ASSET_COLORS[name] || '#1f6f5b',
      current: current == null ? '—' : name === '总净资产' ? signedText(current, view.hideAmount) : moneyText(current, view.hideAmount),
      change: current == null ? '—' : deltaText(ytd, view.hideAmount),
      cls: changeClass(name === '总负债' && ytd != null ? -Number(ytd) : ytd),
      values,
    }
  })

  return (
    <div className="asset-screen sub">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>月历</NavBar>
      </div>
      <div className="a-members">
        <button type="button" className={!view.memberId ? 'on' : ''} onClick={() => view.setMemberId('')}>
          全部
        </button>
        {members.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view.memberId === item.id ? 'on' : ''}
            onClick={() => view.setMemberId(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <section className="a-card">
        <div className="a-range">
          {years.map((item) => (
            <button key={item} type="button" className={item === year ? 'on' : ''} onClick={() => setYear(item)}>
              {item}
            </button>
          ))}
        </div>
        <div className="a-note">
          {year} 年。{year === nowYear ? '今年只画到本月，高亮的是本月。' : '这一年画满 12 个月，高亮的是 12 月。'}
          没有盘点的月份留空。每一类按自己的最大值拉伸，和趋势不是同一张图。含固定资产。
        </div>
      </section>
      {error ? <p className="a-hint warn">{error}</p> : null}
      {cards.map((item) => (
        <section key={item.name} className="a-card">
          <div className="a-top">
            <span className="a-title">{item.name}</span>
            <b>{item.current}</b>
          </div>
          <div className="a-note">
            较年初 <span className={`a-change ${item.cls}`}>{item.change}</span>
          </div>
          <MonthBarChart values={item.values} color={item.color} highlight={limit} hidden={view.hideAmount} />
        </section>
      ))}
    </div>
  )
}
