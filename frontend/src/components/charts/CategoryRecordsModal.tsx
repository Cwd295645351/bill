import { Modal, Table } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/i18n'
import { displayBelongName } from '@/i18n/preset-catalog'
import { getCategoryRecords } from '@/api/overview'
import { formatDate } from '@/utils/date'
import { toast } from '@/utils/toast'

export type CategoryRecordsPayload = {
  costTypeId: string
  categoryName: string
  money: number | string
  beginDate: string | number
  endDate: string | number
  memberId?: string
  belongExact?: boolean
  belongUserIds?: string[]
  belongName?: string
}

type Props = {
  billId: string
  payload: CategoryRecordsPayload | null
  onClose: () => void
}

/** 概览饼图 / 堆叠柱下钻的分类明细 */
export function CategoryRecordsModal({ billId, payload, onClose }: Props) {
  const { t } = useTranslation('overview')
  const locale = useLocale()
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const title = payload
    ? t('charts.categoryModalTitle', { title: payload.belongName ? `${payload.categoryName} · ${payload.belongName}` : payload.categoryName, money: payload.money })
    : ''

  useEffect(() => {
    if (!payload) {
      setRows([])
      return
    }
    if (!payload.costTypeId || !payload.beginDate || !payload.endDate) {
      onClose()
      return
    }
    let cancelled = false
    setLoading(true)
    setRows([])
    const params: Record<string, string> = {
      billId,
      beginDate: formatDate(payload.beginDate),
      endDate: formatDate(payload.endDate),
      costTypeId: payload.costTypeId,
    }
    if (payload.belongExact) {
      params.belongExact = 'true'
      params.belongUserIds = (payload.belongUserIds || []).join(',')
    } else if (payload.memberId) {
      params.memberId = payload.memberId
    }
    void getCategoryRecords(params).then((res) => {
      if (cancelled) return
      setLoading(false)
      if (res.retCode !== 0) {
        toast.error(res.message || t('charts.categoryQueryFailed'))
        onClose()
        return
      }
      setRows((res.data as any)?.records || [])
    })
    return () => {
      cancelled = true
    }
    // 关闭回调由父组件内联，不列入依赖以免重复请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload, billId])

  return (
    <Modal title={title} open={Boolean(payload)} onCancel={onClose} footer={null} width="70%" destroyOnHidden>
      <Table
        size="small"
        rowKey={(row, index) => row.id || `${row.date}-${index}`}
        loading={loading}
        dataSource={rows}
        pagination={false}
        scroll={{ y: 500 }}
        columns={[
          { title: t('charts.colDate'), dataIndex: 'date', width: 120, sorter: (a, b) => String(a.date).localeCompare(String(b.date)) },
          { title: t('charts.colPayer'), dataIndex: 'payerName', width: 100 },
          { title: t('charts.colBelong'), dataIndex: 'belongName', width: 140, render: (v: string) => displayBelongName(v, locale) },
          {
            title: t('charts.colMoney'),
            dataIndex: 'money',
            width: 140,
            sorter: (a, b) => Number(a.money) - Number(b.money),
            render: (v: number) => <span className="color-red">{Number(v || 0).toFixed(2)}</span>,
          },
          { title: t('charts.colRemark'), dataIndex: 'remark' },
        ]}
      />
    </Modal>
  )
}
