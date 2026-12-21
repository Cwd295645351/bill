import { useEffect, useMemo, useState } from 'react'
import { Popup } from 'antd-mobile'
import { useAssetViewStore } from '@/stores/asset-view'
import { useLedgerQuery } from '@/queries/asset'
import { changeClass, deltaText, moneyText } from '@/utils/asset-format'

export default function LedgerCard({
  billId,
  memberId,
  hidden,
}: {
  billId: string
  memberId: string
  hidden: boolean
}) {
  const ledgerYear = useAssetViewStore((s) => s.ledgerYear)
  const setLedgerYear = useAssetViewStore((s) => s.setLedgerYear)
  const year = ledgerYear || new Date().getFullYear()
  const query = useLedgerQuery(billId, year, memberId || undefined)
  const result = query.data || null
  const [open, setOpen] = useState(false)

  const years = useMemo(() => {
    const listed = (result?.years || []).filter((item) => Number.isFinite(item))
    return listed.length ? listed : [year]
  }, [result?.years, year])

  useEffect(() => {
    if (!years.includes(year)) setLedgerYear(years[years.length - 1])
  }, [years, year, setLedgerYear])

  const incomes =
    (result?.effectiveIncome || []).map((item) => `${item.name} ${moneyText(item.effectiveIncome, hidden)}`).join('、') ||
    '无'
  const rules = (result?.quantityRules || []).map((item) => `${item.name} ${item.quantity}${item.unitName}`).join('、')
  const rangeText = !result?.openingMonth || !result.endMonth ? '这一年没有记账' : `记账 ${result.openingMonth} 至 ${result.endMonth}`
  const assetSub =
    !result || result.assetChange == null
      ? '缺少盘点数据'
      : `${result.endMonth} ${money(result.closingAsset)} − ${result.openingMonth} ${money(result.openingAsset)}`
  const belong = !memberId
    ? '看全部时，每一笔收入和支出各记一次。'
    : result?.unmatched
      ? result.message || '该成员没有对应的记账账号。收入和支出按 0 计。资产变化仍按当前这些资产计算。'
      : '收入只计归属这名成员的收入。支出含只归属他的金额；有共同支出和公共支出时，按有效收入拆给他，与概览分账一致。'

  function money(value?: number | null) {
    return moneyText(value, hidden)
  }

  return (
    <section className="a-card a-ledger">
      <div className="a-top">
        <span className="a-title">年度收支对账</span>
        <button type="button" className="a-year" onClick={() => setOpen(true)}>
          {year} 年
        </button>
      </div>
      {query.isError ? <p className="a-note">{(query.error as Error).message || '对账没有加载出来'}</p> : null}
      {result ? (
        <>
          <div className="a-note">{rangeText}。今年统计到本月，已结束的年份统计到 12 月。没有按月明细。</div>
          <div className="a-stats">
            <div className="a-stat">
              <div className="k">记账总收入</div>
              <div className="n income">{money(result.income)}</div>
            </div>
            <div className="a-stat">
              <div className="k">记账总支出</div>
              <div className="n cost">{money(result.expense)}</div>
            </div>
            <div className="a-stat">
              <div className="k">收支结余</div>
              <div className={`n ${changeClass(result.surplus)}`}>{deltaText(result.surplus, hidden)}</div>
              <div className="sub">总收入 − 总支出</div>
            </div>
            <div className="a-stat">
              <div className="k">总资产变化</div>
              <div className={`n ${changeClass(result.assetChange)}`}>
                {result.assetChange == null ? '—' : deltaText(result.assetChange, hidden)}
              </div>
              <div className="sub">{assetSub}</div>
            </div>
            <div className="a-stat wide">
              <div className="k">
                差额{' '}
                {result.diff != null && !hidden ? (
                  <span className={`tag ${result.equal ? 'ok' : 'warn'}`}>{result.equal ? '相等' : '不相等'}</span>
                ) : null}
              </div>
              <div className={`n ${changeClass(result.diff)}`}>
                {result.diff == null ? '—' : deltaText(result.diff, hidden)}
              </div>
              <div className="sub">总资产变化 − 收支结余</div>
            </div>
          </div>
          <div className="a-note">
            同期净资产变化 {result.netChange == null ? '—' : deltaText(result.netChange, hidden)}
            。差额不为 0 时，常见原因是投资或房产估值涨跌、记账漏记或重复、资产没有及时盘点，以及还贷本金没有记成支出。这里的总资产含固定资产，不受「移除固定资产」影响。
            {belong}
          </div>
          {memberId && !result.unmatched ? (
            <div className="a-note">
              只归属他 {money(result.exclusive)}，共同支出拆分 {money(result.sharedShare)}，公共支出拆分 {money(result.publicShare)}
              。各人有效收入：{incomes}
            </div>
          ) : null}
          {result.quantityRules.length ? <div className="a-note">数量规则：{rules}</div> : null}
        </>
      ) : null}
      <Popup visible={open} onMaskClick={() => setOpen(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setOpen(false)}>
            取消
          </button>
          <div className="sheet-title">选择年份</div>
          <span />
        </div>
        <div className="sheet-list">
          {years.map((item) => (
            <button
              key={item}
              type="button"
              className={`sheet-item${item === year ? ' on' : ''}`}
              onClick={() => {
                setLedgerYear(item)
                setOpen(false)
              }}
            >
              {item} 年
            </button>
          ))}
        </div>
      </Popup>
    </section>
  )
}
