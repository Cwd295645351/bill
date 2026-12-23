import { Button, Modal } from 'antd'
import dayjs from 'dayjs'
import { useRef, useState } from 'react'
import { toast } from '@/utils/toast'
import { parseImageTransactions } from '@/api/transaction'
import type { BatchDraftRow } from '@/components/RecordBatchParse'

type Props = {
  open: boolean
  billId: string
  onOpenChange: (open: boolean) => void
  onParsed: (rows: BatchDraftRow[]) => void
}

export function RecordImageParse({ open, billId, onOpenChange, onParsed }: Props) {
  const [files, setFiles] = useState<File[]>([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function parse() {
    if (!billId) {
      toast.warning('请选择账本')
      return
    }
    if (!files.length) {
      toast.warning('请选择 1～9 张图片')
      return
    }
    setLoading(true)
    try {
      const res = await parseImageTransactions({
        billId,
        files: files.slice(0, 9),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      const items = (res.data as { items?: any[] } | undefined)?.items
      if (res.retCode !== 0 || !items?.length) {
        toast.error(res.message || '账单截图解析失败')
        return
      }
      const today = dayjs().startOf('day').valueOf()
      const rows: BatchDraftRow[] = items.map((info) => {
        const type: 1 | 2 = Number(info.type) === 2 ? 2 : 1
        return {
          remark: String(info.remark || ''),
          type,
          costTypeId: type === 1 ? info.costTypeId || '' : '',
          incomesTypeId: type === 2 ? info.incomesTypeId || '' : '',
          money: Number(info.money) || 0,
          date: info.date ? dayjs(info.date).startOf('day').valueOf() : today,
          belongUserId: '',
        }
      })
      setFiles([])
      onOpenChange(false)
      onParsed(rows)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      className="batch-parse-dialog"
      title="账单截图解析"
      open={open}
      onCancel={() => onOpenChange(false)}
      maskClosable={false}
      width={760}
      footer={null}
      destroyOnHidden
    >
      <p className="image-parse-hint">
        选择 1～9 张账单列表截图（jpeg/png/webp），一次识别；结果进入下方批量表核对，截图不会保存为附图。
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          setFiles(Array.from(e.target.files || []).slice(0, 9))
          e.target.value = ''
        }}
      />
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'nowrap' }}>
        <Button onClick={() => inputRef.current?.click()}>选图（{files.length}/9）</Button>
        {files.length ? <Button onClick={() => setFiles([])}>清空</Button> : null}
        <Button type="primary" loading={loading} onClick={() => void parse()}>解析</Button>
      </div>
      {files.length ? (
        <ul style={{ margin: '12px 0 0', paddingLeft: 18, fontSize: 12, color: '#5b6b66' }}>
          {files.map((f, i) => (
            <li key={i}>{f.name}</li>
          ))}
        </ul>
      ) : null}
    </Modal>
  )
}
