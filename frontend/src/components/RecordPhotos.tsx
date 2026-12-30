import { Modal } from 'antd'
import { useTranslation } from 'react-i18next'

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
  const { t } = useTranslation('record')
  const images = (detail?.images || []) as { id: string; viewUrl: string }[]
  return (
    <Modal title={t('photos.title')} open={open} onCancel={() => onOpenChange(false)} footer={null} width={640}>
      <div className="grid grid-cols-2 gap-2">
        {images.map((img) => (
          <img key={img.id} src={img.viewUrl} alt="" className="w-full rounded object-contain" />
        ))}
      </div>
    </Modal>
  )
}
