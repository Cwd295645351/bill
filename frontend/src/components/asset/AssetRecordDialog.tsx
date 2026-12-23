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
    if (!amount.trim() || !Number.isFinite(value) || value < 0) return setError('盘点金额必须大于等于0')
    if (!date) return setError('日期不能为空')
    setError('')
    setSaving(true)
    const payload = { assetId: asset.id, amount: value, date, id: editingId || undefined }
    const res = editingId ? await editRecord(payload) : await addRecord(payload)
    setSaving(false)
    if (res.retCode !== 0) return setError(res.message || '保存盘点失败')
    setFormVisible(false)
    setPage(1)
    await reloadAssets(billId)
  }

  const remove = (item: AssetRecordItem) => {
    if (total <= 1) return setActionError('只剩一条盘点时不能删除')
    modal.confirm({
      title: '确认删除',
      content: '确定删除这条记录吗',
      okText: '确定',
      cancelText: '取消',
      centered: true,
      onOk: async () => {
        const res = await delRecord({ id: item.id })
        if (res.retCode !== 0) {
          setActionError(res.message || '删除失败')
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
      title={asset ? `${asset.name} 盘点` : '盘点'}
      width={640}
      rootClassName="asset-modal"
      open={visible}
      onCancel={() => setVisible(false)}
      footer={[
        <Button key="close" onClick={() => setVisible(false)}>
          关闭
        </Button>,
        <Button key="create" type="primary" onClick={beginCreate}>
          记一笔盘点
        </Button>,
      ]}
    >
      {asset ? (
        <Form layout="vertical" component="div">
          <div className="three">
            <Form.Item label="四笔钱">
              <Input value={fourLabel(asset.fourMoneyType)} disabled />
            </Form.Item>
            <Form.Item label="资产属性">
              <Input value={typeLabel(asset.type)} disabled />
            </Form.Item>
            <Form.Item label="币种">
              <Input value={currencyLabel(asset.currency)} disabled />
            </Form.Item>
          </div>
          {asset.type !== 'debt' ? (
            <div className="two">
              <Form.Item label="渠道">
                <Input value={channelLabel(asset.channel)} disabled />
              </Form.Item>
              <Form.Item label="周转周期">
                <Input value={turnaroundLabel(asset.turnaroundCycle)} disabled />
              </Form.Item>
            </div>
          ) : null}
        </Form>
      ) : null}
      <table className="record-table">
        <thead>
          <tr>
            <th>日期</th>
            <th>金额（{currencyLabel(asset?.currency)}）</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {!records.length ? (
            <tr>
              <td colSpan={3}>还没有盘点</td>
            </tr>
          ) : null}
          {records.map((item) => (
            <tr key={item.id}>
              <td>{dayjs(Number(item.date)).format('YYYY-MM-DD')}</td>
              <td>{formatMoney(item.amount)}</td>
              <td className="ops">
                <button type="button" className="link" onClick={() => beginEdit(item)}>
                  编辑
                </button>
                <button type="button" className="link danger" disabled={total <= 1} onClick={() => remove(item)}>
                  删除
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="pager">
        <span>共 {total} 条</span>
        <Pagination size="small" current={page} total={total} pageSize={PAGE_SIZE} showSizeChanger={false} onChange={setPage} />
      </div>
      <p className="hint">只剩一条盘点时不能删除。打开了修改却没保存就关闭，原来的金额和日期不变。</p>
      {listError ? <p className="hint error">{listError}</p> : null}

      <Modal
        title={editingId ? '编辑盘点' : '记一笔盘点'}
        width={460}
        rootClassName="asset-modal"
        open={formVisible}
        onCancel={() => setFormVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setFormVisible(false)}>
            取消
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={() => void save()}>
            保存
          </Button>,
        ]}
      >
        <Form layout="vertical" component="div">
          <div className="two">
            <Form.Item label={`金额（${currencyLabel(asset?.currency)}）`}>
              <Input value={amount} onChange={(event) => setAmount(event.target.value)} />
            </Form.Item>
            <Form.Item label="日期">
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
