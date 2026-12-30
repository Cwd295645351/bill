import { useTranslation } from 'react-i18next'
import i18n, { useLocale } from '@/i18n'
import { Select } from 'antd'
import { Fragment } from 'react'
import { editAsset } from '@/api/asset'
import { formatMoney, fourLabel, getFourMoneyTypes, rawNote } from '@/components/asset/shared'
import type { FourMoneyAsset, FourMoneySummary } from '@/components/asset/types'
import { notifyFail, reloadAssets, useFourMoney } from '@/queries/asset'

const ORDER = ['living', 'steady', 'longterm', 'insurance']
const COMPARE_SLICES = [
  { key: 'living', color: '#1f6f5b' },
  { key: 'steady', color: '#3d8b74' },
  { key: 'longterm', color: '#c4893a' },
]

/** 三类对比的圆锥渐变与占比 */
function buildCompare(summary: FourMoneySummary) {
  const slices = COMPARE_SLICES.map((item) => ({ ...item, name: fourLabel(item.key), amount: Number(summary[item.key]?.amount) || 0 }))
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
    const id = item.memberId || item.member?.name || i18n.t('asset:unnamed')
    const bucket = buckets.get(id) || { key: id, name: item.member?.name || i18n.t('asset:unnamed'), amount: 0, assets: [] }
    bucket.amount += Number(item.latestAmount) || 0
    bucket.assets.push(item)
    buckets.set(id, bucket)
  }
  return [...buckets.values()].sort((left, right) => left.name.localeCompare(right.name, 'zh'))
}

export function AssetFour({ active, billId, memberId }: { active: boolean; billId: string; memberId: string }) {
  const { t } = useTranslation('asset')
  const locale = useLocale()
  void locale
  const FOUR_TYPES = getFourMoneyTypes()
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
    if (res.retCode !== 0) return notifyFail(res, t('four.updateCategoryFailed'))
    await reloadAssets(billId)
  }

  return (
    <section className="four-panel" style={active ? undefined : { display: 'none' }}>
      <div className="four-compare">
        <div>
          <h3>{t('four.compareTitle')}</h3>
          <div className="legend">{t('four.compareLegend')}</div>
        </div>
        {!compare.total ? (
          <div className="pie-empty">{t('four.empty')}</div>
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
              <h3>{fourLabel(key)}</h3>
              <div className="num">{formatMoney(bucket?.amount || 0)}</div>
              <div className="meta">
                {t('four.count', { count: bucket?.count || 0 })}
                {key === 'insurance' ? t('four.insuranceMeta', { premium: formatMoney(bucket?.totalPremium || 0) }) : ''}
              </div>
              <ul>
                {!assets.length ? (
                  <li>
                    <span>{t('four.empty')}</span>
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
                          {key === 'insurance' ? ` · ${item.insuranceCategory || t('four.otherCategory')}` : ''}
                          {item.isDebt ? t('four.debtSuffix') : ''}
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
