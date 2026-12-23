import { Modal } from 'antd'

type Props = {
  open: boolean
  detail: any
  canEdit: boolean
  billId: string
  onOpenChange: (open: boolean) => void
  onChanged: () => void
}

/** 账本成员可查看，只有记账人可在表单里增删 */
export function RecordPhotos({ open, detail, onOpenChange }: Props) {
  const images = (detail?.images || []) as { id: string; viewUrl: string }[]
  return (
    <Modal title="查看照片" open={open} onCancel={() => onOpenChange(false)} footer={null} width={640}>
      <div className="grid grid-cols-2 gap-2">
        {images.map((img) => (
          <img key={img.id} src={img.viewUrl} alt="" className="w-full rounded object-contain" />
        ))}
      </div>
    </Modal>
  )
}
