import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation('asset')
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
    t('common:none')
  const rules = (result?.quantityRules || []).map((item) => `${item.name} ${item.quantity}${item.unitName}`).join('、')
  const rangeText = !result?.openingMonth || !result.endMonth ? t('ledger.noRecordsYear') : t('ledger.recordRange', { start: result.openingMonth, end: result.endMonth })
  const assetSub =
    !result || result.assetChange == null
      ? t('ledger.missingCheckins')
      : `${result.endMonth} ${money(result.closingAsset)} − ${result.openingMonth} ${money(result.openingAsset)}`
  const belong = !memberId
    ? t('ledger.allScopeNote')
    : result?.unmatched
      ? result.message || t('ledger.unmatchedDefault')
      : t('ledger.memberScopeNote')

  function money(value?: number | null) {
    return moneyText(value, hidden)
  }

  return (
    <section className="a-card a-ledger">
      <div className="a-top">
        <span className="a-title">{t('ledger.title')}</span>
        <button type="button" className="a-year" onClick={() => setOpen(true)}>
          {t('ledger.yearLabel', { year })}
        </button>
      </div>
      {query.isError ? <p className="a-note">{(query.error as Error).message || t('ledger.loadFailed')}</p> : null}
      {result ? (
        <>
          <div className="a-note">{rangeText}{t('ledger.rangeSuffix')}</div>
          <div className="a-stats">
            <div className="a-stat">
              <div className="k">{t('ledger.totalIncome')}</div>
              <div className="n income">{money(result.income)}</div>
            </div>
            <div className="a-stat">
              <div className="k">{t('ledger.totalExpense')}</div>
              <div className="n cost">{money(result.expense)}</div>
            </div>
            <div className="a-stat">
              <div className="k">{t('ledger.surplus')}</div>
              <div className={`n ${changeClass(result.surplus)}`}>{deltaText(result.surplus, hidden)}</div>
              <div className="sub">{t('ledger.surplusSub')}</div>
            </div>
            <div className="a-stat">
              <div className="k">{t('ledger.assetChange')}</div>
              <div className={`n ${changeClass(result.assetChange)}`}>
                {result.assetChange == null ? '—' : deltaText(result.assetChange, hidden)}
              </div>
              <div className="sub">{assetSub}</div>
            </div>
            <div className="a-stat wide">
              <div className="k">
                {t('ledger.diff')}{' '}
                {result.diff != null && !hidden ? (
                  <span className={`tag ${result.equal ? 'ok' : 'warn'}`}>{result.equal ? t('ledger.equal') : t('ledger.notEqual')}</span>
                ) : null}
              </div>
              <div className={`n ${changeClass(result.diff)}`}>
                {result.diff == null ? '—' : deltaText(result.diff, hidden)}
              </div>
              <div className="sub">{t('ledger.diffSub')}</div>
            </div>
          </div>
          <div className="a-note">
            {t('ledger.netChangeNote', { val: result.netChange == null ? '—' : deltaText(result.netChange, hidden) })}
            {belong}
          </div>
          {memberId && !result.unmatched ? (
            <div className="a-note">
              {t('ledger.memberDetail', { exclusive: money(result.exclusive), shared: money(result.sharedShare), pub: money(result.publicShare), incomes })}
            </div>
          ) : null}
          {result.quantityRules.length ? <div className="a-note">{t('ledger.quantityRules', { rules })}</div> : null}
        </>
      ) : null}
      <Popup bodyClassName="asset-sheet" visible={open} onMaskClick={() => setOpen(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setOpen(false)}>
            {t('common:cancel')}
          </button>
          <div className="sheet-title">{t('ledger.selectYear')}</div>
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
              {t('ledger.yearLabel', { year: item })}
            </button>
          ))}
        </div>
      </Popup>
    </section>
  )
}
