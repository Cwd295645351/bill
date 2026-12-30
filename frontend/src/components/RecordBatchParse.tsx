import { Button, DatePicker, Input, InputNumber, Modal, Select, Table } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/i18n'
import { displayCatalogName } from '@/i18n/preset-catalog'
import { toast } from '@/utils/toast'
import { batchAddTransaction, parseBatchTransactions } from '@/api/transaction'
import { queryClient } from '@/queries/client'

export type BatchDraftRow = {
  remark: string
  type: 1 | 2
  costTypeId: string
  incomesTypeId: string
  money: number
  date: number
  belongUserId: string
}

type Member = { id: string; name?: string; nickName?: string }
type TypeItem = { id: string; name: string; nameEn?: string | null }

type Props = {
  open: boolean
  billId: string
  members: Member[]
  costTypes: TypeItem[]
  incomeTypes: TypeItem[]
  selfId: string
  seedRows?: BatchDraftRow[]
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

function todayTs() {
  return dayjs().startOf('day').valueOf()
}

function memberLabel(m: Member) {
  return m.nickName || m.name || m.id
}

/** 解析结果补默认收支与收入归属，对齐 Vue applyBatchRows */
export function normalizeBatchRows(results: BatchDraftRow[], selfId: string, fallbackMemberId: string): BatchDraftRow[] {
  const incomeBelong = selfId || fallbackMemberId
  return results.map((row) => {
    const next: BatchDraftRow = { ...row, type: row.type === 2 ? 2 : 1 }
    if (next.type === 2 && !next.belongUserId) next.belongUserId = incomeBelong
    return next
  })
}

export function RecordBatchParse({
  open,
  billId,
  members,
  costTypes,
  incomeTypes,
  selfId,
  seedRows,
  onOpenChange,
  onSaved,
}: Props) {
  const { t } = useTranslation(['record', 'common'])
  const locale = useLocale()
  const [text, setText] = useState('')
  const [rows, setRows] = useState<BatchDraftRow[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const visibleCost = costTypes.filter((t) => !(t as { hidden?: boolean }).hidden)
  const visibleIncome = incomeTypes.filter((t) => !(t as { hidden?: boolean }).hidden)
  const memberOptions = members.map((m) => ({ value: m.id, label: memberLabel(m) }))

  useEffect(() => {
    if (!open) return
    if (seedRows?.length) setRows(normalizeBatchRows(seedRows, selfId, members[0]?.id || ''))
  }, [open, seedRows, selfId, members])

  function patch(index: number, next: Partial<BatchDraftRow>) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...next } : row)))
  }

  function onTypeChange(index: number, type: 1 | 2) {
    const belong = selfId || members[0]?.id || ''
    if (type === 2) {
      patch(index, { type, costTypeId: '', belongUserId: rows[index]?.belongUserId || belong })
      return
    }
    patch(index, { type, incomesTypeId: '' })
  }

  function fallbackRows(lines: string[]): BatchDraftRow[] {
    const date = todayTs()
    return lines.map((line) => ({
      remark: line,
      type: 1 as const,
      costTypeId: '',
      incomesTypeId: '',
      money: 0,
      date,
      belongUserId: '',
    }))
  }

  async function parse() {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    if (!lines.length) {
      toast.warning(t('record:batch.emptyInputWarning'))
      return
    }
    if (!billId) {
      toast.warning(t('record:batch.selectBillWarning'))
      return
    }
    setLoading(true)
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const res = await parseBatchTransactions({ text, billId, timezone })
      if (res.retCode !== 0 || !Array.isArray(res.data)) {
        toast.error(res.message || t('record:batch.parseFailed'))
        setRows(normalizeBatchRows(fallbackRows(lines), selfId, members[0]?.id || ''))
        return
      }
      const parsed = res.data as { index: number; type?: number; costTypeId?: string; incomesTypeId?: string; money?: number; date?: string }[]
      const parsedMap = new Map(parsed.map((item) => [item.index, item]))
      const date = todayTs()
      const mapped = lines.map((line, index): BatchDraftRow => {
        const info = parsedMap.get(index + 1)
        if (!info) return fallbackRows([line])[0]
        const type: 1 | 2 = Number(info.type) === 2 ? 2 : 1
        return {
          remark: line,
          type,
          costTypeId: type === 1 ? info.costTypeId || '' : '',
          incomesTypeId: type === 2 ? info.incomesTypeId || '' : '',
          money: info.money || 0,
          date: info.date ? dayjs(info.date).startOf('day').valueOf() : date,
          belongUserId: '',
        }
      })
      setRows(normalizeBatchRows(mapped, selfId, members[0]?.id || ''))
    } catch {
      toast.error(t('record:batch.parseFailed'))
      setRows(normalizeBatchRows(fallbackRows(lines), selfId, members[0]?.id || ''))
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    if (rows.some((row) => row.type === 2 && !row.belongUserId)) {
      toast.warning(t('record:batch.incomeSingleBelongWarning'))
      return
    }
    setSaving(true)
    try {
      const res = await batchAddTransaction({
        list: rows.map((item) => {
          const type = item.type === 2 ? 2 : 1
          return {
            billId,
            type,
            date: item.date,
            money: item.money,
            belongUserIds: item.belongUserId ? [item.belongUserId] : [],
            remark: item.remark,
            costTypeId: type === 1 ? item.costTypeId || '' : '',
            incomesTypeId: type === 2 ? item.incomesTypeId || '' : '',
            payMethodId: '',
            reimbursement: 0,
          }
        }),
      })
      if (res.retCode !== 0) {
        toast.error(res.message ? t('record:batch.batchAddFailedWithMsg', { message: res.message }) : t('record:batch.batchAddFailed'))
        return
      }
      toast.success(t('record:batch.batchAddSuccess'))
      void queryClient.invalidateQueries({ queryKey: ['transactions', billId] })
      setRows([])
      setText('')
      onOpenChange(false)
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  function close() {
    onOpenChange(false)
  }

  return (
    <Modal
      className="batch-parse-dialog"
      title={t('record:batch.title')}
      open={open}
      onCancel={close}
      maskClosable={false}
      width={960}
      destroyOnHidden
      footer={(
        <>
          <Button type="primary" loading={saving} disabled={!rows.length} onClick={() => void save()}>{t('record:batch.batchSave')}</Button>
          <Button onClick={close}>{t('common:actions.cancel')}</Button>
        </>
      )}
    >
      <div className="batch-input-area">
        <Input.TextArea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('record:batch.placeholder')} />
        <Button type="primary" block loading={loading} style={{ marginTop: 10 }} onClick={() => void parse()}>{t('record:batch.parse')}</Button>
      </div>
      {rows.length ? (
        <Table
          className="batch-result-table"
          size="small"
          bordered
          pagination={false}
          rowKey={(_, i) => String(i)}
          dataSource={rows}
          style={{ marginTop: 15 }}
          scroll={rows.length > 10 ? { y: 480 } : undefined}
          columns={[
            {
              title: t('record:batch.colRemark'),
              width: 180,
              render: (_: unknown, row, i) => (
                <Input size="small" value={row.remark} onChange={(e) => patch(i, { remark: e.target.value })} />
              ),
            },
            {
              title: t('record:batch.colType'),
              width: 90,
              render: (_: unknown, row, i) => (
                <Select
                  size="small"
                  className="w-full"
                  value={row.type}
                  onChange={(v) => onTypeChange(i, v)}
                  options={[{ value: 1, label: t('record:expense') }, { value: 2, label: t('record:income') }]}
                />
              ),
            },
            {
              title: t('record:batch.colCategory'),
              width: 150,
              render: (_: unknown, row, i) => (
                row.type === 2 ? (
                  <Select
                    size="small"
                    className="w-full"
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('common:status.selectPlaceholder')}
                    value={row.incomesTypeId || undefined}
                    onChange={(v) => patch(i, { incomesTypeId: v || '' })}
                    options={visibleIncome.map((it) => ({ value: it.id, label: displayCatalogName(it, locale) }))}
                  />
                ) : (
                  <Select
                    size="small"
                    className="w-full"
                    showSearch
                    optionFilterProp="label"
                    placeholder={t('common:status.selectPlaceholder')}
                    value={row.costTypeId || undefined}
                    onChange={(v) => patch(i, { costTypeId: v || '' })}
                    options={visibleCost.map((ct) => ({ value: ct.id, label: displayCatalogName(ct, locale) }))}
                  />
                )
              ),
            },
            {
              title: t('record:batch.colAmount'),
              width: 110,
              render: (_: unknown, row, i) => (
                <InputNumber
                  size="small"
                  className="w-full"
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  step={0.01}
                  controls={false}
                  value={row.money}
                  onChange={(v) => patch(i, { money: v == null ? 0 : Number(v) })}
                />
              ),
            },
            {
              title: t('record:batch.colDate'),
              width: 180,
              render: (_: unknown, row, i) => (
                <DatePicker
                  size="small"
                  className="w-full"
                  value={row.date ? dayjs(row.date) : null}
                  onChange={(d) => patch(i, { date: d ? d.startOf('day').valueOf() : todayTs() })}
                  placeholder={t('common:status.selectPlaceholder')}
                  allowClear={false}
                />
              ),
            },
            {
              title: t('record:batch.colBelong'),
              width: 140,
              render: (_: unknown, row, i) => (
                <Select
                  size="small"
                  className="w-full"
                  showSearch
                  allowClear={row.type !== 2}
                  optionFilterProp="label"
                  placeholder={t('common:status.selectPlaceholder')}
                  value={row.type === 2 ? (row.belongUserId || undefined) : (row.belongUserId || '__all__')}
                  onChange={(v) => patch(i, { belongUserId: !v || v === '__all__' ? '' : v })}
                  options={row.type === 2 ? memberOptions : [{ value: '__all__', label: t('record:filters.all') }, ...memberOptions]}
                />
              ),
            },
            {
              title: t('record:batch.colAction'),
              width: 70,
              align: 'center',
              render: (_: unknown, _row, i) => (
                <Button
                  type="link"
                  danger
                  size="small"
                  onClick={() => {
                    Modal.confirm({
                      title: t('record:batch.deleteRowTitle'),
                      content: t('record:batch.deleteRowContent'),
                      okText: t('common:actions.confirm'),
                      cancelText: t('common:actions.cancel'),
                      onOk: () => setRows((prev) => prev.filter((_, j) => j !== i)),
                    })
                  }}
                >
                  {t('common:actions.delete')}
                </Button>
              ),
            },
          ]}
        />
      ) : null}
    </Modal>
  )
}
