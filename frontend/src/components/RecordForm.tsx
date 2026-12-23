import { PlusOutlined } from '@ant-design/icons'
import { Button, DatePicker, Form, Input, InputNumber, Radio, Select, Upload } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from '@/utils/toast'
import { addTransaction, editTransaction, uploadTransactionImage } from '@/api/transaction'
import { queryClient } from '@/queries/client'
import { pickerString } from '@/utils/date'

type Member = { id: string; name?: string; nickName?: string }
type TypeItem = { id: string; name: string }

const PUBLIC_OPTION = '__public__'

type Props = {
  billId: string
  type: 1 | 2
  members: Member[]
  costTypes: TypeItem[]
  incomeTypes: TypeItem[]
  selfId: string
  editing?: any
  onCancel: () => void
  onSaved: () => void
}

export function RecordForm({ billId, type, members, costTypes, incomeTypes, selfId, editing, onCancel, onSaved }: Props) {
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [costTypeId, setCostTypeId] = useState('')
  const [incomesTypeId, setIncomesTypeId] = useState('')
  const [remark, setRemark] = useState('')
  const [money, setMoney] = useState<number | null>(null)
  const [allBelong, setAllBelong] = useState(false)
  const [belongIds, setBelongIds] = useState<string[]>([selfId])
  const [reimbursement, setReimbursement] = useState(0)
  const [photos, setPhotos] = useState<{ id?: string; file?: File; viewUrl: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [moneyError, setMoneyError] = useState('')
  const [belongError, setBelongError] = useState('')
  const isEdit = Boolean(editing?.id)
  const memberOptions = members.map((m) => ({ value: m.id, label: m.nickName || m.name }))

  useEffect(() => {
    if (!editing) {
      setDate(dayjs().format('YYYY-MM-DD'))
      setCostTypeId(costTypes[0]?.id || '')
      setIncomesTypeId(incomeTypes[0]?.id || '')
      setRemark('')
      setMoney(null)
      setAllBelong(false)
      setBelongIds([selfId].filter(Boolean))
      setReimbursement(0)
      setPhotos([])
      setMoneyError('')
      setBelongError('')
      return
    }
    setDate(dayjs(Number(editing.date)).format('YYYY-MM-DD'))
    setCostTypeId(editing.costTypeId || '')
    setIncomesTypeId(editing.incomesTypeId || '')
    setRemark(editing.remark || '')
    setMoney(editing.money == null || editing.money === '' ? null : Number(editing.money))
    const ids = (editing.belongUserIds || []) as string[]
    setAllBelong(!ids.length)
    setBelongIds(ids.length ? ids : [selfId].filter(Boolean))
    setReimbursement(Number(editing.reimbursement || 0))
    setPhotos((editing.images || []).map((img: any) => ({ id: img.id, viewUrl: img.viewUrl })))
    setMoneyError('')
    setBelongError('')
  }, [editing, costTypes, incomeTypes, selfId])

  useEffect(() => {
    if (type === 2 && (allBelong || belongIds.length > 1)) {
      setAllBelong(false)
      setBelongIds([selfId].filter(Boolean))
      toast.warning('收入只能选一名归属人，已改为自己')
    }
    // 切到收入时强制单选归属
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type])

  function expenseBelongValue() {
    return allBelong || belongIds.length === 0 ? [PUBLIC_OPTION] : belongIds
  }

  function onExpenseBelongChange(next: string[]) {
    const prev = expenseBelongValue()
    if (next.includes(PUBLIC_OPTION) && !prev.includes(PUBLIC_OPTION)) {
      setAllBelong(true)
      setBelongIds([])
    } else if (next.length > 1 && next.includes(PUBLIC_OPTION)) {
      setAllBelong(false)
      setBelongIds(next.filter((id) => id !== PUBLIC_OPTION))
    } else if (!next.length) {
      setAllBelong(true)
      setBelongIds([])
    } else {
      setAllBelong(false)
      setBelongIds(next.filter((id) => id !== PUBLIC_OPTION))
    }
  }

  async function save() {
    const amount = Number(money)
    const nextMoneyError = !(amount > 0) ? '金额必须为正数' : ''
    const nextBelongError = type === 2 && (allBelong || belongIds.length !== 1) ? '收入必须选一名归属人' : ''
    setMoneyError(nextMoneyError)
    setBelongError(nextBelongError)
    if (nextMoneyError || nextBelongError) return
    setSaving(true)
    try {
      const imageIds: string[] = []
      for (const p of photos) {
        if (p.id) imageIds.push(p.id)
        else if (p.file) {
          const up = await uploadTransactionImage(p.file, billId)
          if (up.retCode !== 0) {
            toast.error(up.message || '照片没有保存成功')
            return
          }
          const id = (up.data as any)?.id
          if (id) imageIds.push(id)
        }
      }
      const data: Record<string, unknown> = {
        billId,
        type,
        date: dayjs(date).valueOf(),
        remark,
        money: amount,
        belongUserIds: allBelong ? [] : belongIds,
        imageIds,
      }
      if (type === 1) {
        data.costTypeId = costTypeId
        data.reimbursement = reimbursement
      } else {
        data.incomesTypeId = incomesTypeId
      }
      const res = isEdit ? await editTransaction({ ...data, id: editing.id }) : await addTransaction(data)
      if (res.retCode !== 0) {
        toast.error((isEdit ? '编辑交易明细失败，' : '新增交易明细失败，') + (res.message || ''))
        return
      }
      toast.success(isEdit ? '编辑交易明细成功' : '新增交易明细成功')
      void queryClient.invalidateQueries({ queryKey: ['transactions', billId] })
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  function addFiles(list: File[]) {
    const next = [...photos]
    for (const file of list) {
      if (next.length >= 9) {
        toast.warning('最多 9 张')
        break
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.warning('单张照片不能超过 10MB')
        continue
      }
      next.push({ file, viewUrl: URL.createObjectURL(file) })
    }
    setPhotos(next)
  }

  const popup = { getPopupContainer: () => document.body }
  const dateField = (
    <Form.Item label="日期">
      <DatePicker
        className="w-full"
        value={date ? dayjs(date) : null}
        onChange={(_, s) => setDate(pickerString(s))}
        placeholder="请选择"
        allowClear
        {...popup}
      />
    </Form.Item>
  )
  const costTypeField = (
    <Form.Item label="支出类型">
      <Select
        className="w-full"
        showSearch
        optionFilterProp="label"
        placeholder="请选择"
        allowClear
        value={costTypeId || undefined}
        onChange={(v) => setCostTypeId(v || '')}
        options={costTypes.map((t) => ({ value: t.id, label: t.name }))}
        {...popup}
      />
    </Form.Item>
  )
  const incomeTypeField = (
    <Form.Item label="收入类型">
      <Select
        className="w-full"
        showSearch
        optionFilterProp="label"
        placeholder="请选择"
        allowClear
        value={incomesTypeId || undefined}
        onChange={(v) => setIncomesTypeId(v || '')}
        options={incomeTypes.map((t) => ({ value: t.id, label: t.name }))}
        {...popup}
      />
    </Form.Item>
  )
  const remarkField = (
    <Form.Item label="内容">
      <Input value={remark} placeholder="请输入" allowClear onChange={(e) => setRemark(e.target.value)} />
    </Form.Item>
  )
  const moneyField = (
    <Form.Item label="金额" required validateStatus={moneyError ? 'error' : ''} help={moneyError || undefined}>
      <InputNumber
        style={{ width: '100%' }}
        min={0.01}
        precision={2}
        step={0.01}
        controls={false}
        value={money}
        placeholder="请输入"
        onChange={(v) => {
          setMoney(v == null ? null : Number(v))
          if (moneyError) setMoneyError('')
        }}
      />
    </Form.Item>
  )
  const belongField = (
    <Form.Item label="归属人" required={type === 2} validateStatus={belongError ? 'error' : ''} help={belongError || undefined}>
      {type === 1 ? (
        <Select
          className="w-full"
          mode="multiple"
          showSearch
          optionFilterProp="label"
          placeholder="请选择"
          maxTagCount="responsive"
          value={expenseBelongValue()}
          onChange={(next) => {
            onExpenseBelongChange(next)
            if (belongError) setBelongError('')
          }}
          options={[{ value: PUBLIC_OPTION, label: '全部' }, ...memberOptions]}
          {...popup}
        />
      ) : (
        <Select
          className="w-full"
          showSearch
          optionFilterProp="label"
          placeholder="请选择"
          value={belongIds[0] || undefined}
          onChange={(v) => {
            setAllBelong(false)
            setBelongIds(v ? [v] : [])
            if (belongError) setBelongError('')
          }}
          options={memberOptions}
          {...popup}
        />
      )}
    </Form.Item>
  )
  const reimbursementField = (
    <Form.Item label="报销进度">
      <Radio.Group className="reimburse-radios" value={reimbursement} onChange={(e) => setReimbursement(e.target.value)}>
        <Radio value={0}>无需报销</Radio>
        <Radio value={1}>待报销</Radio>
        <Radio value={2}>已提交</Radio>
        <Radio value={3}>已报销</Radio>
      </Radio.Group>
    </Form.Item>
  )
  const photoField = (
    <Form.Item label="照片">
      <div className="edit-photos">
        {photos.map((p, i) => (
          <div key={i} className="edit-photo">
            <img src={p.viewUrl} alt="" />
            <button type="button" className="photo-remove" title="删除" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        {photos.length < 9 ? (
          <Upload
            accept="image/jpeg,image/png,image/gif,image/webp"
            multiple
            showUploadList={false}
            beforeUpload={(file) => {
              addFiles([file])
              return false
            }}
          >
            <div className="edit-photo-add"><PlusOutlined /></div>
          </Upload>
        ) : null}
      </div>
      <p className="photo-tip">最多 9 张，单张不超过 10MB；单条新增与编辑均可附照片</p>
    </Form.Item>
  )

  // 编辑弹窗字段顺序对齐 Vue；侧栏新增保持原顺序
  const fields: ReactNode[] = isEdit
    ? [
        dateField,
        type === 1 ? costTypeField : null,
        belongField,
        moneyField,
        type === 1 ? reimbursementField : null,
        type === 2 ? incomeTypeField : null,
        remarkField,
        photoField,
      ]
    : [
        dateField,
        type === 1 ? costTypeField : null,
        remarkField,
        moneyField,
        belongField,
        type === 1 ? reimbursementField : null,
        type === 2 ? incomeTypeField : null,
        photoField,
      ]

  return (
    <Form
      className="record-form"
      layout={isEdit ? 'horizontal' : 'vertical'}
      colon={false}
      labelCol={isEdit ? { style: { width: 70 } } : undefined}
    >
      {fields}
      <Form.Item className="form-actions">
        <div className={isEdit ? 'dialog-actions' : 'side-actions'}>
          <Button type="primary" loading={saving} onClick={() => void save()}>{isEdit ? '确定' : '保存'}</Button>
          <Button disabled={saving} onClick={onCancel}>取消</Button>
        </div>
      </Form.Item>
    </Form>
  )
}
