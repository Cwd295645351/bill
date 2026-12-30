import i18n from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Button,
  Dialog,
  Empty,
  Input,
  NavBar,
  PullToRefresh,
  SpinLoading,
  SwipeAction,
  Toast,
} from 'antd-mobile'
import {
  useBillsQuery,
  useCreateBillMutation,
  useDeleteBillMutation,
  useEditBillMutation,
  useQuitBillMutation,
} from '@/queries/bills'
import { billsTabIcon } from '@/components/tab-icons'
import { useSessionStore } from '@/stores/session'
import { useBillContextStore } from '@/stores/bill-context'

/** 与 Vue BillsView 一致：3～10 位中文、字母、数字、下划线 */
const NAME_REG = /^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/

type BillItem = {
  id: string
  name: string
  creator?: string
}

function billsErrorText(err: unknown): string {
  if (!err) return ''
  const msg = err instanceof Error ? err.message : ''
  if (msg === '网络异常' || msg === i18n.t('common:networkError') || !msg) return i18n.t('bill:loadNetworkError')
  if (msg === '加载账本失败' || msg === i18n.t('common:errors.loadBills')) return i18n.t('bill:loadFailed')
  return msg
}

export default function BillsView() {
  const { t } = useTranslation('bill')
  const navigate = useNavigate()
  const userId = useSessionStore((s) => s.userInfo?.userId || '')
  const currentBillId = useBillContextStore((s) => s.currentBillId)
  const setCurrentBillId = useBillContextStore((s) => s.setCurrentBillId)

  const { data, isPending, isError, error, refetch } = useBillsQuery()
  const bills = (data || []) as BillItem[]
  const loading = isPending && !bills.length
  const errorText = isError ? billsErrorText(error) : ''

  const createMut = useCreateBillMutation()
  const editMut = useEditBillMutation()
  const deleteMut = useDeleteBillMutation()
  const quitMut = useQuitBillMutation()

  const [createVisible, setCreateVisible] = useState(false)
  const [createName, setCreateName] = useState('')
  const [editVisible, setEditVisible] = useState(false)
  const [editName, setEditName] = useState('')
  const [editingBill, setEditingBill] = useState<BillItem | null>(null)

  function openBill(bill: BillItem) {
    setCurrentBillId(bill.id, bill.name)
    navigate(`/bill/${bill.id}`)
  }

  function openCreate() {
    setCreateName('')
    setCreateVisible(true)
  }

  function openEdit(bill: BillItem) {
    setEditingBill(bill)
    setEditName(bill.name || '')
    setEditVisible(true)
  }

  async function onCreateConfirm() {
    const name = createName.trim()
    if (!NAME_REG.test(name)) {
      Toast.show({ content: t('nameInvalid') })
      return false
    }
    const ret = await createMut.mutateAsync(name)
    if (ret.retCode !== 0) {
      Toast.show({ content: ret.message || t('createFailed') })
      return false
    }
    Toast.show({ content: t('created') })
    return true
  }

  async function onEditConfirm() {
    const bill = editingBill
    if (!bill) return true
    const name = editName.trim()
    if (!NAME_REG.test(name)) {
      Toast.show({ content: t('nameInvalid') })
      return false
    }
    const ret = await editMut.mutateAsync({ id: bill.id, name })
    if (ret.retCode !== 0) {
      Toast.show({ content: ret.message || t('renameFailed') })
      return false
    }
    Toast.show({ content: t('renamed') })
    if (currentBillId === bill.id) {
      setCurrentBillId(bill.id, name)
    }
    return true
  }

  async function onDelete(bill: BillItem) {
    const ok = await Dialog.confirm({
      title: t('deleteTitle'),
      content: t('deleteContent'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
      className: 'bills-danger-dialog',
    }).catch(() => false)
    if (!ok) return
    const ret = await deleteMut.mutateAsync(bill.id)
    if (ret.retCode === 0) {
      Toast.show({ content: t('deleted') })
    } else {
      Toast.show({ content: ret.message || t('deleteFailed') })
    }
  }

  async function onQuit(bill: BillItem) {
    const uid = useSessionStore.getState().userInfo?.userId || ''
    if (!uid) {
      Toast.show({ content: t('loginRequired') })
      return
    }
    const ok = await Dialog.confirm({
      title: t('quitTitle'),
      content: t('quitContent'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
      className: 'bills-danger-dialog',
    }).catch(() => false)
    if (!ok) return
    const ret = await quitMut.mutateAsync({ billId: bill.id, userId: uid })
    if (ret.retCode === 0) {
      Toast.show({ content: t('quitted') })
    } else {
      Toast.show({ content: ret.message || t('quitFailed') })
    }
  }

  function creatorActions(bill: BillItem) {
    return [
      {
        key: 'edit',
        text: t('rename'),
        color: '#1f6f5b',
        onClick: () => openEdit(bill),
      },
      {
        key: 'delete',
        text: t('common:delete'),
        color: 'danger' as const,
        onClick: () => void onDelete(bill),
      },
    ]
  }

  function memberActions(bill: BillItem) {
    return [
      {
        key: 'quit',
        text: t('quit'),
        color: 'danger' as const,
        onClick: () => void onQuit(bill),
      },
    ]
  }

  return (
    <div className="page bills-page">
      <NavBar back={null}>{t('title')}</NavBar>
      <PullToRefresh onRefresh={() => refetch().then(() => undefined)}>
        <div className="page-pad">
          {loading ? (
            <div className="bills-center">
              <SpinLoading color="primary" />
            </div>
          ) : !bills.length ? (
            <div className="bills-empty">
              <Empty description={t('empty')} />
              <div className="bills-empty-action">
                <Button size="small" color="primary" onClick={openCreate}>
                  {t('create')}
                </Button>
              </div>
              {errorText ? (
                <p className="bills-err">
                  {errorText}{' '}
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault()
                      void refetch()
                    }}
                  >
                    {t('common:retry')}
                  </a>
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <div className="bills-cards">
                {bills.map((bill) => {
                  const mine = bill.creator === userId
                  const recent = currentBillId === bill.id
                  return (
                    <SwipeAction
                      key={bill.id}
                      rightActions={mine ? creatorActions(bill) : memberActions(bill)}
                    >
                      <button type="button" className={`bills-card${recent ? ' on' : ''}`} onClick={() => openBill(bill)}>
                        <span className="bills-card__icon">{billsTabIcon()}</span>
                        <span className="bills-card__body">
                          <span className="bills-card__name">{bill.name}</span>
                          <span className="bills-card__meta">
                            {mine ? t('createdByMe') : t('joined')}
                            {recent ? t('recent') : ''}
                          </span>
                        </span>
                        <span className="bills-card__arrow" aria-hidden>
                          ›
                        </span>
                      </button>
                    </SwipeAction>
                  )
                })}
              </div>
              {errorText ? (
                <p className="bills-err">
                  {errorText}{' '}
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault()
                      void refetch()
                    }}
                  >
                    {t('common:retry')}
                  </a>
                </p>
              ) : null}
            </>
          )}
        </div>
      </PullToRefresh>

      <div className="bills-footer">
        <Button color="primary" block shape="rounded" onClick={openCreate}>
          {t('create')}
        </Button>
      </div>

      <Dialog
        visible={createVisible}
        title={t('create')}
        closeOnAction={false}
        onClose={() => setCreateVisible(false)}
        content={
          <div className="bills-create-body">
            <Input
              value={createName}
              onChange={setCreateName}
              maxLength={10}
              placeholder={t('namePlaceholder')}
              clearable
            />
          </div>
        }
        actions={[
          [
            { key: 'cancel', text: t('common:cancel') },
            { key: 'confirm', text: t('common:confirm'), bold: true, style: { color: '#1f6f5b' } },
          ],
        ]}
        onAction={async (action) => {
          if (action.key !== 'confirm') {
            setCreateVisible(false)
            return
          }
          const closed = await onCreateConfirm()
          if (closed) setCreateVisible(false)
        }}
      />

      <Dialog
        visible={editVisible}
        title={t('renameTitle')}
        closeOnAction={false}
        onClose={() => setEditVisible(false)}
        content={
          <div className="bills-create-body">
            <Input
              value={editName}
              onChange={setEditName}
              maxLength={10}
              placeholder={t('namePlaceholder')}
              clearable
            />
          </div>
        }
        actions={[
          [
            { key: 'cancel', text: t('common:cancel') },
            { key: 'confirm', text: t('common:confirm'), bold: true, style: { color: '#1f6f5b' } },
          ],
        ]}
        onAction={async (action) => {
          if (action.key !== 'confirm') {
            setEditVisible(false)
            return
          }
          const closed = await onEditConfirm()
          if (closed) setEditVisible(false)
        }}
      />

      <style>{`
        .bills-page {
          display: flex;
          flex-direction: column;
          min-height: 100vh;
          padding-bottom: 0;
        }
        .bills-page .adm-nav-bar {
          position: sticky;
          top: 0;
          z-index: 10;
          background: var(--ledger-surface);
          border-bottom: 1px solid var(--ledger-line);
        }
        .bills-page .adm-pull-to-refresh {
          flex: 1;
          min-height: 0;
          overflow: auto;
          padding-bottom: 80px;
        }
        .bills-cards {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .bills-cards .adm-swipe-action {
          border-radius: 12px;
          overflow: hidden;
          background: var(--ledger-surface);
          box-shadow: 0 1px 4px rgba(31, 36, 48, 0.06);
        }
        .bills-card {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          margin: 0;
          padding: 14px 14px 14px 12px;
          border: 0;
          background: var(--ledger-surface);
          text-align: left;
          color: inherit;
        }
        .bills-card.on {
          box-shadow: inset 3px 0 0 #1f6f5b;
        }
        .bills-card__icon {
          flex: none;
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: #e7f3ef;
          color: #1f6f5b;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .bills-card__body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .bills-card__name {
          font-size: 16px;
          font-weight: 600;
          color: var(--ledger-ink);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .bills-card__meta {
          font-size: 12px;
          color: var(--ledger-muted);
        }
        .bills-card__arrow {
          flex: none;
          color: #c8cdc6;
          font-size: 24px;
          line-height: 1;
          font-weight: 300;
        }
        .bills-center {
          display: flex;
          justify-content: center;
          padding: 48px 0;
        }
        .bills-err {
          margin: 16px;
          color: #c2413a;
          font-size: 13px;
        }
        .bills-footer {
          position: fixed;
          left: 0;
          right: 0;
          bottom: 50px;
          z-index: 10;
          padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
          background: var(--ledger-surface);
          box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.04);
        }
        .bills-empty-action {
          display: flex;
          justify-content: center;
          margin-top: 16px;
        }
        .bills-create-body {
          padding: 12px 16px 8px;
        }
        .bills-danger-dialog .adm-dialog-button-bold {
          color: #c2413a !important;
        }
      `}</style>
    </div>
  )
}
