import { Select } from 'antd'
import { Fragment } from 'react'
import { editAsset } from '@/api/asset'
import { FOUR_TYPES, formatMoney, fourLabel, rawNote } from '@/components/asset/shared'
import type { FourMoneyAsset, FourMoneySummary } from '@/components/asset/types'
import { notifyFail, reloadAssets, useFourMoney } from '@/queries/asset'

const ORDER = ['living', 'steady', 'longterm', 'insurance']
const COMPARE_SLICES = [
  { key: 'living', name: '活钱', color: '#1f6f5b' },
  { key: 'steady', name: '稳健', color: '#3d8b74' },
  { key: 'longterm', name: '长期', color: '#c4893a' },
]

/** 三类对比的圆锥渐变与占比 */
function buildCompare(summary: FourMoneySummary) {
  const slices = COMPARE_SLICES.map((item) => ({ ...item, amount: Number(summary[item.key]?.amount) || 0 }))
  const total = slices.reduce((sum, item) => sum + item.amount, 0)
  let cursor = 0
  const stops = slices.map((item) => {
    const start = cursor
    cursor += total > 0 ? (item.amount / total) * 100 : 0
    return `${item.color} ${start}% ${cursor}%`
  })
  return {
    total,
    gradient: `conic-gradient(${stops.join(',')})`,
    slices: slices.map((item) => ({ ...item, percent: total > 0 ? ((item.amount / total) * 100).toFixed(1) : '0.0' })),
  }
}

/** 卡片内按成员分组 */
function groupByMember(assets: FourMoneyAsset[]) {
  const buckets = new Map<string, { key: string; name: string; amount: number; assets: FourMoneyAsset[] }>()
  for (const item of assets) {
    const id = item.memberId || item.member?.name || '未命名'
    const bucket = buckets.get(id) || { key: id, name: item.member?.name || '未命名', amount: 0, assets: [] }
    bucket.amount += Number(item.latestAmount) || 0
    bucket.assets.push(item)
    buckets.set(id, bucket)
  }
  return [...buckets.values()].sort((left, right) => left.name.localeCompare(right.name, 'zh'))
}

export function AssetFour({ active, billId, memberId }: { active: boolean; billId: string; memberId: string }) {
  const summary = useFourMoney(billId, memberId, active).data || {}
  const compare = buildCompare(summary)

  /** 只改四笔钱。金额用原币，避免被当成金额变化而新增盘点 */
  const move = async (item: FourMoneyAsset, fourMoneyType: string) => {
    const res = await editAsset({
      id: item.id,
      name: item.name,
      memberId: item.memberId,
      type: item.type,
      fourMoneyType,
      latestAmount: item.rawAmount ?? item.latestAmount,
      currency: item.currency || 'CNY',
      channel: item.isDebt ? '' : item.channel || '',
      turnaroundCycle: item.isDebt ? 'T+0' : item.turnaroundCycle || 'T+0',
      insuranceCategory: '',
      annualPremium: '',
    })
    if (res.retCode !== 0) return notifyFail(res, '修改分类失败')
    await reloadAssets(billId)
  }

  return (
    <section className="four-panel" style={active ? undefined : { display: 'none' }}>
      <div className="four-compare">
        <div>
          <h3>三类对比</h3>
          <div className="legend">只统计活钱、稳健、长期，已归入这三类的负债计入对应分类</div>
        </div>
        {!compare.total ? (
          <div className="pie-empty">暂无</div>
        ) : (
          <div className="pie-body">
            <div className="pie-disk" style={{ background: compare.gradient }} />
            <div className="pie-legend">
              {compare.slices.map((item) => (
                <span key={item.key}>
                  <i style={{ background: item.color }} />
                  {item.name} <b>{formatMoney(item.amount)}</b> {item.percent}%
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="cards">
        {ORDER.map((key) => {
          const bucket = summary[key]
          const assets = bucket?.assets || []
          return (
            <article key={key} className="card">
              <h3>{bucket?.name || fourLabel(key)}</h3>
              <div className="num">{formatMoney(bucket?.amount || 0)}</div>
              <div className="meta">
                {bucket?.count || 0} 笔
                {key === 'insurance' ? ` · 年交保费 ${formatMoney(bucket?.totalPremium || 0)} · 未填险种归入「其他」` : ''}
              </div>
              <ul>
                {!assets.length ? (
                  <li>
                    <span>暂无</span>
                    <span>0.00</span>
                  </li>
                ) : null}
                {groupByMember(assets).map((member) => (
                  <Fragment key={member.key}>
                    <li className="member-line">
                      <span>{member.name}</span>
                      <span>{formatMoney(member.amount)}</span>
                    </li>
                    {member.assets.map((item) => (
                      <li key={item.id} className="asset-line">
                        <span>
                          {item.name}
                          {key === 'insurance' ? ` · ${item.insuranceCategory || '其他'}` : ''}
                          {item.isDebt ? ' · 负债' : ''}
                        </span>
                        <Select
                          className="four-pick"
                          size="small"
                          value={key}
                          options={FOUR_TYPES}
                          onChange={(value) => {
                            if (value !== item.fourMoneyType) void move(item, value)
                          }}
                        />
                        <span>
                          {formatMoney(item.latestAmount)}
                          {rawNote(item.currency, item.rawAmount) ? (
                            <em className="fx">{rawNote(item.currency, item.rawAmount)}</em>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </Fragment>
                ))}
              </ul>
            </article>
          )
        })}
      </div>
    </section>
  )
}
