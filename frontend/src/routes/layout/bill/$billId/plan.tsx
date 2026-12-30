import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { createFileRoute } from '@tanstack/react-router'
import { Button, Form, Input, Modal, Popover, Select } from 'antd'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '@/utils/toast'
import { usePlanList, usePlanMutations } from '@/queries/plan'
import '@/styles/pc-pages.css'

export const Route = createFileRoute('/layout/bill/$billId/plan')({
  component: PlanPage,
})

const COL_DEFS = [
  { id: 1, key: 'priorityHigh', color: '#c2413a' },
  { id: 2, key: 'priorityMedium', color: '#c4893a' },
  { id: 3, key: 'priorityLow', color: '#1f6f5b' },
]

function PlanPage() {
  const { t } = useTranslation(['plan', 'common'])
  const COLS = COL_DEFS.map((p) => ({ id: p.id, label: t('plan:' + p.key), color: p.color }))
  const { billId } = Route.useParams()
  const q = usePlanList(billId)
  const mut = usePlanMutations(billId)
  const details = (((q.data as any)?.details) || (Array.isArray(q.data) ? q.data : [])) as any[]
  const [addOpen, setAddOpen] = useState(false)
  const [addForm] = Form.useForm()
  const [editForm] = Form.useForm()
  const [edit, setEdit] = useState<any>(null)

  function resetAdd() {
    addForm.resetFields()
    addForm.setFieldsValue({ priority: 1 })
  }

  async function add() {
    try {
      const values = await addForm.validateFields()
      const res = await mut.add.mutateAsync({
        title: String(values.title).trim(),
        context: String(values.context).trim(),
        priority: values.priority,
      })
      if (res.retCode !== 0) toast.error(res.message ? t('plan:addFailedWithMsg', { message: res.message }) : t('plan:addFailed'))
      else {
        toast.success(t('plan:addSuccess'))
        setAddOpen(false)
        resetAdd()
      }
    } catch {
      return
    }
  }

  async function saveEdit() {
    if (!edit) return
    try {
      const values = await editForm.validateFields()
      const res = await mut.edit.mutateAsync({
        id: edit.id,
        title: String(values.title).trim(),
        context: String(values.context).trim(),
        priority: values.priority,
      })
      if (res.retCode !== 0) toast.error(res.message ? t('plan:editFailedWithMsg', { message: res.message }) : t('plan:editFailed'))
      else {
        toast.success(t('plan:editSuccess'))
        setEdit(null)
      }
    } catch {
      return
    }
  }

  const addFormNode = (
    <Form form={addForm} layout="vertical" size="small" onFinish={() => void add()}>
      <Form.Item name="title" label={t('plan:titleLabel')} rules={[{ required: true, whitespace: true, message: t('plan:titleRequired') }]}>
        <Input allowClear placeholder={t('plan:inputPlaceholder')} />
      </Form.Item>
      <Form.Item name="context" label={t('plan:contextLabel')} rules={[{ required: true, whitespace: true, message: t('plan:contextRequired') }]}>
        <Input allowClear placeholder={t('plan:inputPlaceholder')} />
      </Form.Item>
      <Form.Item name="priority" label={t('plan:priorityLabel')} initialValue={1} rules={[{ required: true, message: t('plan:priorityRequired') }]}>
        <Select
          placeholder={t('common:status.selectPlaceholder')}
          getPopupContainer={(node) => node.parentElement || document.body}
          options={COLS.map((c) => ({ value: c.id, label: c.label }))}
        />
      </Form.Item>
      <Form.Item className="query-action">
        <Button type="primary" htmlType="submit" loading={mut.add.isPending}>{t('common:actions.save')}</Button>
      </Form.Item>
    </Form>
  )

  return (
    <div className="pc-plan">
      <div className="tool">
        <Popover
          trigger="click"
          placement="rightTop"
          open={addOpen}
          onOpenChange={(open) => {
            setAddOpen(open)
            if (open) resetAdd()
          }}
          content={<div className="plan-add-pop">{addFormNode}</div>}
        >
          <div className="item">{t('plan:addSection')}</div>
        </Popover>
      </div>
      <div className="cols">
        {COLS.map((col) => (
          <div key={col.id} className="col">
            <div className="col-tag" style={{ backgroundColor: col.color }}>{t('plan:priorityColumn', { label: col.label })}</div>
            <div className="priority-list">
              {details.filter((p) => Number(p.priority) === col.id).map((p) => (
                <div key={p.id} className="plan-item">
                  <div className="title">{p.title}</div>
                  <div className="context">{p.context}</div>
                  <div className="operate">
                    <Button
                      size="small"
                      type="primary"
                      shape="circle"
                      icon={<EditOutlined />}
                      onClick={() => {
                        setEdit({ ...p })
                        editForm.setFieldsValue({ title: p.title, context: p.context, priority: p.priority })
                      }}
                    />
                    <Button
                      type="primary"
                      size="small"
                      danger
                      shape="circle"
                      icon={<DeleteOutlined />}
                      onClick={() => {
                        Modal.confirm({
                          title: t('plan:deleteConfirmTitle'),
                          content: t('plan:deleteConfirmContent'),
                          okText: t('common:actions.confirm'),
                          cancelText: t('common:actions.cancel'),
                          width: 380,
                          onOk: async () => {
                            const res = await mut.remove.mutateAsync({ billId, id: p.id })
                            if (res.retCode !== 0) toast.error(res.message ? t('plan:deleteFailedWithMsg', { message: res.message }) : t('plan:deleteFailed'))
                            else toast.success(t('plan:deleteSuccess'))
                          },
                        })
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Modal
        title={t('plan:editTitle')}
        className="edit-plan-dialog"
        open={Boolean(edit)}
        onCancel={() => setEdit(null)}
        footer={null}
        width={300}
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical" size="small" onFinish={() => void saveEdit()}>
          <Form.Item name="title" label={t('plan:titleLabel')} rules={[{ required: true, whitespace: true, message: t('plan:titleRequired') }]}>
            <Input allowClear placeholder={t('plan:inputPlaceholder')} />
          </Form.Item>
          <Form.Item name="context" label={t('plan:contextLabel')} rules={[{ required: true, whitespace: true, message: t('plan:contextRequired') }]}>
            <Input allowClear placeholder={t('plan:inputPlaceholder')} />
          </Form.Item>
          <Form.Item name="priority" label={t('plan:priorityLabel')} rules={[{ required: true, message: t('plan:priorityRequired') }]}>
            <Select
              placeholder={t('common:status.selectPlaceholder')}
              options={COLS.map((c) => ({ value: c.id, label: c.label }))}
            />
          </Form.Item>
          <Form.Item className="query-action">
            <Button type="primary" htmlType="submit" loading={mut.edit.isPending}>
              {t('common:actions.save')}
            </Button>
            <Button onClick={() => setEdit(null)}>{t('common:actions.cancel')}</Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
