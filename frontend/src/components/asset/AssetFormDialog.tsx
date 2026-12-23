import { Button, Form, Input, Modal, Select } from 'antd'
import { type Ref, useImperativeHandle, useState } from 'react'
import { addAsset, editAsset } from '@/api/asset'
import {
  ASSET_TYPES,
  CHANNEL_TYPES,
  CURRENCIES,
  FOUR_TYPES,
  TURNAROUND_TYPES,
  currencyLabel,
} from '@/components/asset/shared'
import type { AssetForm, AssetMember, AssetRow } from '@/components/asset/types'
import { reloadAssets } from '@/queries/asset'

export type AssetFormHandle = {
  openCreate: (memberId: string) => void
  openEdit: (row: AssetRow) => void
}

const emptyForm = (): AssetForm => ({
  id: '',
  name: '',
  memberId: '',
  type: 'living',
  fourMoneyType: 'living',
  latestAmount: '',
  channel: '未知',
  turnaroundCycle: 'T+0',
  insuranceCategory: '',
  annualPremium: '',
  currency: 'CNY',
})

type Props = { ref: Ref<AssetFormHandle>; billId: string; members: AssetMember[] }

/** 登记和编辑。金额数值没变时，服务端不会新增盘点 */
export function AssetFormDialog({ ref, billId, members }: Props) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<AssetForm>(emptyForm)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [originAmount, setOriginAmount] = useState<number | null>(null)
  const amountUnchanged = Boolean(form.id) && originAmount != null && Number(form.latestAmount) === originAmount
  const isDebt = form.type === 'debt'

  const patch = (value: Partial<AssetForm>) => {
    setForm((current) => ({ ...current, ...value }))
    setFieldErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(value)) delete next[key]
      return next
    })
  }

  function itemStatus(name: string) {
    return fieldErrors[name] ? 'error' as const : ''
  }

  useImperativeHandle(
    ref,
    () => ({
      openCreate: (memberId: string) => {
        setOriginAmount(null)
        setForm({ ...emptyForm(), memberId: memberId || members[0]?.id || '' })
        setError('')
        setFieldErrors({})
        setOpen(true)
      },
      openEdit: (row: AssetRow) => {
        setOriginAmount(Number(row.rawAmount ?? row.latestAmount))
        setForm({
          ...emptyForm(),
          id: row.id,
          name: row.name,
          memberId: row.memberId,
          type: row.type,
          fourMoneyType: row.fourMoneyType,
          latestAmount: String(row.rawAmount ?? row.latestAmount ?? ''),
          channel:
            row.type === 'debt' ? '' : CHANNEL_TYPES.some((item) => item.value === row.channel) ? row.channel || '' : '未知',
          turnaroundCycle: row.type === 'debt' ? 'T+0' : row.turnaroundCycle || 'T+0',
          insuranceCategory: row.insuranceCategory || '',
          annualPremium: row.annualPremium == null ? '' : String(row.annualPremium),
          currency: row.currency || 'CNY',
        })
        setError('')
        setFieldErrors({})
        setOpen(true)
      },
    }),
    [members],
  )

  const save = async () => {
    const nextErrors: Record<string, string> = {}
    if (!form.name.trim()) nextErrors.name = '资产名称不能为空'
    if (!form.memberId) nextErrors.memberId = '请选择成员'
    const amount = Number(form.latestAmount)
    if (!form.latestAmount.trim() || !Number.isFinite(amount) || amount < 0) nextErrors.latestAmount = '最新金额必须大于等于0'
    if (!isDebt && !form.fourMoneyType) nextErrors.fourMoneyType = '请选择四笔钱'
    const moneyType = isDebt ? '' : form.fourMoneyType
    if (moneyType === 'insurance' && form.annualPremium !== '' && !Number.isFinite(Number(form.annualPremium))) {
      nextErrors.annualPremium = '年交保费必须是数字'
    }
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors)
      return
    }
    setFieldErrors({})
    const payload = {
      id: form.id || undefined,
      name: form.name.trim(),
      billId,
      memberId: form.memberId,
      type: form.type,
      fourMoneyType: moneyType,
      latestAmount: amount,
      channel: isDebt ? '' : form.channel,
      turnaroundCycle: isDebt ? 'T+0' : form.turnaroundCycle,
      currency: form.currency || 'CNY',
      insuranceCategory: moneyType === 'insurance' ? form.insuranceCategory : '',
      annualPremium: moneyType === 'insurance' ? form.annualPremium : '',
    }
    setSaving(true)
    const res = form.id ? await editAsset(payload) : await addAsset(payload)
    setSaving(false)
    if (res.retCode !== 0) return setError(res.message || '保存失败')
    setOpen(false)
    await reloadAssets(billId)
  }

  return (
    <Modal
      title={form.id ? '编辑资产' : '登记资产'}
      width={460}
      rootClassName="asset-modal"
      open={open}
      onCancel={() => setOpen(false)}
      footer={[
        <Button key="cancel" onClick={() => setOpen(false)}>
          取消
        </Button>,
        <Button key="save" type="primary" loading={saving} onClick={() => void save()}>
          保存
        </Button>,
      ]}
    >
      <Form layout="vertical" component="div">
        <div className="two">
          <Form.Item label="名称" required validateStatus={itemStatus('name')} help={fieldErrors.name}>
            <Input value={form.name} onChange={(event) => patch({ name: event.target.value })} />
          </Form.Item>
          <Form.Item label="币种">
            <Select
              value={form.currency}
              disabled={Boolean(form.id)}
              options={CURRENCIES}
              onChange={(currency) => patch({ currency })}
            />
          </Form.Item>
        </div>
        <div className="two">
          <Form.Item label="成员" required validateStatus={itemStatus('memberId')} help={fieldErrors.memberId}>
            <Select
              value={form.memberId || undefined}
              placeholder="请选择"
              options={members.map((member) => ({ value: member.id, label: member.name }))}
              onChange={(memberId) => patch({ memberId })}
            />
          </Form.Item>
          <Form.Item label="资产属性">
            <Select value={form.type} options={ASSET_TYPES} onChange={(type) => patch({ type })} />
          </Form.Item>
        </div>
        <div className={`two${isDebt ? ' single' : ''}`}>
          {!isDebt ? (
            <Form.Item label="四笔钱" required validateStatus={itemStatus('fourMoneyType')} help={fieldErrors.fourMoneyType}>
              <Select
                value={form.fourMoneyType || undefined}
                placeholder="请选择"
                options={FOUR_TYPES}
                onChange={(fourMoneyType) => patch({ fourMoneyType })}
              />
            </Form.Item>
          ) : null}
          <Form.Item label={`当前金额（${currencyLabel(form.currency)}）`} required validateStatus={itemStatus('latestAmount')} help={fieldErrors.latestAmount}>
            <Input value={form.latestAmount} onChange={(event) => patch({ latestAmount: event.target.value })} />
          </Form.Item>
        </div>
        {!isDebt ? (
          <div className="two">
            <Form.Item label="渠道">
              <Select
                value={form.channel || undefined}
                placeholder="请选择"
                options={CHANNEL_TYPES}
                onChange={(channel) => patch({ channel })}
              />
            </Form.Item>
            <Form.Item label="周转周期">
              <Select
                value={form.turnaroundCycle}
                options={TURNAROUND_TYPES}
                onChange={(turnaroundCycle) => patch({ turnaroundCycle })}
              />
            </Form.Item>
          </div>
        ) : null}
        {!isDebt && form.fourMoneyType === 'insurance' ? (
          <div className="two">
            <Form.Item label="险种">
              <Input value={form.insuranceCategory} onChange={(event) => patch({ insuranceCategory: event.target.value })} />
            </Form.Item>
            <Form.Item label={`年交保费（${currencyLabel(form.currency)}）`} validateStatus={itemStatus('annualPremium')} help={fieldErrors.annualPremium}>
              <Input value={form.annualPremium} onChange={(event) => patch({ annualPremium: event.target.value })} />
            </Form.Item>
          </div>
        ) : null}
        {amountUnchanged ? <p className="hint">金额未变化，保存后不会新增盘点。</p> : null}
        <p className="hint">金额允许为 0，但不能小于 0。</p>
        {error ? <p className="hint error">{error}</p> : null}
      </Form>
    </Modal>
  )
}
