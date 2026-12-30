import { useTranslation } from 'react-i18next'
import { App, Button, DatePicker, Form, Input, Modal, Pagination } from 'antd'
import dayjs from 'dayjs'
import { type Ref, useImperativeHandle, useState } from 'react'
import { addRecord, delRecord, editRecord } from '@/api/asset'
import {
  channelLabel,
  currencyLabel,
  formatMoney,
  fourLabel,
  turnaroundLabel,
  typeLabel,
} from '@/components/asset/shared'
import type { AssetRecordItem, AssetRow } from '@/components/asset/types'
import { reloadAssets, useAssetRecords } from '@/queries/asset'

export type AssetRecordHandle = { open: (row: AssetRow) => void }

const PAGE_SIZE = 10

type Props = { ref: Ref<AssetRecordHandle>; billId: string }

/** 盘点历史。改旧记录后由服务端按日期重算当前金额 */
export function AssetRecordDialog({ ref, billId }: Props) {
  const { t } = useTranslation(['asset', 'common'])
  const { modal } = App.useApp()
  const [visible, setVisible] = useState(false)
  const [formVisible, setFormVisible] = useState(false)
  const [asset, setAsset] = useState<AssetRow | null>(null)
  const [page, setPage] = useState(1)
  const [editingId, setEditingId] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [saving, setSaving] = useState(false)

  const query = useAssetRecords(billId, asset?.id || '', page, PAGE_SIZE, visible)
  const records = query.data?.list || []
  const total = query.data?.total || 0
  const listError = actionError || query.error?.message || ''

  useImperativeHandle(
    ref,
    () => ({
      open: (row: AssetRow) => {
        setAsset(row)
        setEditingId('')
        setError('')
        setActionError('')
        setFormVisible(false)
        setPage(1)
        setVisible(true)
      },
    }),
    [],
  )

  const beginEdit = (item: AssetRecordItem) => {
    setEditingId(item.id)
    setAmount(String(item.amount))
    setDate(Number(item.date))
    setError('')
    setFormVisible(true)
  }

  const beginCreate = () => {
    setEditingId('')
    setAmount('')
    setDate(Date.now())
    setError('')
    setFormVisible(true)
  }

  const save = async () => {
    if (!asset) return
    const value = Number(amount)
    if (!amount.trim() || !Number.isFinite(value) || value < 0) return setError(t('asset:recordDialog.amountInvalid'))
    if (!date) return setError(t('asset:recordDialog.dateRequired'))
    setError('')
    setSaving(true)
    const payload = { assetId: asset.id, amount: value, date, id: editingId || undefined }
    const res = editingId ? await editRecord(payload) : await addRecord(payload)
    setSaving(false)
    if (res.retCode !== 0) return setError(res.message || t('asset:recordDialog.saveFailed'))
    setFormVisible(false)
    setPage(1)
    await reloadAssets(billId)
  }

  const remove = (item: AssetRecordItem) => {
    if (total <= 1) return setActionError(t('asset:recordDialog.cannotDeleteLast'))
    modal.confirm({
      title: t('common:status.confirmDelete'),
      content: t('asset:recordDialog.deleteContent'),
      okText: t('common:actions.confirm'),
      cancelText: t('common:actions.cancel'),
      centered: true,
      onOk: async () => {
        const res = await delRecord({ id: item.id })
        if (res.retCode !== 0) {
          setActionError(res.message || t('common:status.deleteFailed'))
          return
        }
        setActionError('')
        // 删掉本页最后一条时回到上一页
        if (records.length === 1 && page > 1) setPage(page - 1)
        await reloadAssets(billId)
      },
    })
  }

  return (
    <Modal
      title={asset ? t('asset:recordDialog.titleWithName', { name: asset.name }) : t('asset:recordDialog.title')}
      width={640}
      rootClassName="asset-modal"
      open={visible}
      onCancel={() => setVisible(false)}
      footer={[
        <Button key="close" onClick={() => setVisible(false)}>
          {t('common:actions.close')}
        </Button>,
        <Button key="create" type="primary" onClick={beginCreate}>
          {t('asset:recordDialog.addRecord')}
        </Button>,
      ]}
    >
      {asset ? (
        <Form layout="vertical" component="div">
          <div className="three">
            <Form.Item label={t('asset:form.fourMoney')}>
              <Input value={fourLabel(asset.fourMoneyType)} disabled />
            </Form.Item>
            <Form.Item label={t('asset:form.assetType')}>
              <Input value={typeLabel(asset.type)} disabled />
            </Form.Item>
            <Form.Item label={t('asset:form.currency')}>
              <Input value={currencyLabel(asset.currency)} disabled />
            </Form.Item>
          </div>
          {asset.type !== 'debt' ? (
            <div className="two">
              <Form.Item label={t('asset:form.channel')}>
                <Input value={channelLabel(asset.channel)} disabled />
              </Form.Item>
              <Form.Item label={t('asset:form.turnaround')}>
                <Input value={turnaroundLabel(asset.turnaroundCycle)} disabled />
              </Form.Item>
            </div>
          ) : null}
        </Form>
      ) : null}
      <table className="record-table">
        <thead>
          <tr>
            <th>{t('asset:recordDialog.colDate')}</th>
            <th>{t('asset:recordDialog.colAmount', { currency: currencyLabel(asset?.currency) })}</th>
            <th>{t('asset:recordDialog.colAction')}</th>
          </tr>
        </thead>
        <tbody>
          {!records.length ? (
            <tr>
              <td colSpan={3}>{t('asset:recordDialog.empty')}</td>
            </tr>
          ) : null}
          {records.map((item) => (
            <tr key={item.id}>
              <td>{dayjs(Number(item.date)).format('YYYY-MM-DD')}</td>
              <td>{formatMoney(item.amount)}</td>
              <td className="ops">
                <button type="button" className="link" onClick={() => beginEdit(item)}>
                  {t('common:actions.edit')}
                </button>
                <button type="button" className="link danger" disabled={total <= 1} onClick={() => remove(item)}>
                  {t('common:actions.delete')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="pager">
        <span>{t('asset:recordDialog.totalCount', { total })}</span>
        <Pagination size="small" current={page} total={total} pageSize={PAGE_SIZE} showSizeChanger={false} onChange={setPage} />
      </div>
      <p className="hint">{t('asset:recordDialog.hint')}</p>
      {listError ? <p className="hint error">{listError}</p> : null}

      <Modal
        title={editingId ? t('asset:recordDialog.editRecord') : t('asset:recordDialog.addRecord')}
        width={460}
        rootClassName="asset-modal"
        open={formVisible}
        onCancel={() => setFormVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setFormVisible(false)}>
            {t('common:actions.cancel')}
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={() => void save()}>
            {t('common:actions.save')}
          </Button>,
        ]}
      >
        <Form layout="vertical" component="div">
          <div className="two">
            <Form.Item label={t('asset:recordDialog.amountLabel', { currency: currencyLabel(asset?.currency) })}>
              <Input value={amount} onChange={(event) => setAmount(event.target.value)} />
            </Form.Item>
            <Form.Item label={t('asset:recordDialog.dateLabel')}>
              <DatePicker
                style={{ width: '100%' }}
                value={date ? dayjs(date) : null}
                onChange={(value) => setDate(value ? value.startOf('day').valueOf() : null)}
              />
            </Form.Item>
          </div>
        </Form>
        {error ? <p className="hint error">{error}</p> : null}
      </Modal>
    </Modal>
  )
}
