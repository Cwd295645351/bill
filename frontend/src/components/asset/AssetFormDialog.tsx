import { Button, Form, Input, Modal, Select } from 'antd'
import { type Ref, useImperativeHandle, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addAsset, editAsset } from '@/api/asset'
import {
  CHANNEL_TYPES,
  currencyLabel,
  getAssetTypes,
  getChannelTypes,
  getCurrencies,
  getFourMoneyTypes,
  getTurnaroundTypes,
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
  const { t } = useTranslation(['asset', 'common'])
    const ASSET_TYPES = getAssetTypes()
  const FOUR_TYPES = getFourMoneyTypes()
  const CURRENCIES = getCurrencies()
  const TURNAROUND_TYPES = getTurnaroundTypes()
  const CHANNEL_OPTIONS = getChannelTypes()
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
    if (!form.name.trim()) nextErrors.name = t('asset:form.nameRequired')
    if (!form.memberId) nextErrors.memberId = t('asset:form.memberRequired')
    const amount = Number(form.latestAmount)
    if (!form.latestAmount.trim() || !Number.isFinite(amount) || amount < 0) nextErrors.latestAmount = t('asset:form.amountInvalid')
    if (!isDebt && !form.fourMoneyType) nextErrors.fourMoneyType = t('asset:form.fourRequired')
    const moneyType = isDebt ? '' : form.fourMoneyType
    if (moneyType === 'insurance' && form.annualPremium !== '' && !Number.isFinite(Number(form.annualPremium))) {
      nextErrors.annualPremium = t('asset:form.premiumInvalid')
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
    if (res.retCode !== 0) return setError(res.message || t('common:status.saveFailed'))
    setOpen(false)
    await reloadAssets(billId)
  }

  return (
    <Modal
      title={form.id ? t('asset:form.editTitle') : t('asset:form.addTitle')}
      width={460}
      rootClassName="asset-modal"
      open={open}
      onCancel={() => setOpen(false)}
      footer={[
        <Button key="cancel" onClick={() => setOpen(false)}>
          {t('common:actions.cancel')}
        </Button>,
        <Button key="save" type="primary" loading={saving} onClick={() => void save()}>
          {t('common:actions.save')}
        </Button>,
      ]}
    >
      <Form layout="vertical" component="div">
        <div className="two">
          <Form.Item label={t('asset:form.name')} required validateStatus={itemStatus('name')} help={fieldErrors.name}>
            <Input value={form.name} onChange={(event) => patch({ name: event.target.value })} />
          </Form.Item>
          <Form.Item label={t('asset:form.currency')}>
            <Select
              value={form.currency}
              disabled={Boolean(form.id)}
              options={CURRENCIES}
              onChange={(currency) => patch({ currency })}
            />
          </Form.Item>
        </div>
        <div className="two">
          <Form.Item label={t('asset:form.member')} required validateStatus={itemStatus('memberId')} help={fieldErrors.memberId}>
            <Select
              value={form.memberId || undefined}
              placeholder={t('common:status.selectPlaceholder')}
              options={members.map((member) => ({ value: member.id, label: member.name }))}
              onChange={(memberId) => patch({ memberId })}
            />
          </Form.Item>
          <Form.Item label={t('asset:form.assetType')}>
            <Select value={form.type} options={ASSET_TYPES} onChange={(type) => patch({ type })} />
          </Form.Item>
        </div>
        <div className={`two${isDebt ? ' single' : ''}`}>
          {!isDebt ? (
            <Form.Item label={t('asset:form.fourMoney')} required validateStatus={itemStatus('fourMoneyType')} help={fieldErrors.fourMoneyType}>
              <Select
                value={form.fourMoneyType || undefined}
                placeholder={t('common:status.selectPlaceholder')}
                options={FOUR_TYPES}
                onChange={(fourMoneyType) => patch({ fourMoneyType })}
              />
            </Form.Item>
          ) : null}
          <Form.Item label={t('asset:form.currentAmount', { currency: currencyLabel(form.currency) })} required validateStatus={itemStatus('latestAmount')} help={fieldErrors.latestAmount}>
            <Input value={form.latestAmount} onChange={(event) => patch({ latestAmount: event.target.value })} />
          </Form.Item>
        </div>
        {!isDebt ? (
          <div className="two">
            <Form.Item label={t('asset:form.channel')}>
              <Select
                value={form.channel || undefined}
                placeholder={t('common:status.selectPlaceholder')}
                options={CHANNEL_OPTIONS}
                onChange={(channel) => patch({ channel })}
              />
            </Form.Item>
            <Form.Item label={t('asset:form.turnaround')}>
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
            <Form.Item label={t('asset:form.insuranceCategory')}>
              <Input value={form.insuranceCategory} onChange={(event) => patch({ insuranceCategory: event.target.value })} />
            </Form.Item>
            <Form.Item label={t('asset:form.annualPremium', { currency: currencyLabel(form.currency) })} validateStatus={itemStatus('annualPremium')} help={fieldErrors.annualPremium}>
              <Input value={form.annualPremium} onChange={(event) => patch({ annualPremium: event.target.value })} />
            </Form.Item>
          </div>
        ) : null}
        {amountUnchanged ? <p className="hint">{t('asset:form.amountUnchangedHint')}</p> : null}
        <p className="hint">{t('asset:form.amountHint')}</p>
        {error ? <p className="hint error">{error}</p> : null}
      </Form>
    </Modal>
  )
}


