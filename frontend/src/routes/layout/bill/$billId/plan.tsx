import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { createFileRoute } from '@tanstack/react-router'
import { Button, Form, Input, Modal, Popover, Select } from 'antd'
import { useState } from 'react'
import { toast } from '@/utils/toast'
import { usePlanList, usePlanMutations } from '@/queries/plan'
import '@/styles/pc-pages.css'

export const Route = createFileRoute('/layout/bill/$billId/plan')({
  component: PlanPage,
})

const COLS = [
  { id: 1, label: '高', color: '#c2413a' },
  { id: 2, label: '中', color: '#c4893a' },
  { id: 3, label: '低', color: '#1f6f5b' },
]

function PlanPage() {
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
      if (res.retCode !== 0) toast.error(res.message ? `新增计划失败，${res.message}` : '新增失败')
      else {
        toast.success('新增计划成功')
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
      if (res.retCode !== 0) toast.error(res.message ? `编辑计划失败，${res.message}` : '编辑失败')
      else {
        toast.success('编辑计划成功')
        setEdit(null)
      }
    } catch {
      return
    }
  }

  const addFormNode = (
    <Form form={addForm} layout="vertical" size="small" onFinish={() => void add()}>
      <Form.Item name="title" label="标题" rules={[{ required: true, whitespace: true, message: '请输入标题' }]}>
        <Input allowClear placeholder="请输入" />
      </Form.Item>
      <Form.Item name="context" label="内容" rules={[{ required: true, whitespace: true, message: '请输入内容' }]}>
        <Input allowClear placeholder="请输入" />
      </Form.Item>
      <Form.Item name="priority" label="优先级" initialValue={1} rules={[{ required: true, message: '请选择优先级' }]}>
        <Select
          placeholder="请选择"
          getPopupContainer={(node) => node.parentElement || document.body}
          options={COLS.map((c) => ({ value: c.id, label: c.label }))}
        />
      </Form.Item>
      <Form.Item className="query-action">
        <Button type="primary" htmlType="submit" loading={mut.add.isPending}>保存</Button>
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
          <div className="item">新增</div>
        </Popover>
      </div>
      <div className="cols">
        {COLS.map((col) => (
          <div key={col.id} className="col">
            <div className="col-tag" style={{ backgroundColor: col.color }}>{col.label}优先级</div>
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
                          title: '您确定要删除吗？',
                          content: '删除后数据将无法恢复',
                          okText: '确定',
                          cancelText: '取消',
                          width: 380,
                          onOk: async () => {
                            const res = await mut.remove.mutateAsync({ billId, id: p.id })
                            if (res.retCode !== 0) toast.error(res.message ? `删除计划失败，${res.message}` : '删除失败')
                            else toast.success('删除计划成功')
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
        title="编辑预算"
        className="edit-plan-dialog"
        open={Boolean(edit)}
        onCancel={() => setEdit(null)}
        footer={null}
        width={300}
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical" size="small" onFinish={() => void saveEdit()}>
          <Form.Item name="title" label="标题" rules={[{ required: true, whitespace: true, message: '请输入标题' }]}>
            <Input allowClear placeholder="请输入" />
          </Form.Item>
          <Form.Item name="context" label="内容" rules={[{ required: true, whitespace: true, message: '请输入内容' }]}>
            <Input allowClear placeholder="请输入" />
          </Form.Item>
          <Form.Item name="priority" label="优先级" rules={[{ required: true, message: '请选择优先级' }]}>
            <Select
              placeholder="请选择"
              options={COLS.map((c) => ({ value: c.id, label: c.label }))}
            />
          </Form.Item>
          <Form.Item className="query-action">
            <Button type="primary" htmlType="submit" loading={mut.edit.isPending}>
              保存
            </Button>
            <Button onClick={() => setEdit(null)}>取消</Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
