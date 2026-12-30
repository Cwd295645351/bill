import { Form, Input, Modal } from 'antd'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { joinBill } from '@/api/common'
import { queryClient } from '@/queries/client'
import { toast } from '@/utils/toast'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export function JoinBillDialog({ open, onOpenChange }: Props) {
  const { t } = useTranslation(['bill', 'common'])
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  async function submit() {
    let value = ''
    try {
      const values = await form.validateFields()
      value = String(values.code || '').trim()
    } catch {
      return
    }
    setLoading(true)
    try {
      const res = await joinBill(value)
      if (res.retCode !== 0) {
        toast.error(res.message || t('bill:join.failed'))
        return
      }
      toast.success(t('bill:join.success'))
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
      form.resetFields()
      onOpenChange(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title={t('bill:join.title')}
      open={open}
      onCancel={() => {
        form.resetFields()
        onOpenChange(false)
      }}
      onOk={() => void submit()}
      confirmLoading={loading}
      okText={t('common:actions.confirm')}
      cancelText={t('common:actions.cancel')}
      width={380}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="code"
          rules={[
            { required: true, whitespace: true, message: t('bill:join.codeRequired') },
            {
              validator(_, value) {
                const next = String(value || '').trim()
                if (!next) return Promise.resolve()
                if (!/^[A-Za-z0-9]{128}$/.test(next)) {
                  return Promise.reject(new Error(t('bill:join.codePattern')))
                }
                return Promise.resolve()
              },
            },
          ]}
        >
          <Input placeholder={t('bill:join.codePlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
