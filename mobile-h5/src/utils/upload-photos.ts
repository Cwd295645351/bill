import { Toast } from 'antd-mobile'
import { uploadTransactionImage } from '@/api/transaction'
import i18n from '@/i18n'

export interface PendingPhoto {
  file: File
  url: string
  serverId?: string
  size: number
}

export async function uploadPendingPhotos(
  billId: string,
  photos: PendingPhoto[],
  onPartialIds?: (ids: Array<string | undefined>) => void,
): Promise<string[] | null> {
  const list = Array.isArray(photos) ? photos : []
  if (!list.length) return []

  const serverIds: Array<string | undefined> = list.map((p) => p.serverId || undefined)
  const needUpload = list.filter((_, i) => !serverIds[i]).length
  let uploaded = 0

  for (let i = 0; i < list.length; i++) {
    if (serverIds[i]) continue
    uploaded += 1
    Toast.show({
      icon: 'loading',
      content:
        needUpload > 1
          ? i18n.t('common:uploadingProgress', { current: uploaded, total: needUpload })
          : i18n.t('common:uploading'),
      duration: 0,
      maskClickable: false,
    })
    const up = await uploadTransactionImage(billId, list[i].file)
    if (up.retCode !== 0 || !(up.data && up.data.id)) {
      if (onPartialIds) onPartialIds(serverIds)
      Toast.clear()
      Toast.show({ content: up.message || i18n.t('common:photoSaveFailed') })
      return null
    }
    serverIds[i] = up.data.id
  }

  if (onPartialIds) onPartialIds(serverIds)
  return serverIds as string[]
}

export function showSaveLoading(title?: string) {
  Toast.show({ icon: 'loading', content: title || i18n.t('common:saving'), duration: 0, maskClickable: false })
}

export function hideSaveLoading() {
  Toast.clear()
}
