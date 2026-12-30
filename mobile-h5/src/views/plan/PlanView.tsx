import { useTranslation } from 'react-i18next'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AssistantNavAction } from '@/components/assistant/AssistantNavAction'
import { Button, Dialog, Empty, Input, List, NavBar, Popup, Toast } from 'antd-mobile'
import BookTabBar from '@/components/BookTabBar'
import { usePlanAddMutation, usePlanDeleteMutation, usePlanEditMutation, usePlanListQuery } from '@/queries/plan'
import type { PlanItem, PlanPriority } from '@/api/plan'
import { getPlanPriorityMeta, groupPlansByPriority } from '@/utils/plan-group'



export default function PlanView() {
  const { t } = useTranslation('plan')
  const PRIORITY_OPTIONS: { value: PlanPriority; label: string }[] = [
    { value: 1, label: t('priority.highShort') },
    { value: 2, label: t('priority.mediumShort') },
    { value: 3, label: t('priority.lowShort') },
  ]
  const planPriorityMeta = getPlanPriorityMeta()
  const { id } = useParams()
  const billId = String(id || '')
  const navigate = useNavigate()

  const { data, error, refetch } = usePlanListQuery(billId)
  const addMutation = usePlanAddMutation(billId)
  const editMutation = usePlanEditMutation(billId)
  const deleteMutation = usePlanDeleteMutation(billId)

  const [showForm, setShowForm] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [formId, setFormId] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formContext, setFormContext] = useState('')
  const [formPriority, setFormPriority] = useState<PlanPriority>(1)

  const saving = addMutation.isPending || editMutation.isPending
  const loadError = !billId ? t('missingBill') : error ? error.message || t('loadFailed') : ''

  const details = useMemo<PlanItem[]>(() => {
    const list = Array.isArray(data?.details) ? data.details : []
    return list.map((item) => ({
      id: String(item.id),
      title: String(item.title || ''),
      context: String(item.context || ''),
      priority: (Number(item.priority) as PlanPriority) || 1,
    }))
  }, [data])

  const groups = useMemo(() => groupPlansByPriority(details), [details])

  function goBack() {
    navigate(`/bill/${billId}`, { replace: true })
  }

  function openAdd() {
    setFormMode('create')
    setFormId('')
    setFormTitle('')
    setFormContext('')
    setFormPriority(1)
    setShowForm(true)
  }

  function openEdit(item: PlanItem) {
    setFormMode('edit')
    setFormId(item.id)
    setFormTitle(item.title)
    setFormContext(item.context)
    setFormPriority(item.priority)
    setShowForm(true)
  }

  async function openDelete(item: PlanItem) {
    const ok = await Dialog.confirm({
      title: t('deleteTitle'),
      content: t('deleteContent'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
    })
    if (!ok) return
    const res = await deleteMutation.mutateAsync({ id: item.id, billId })
    if (res.retCode !== 0) {
      Toast.show(res.message || t('deleteFailed'))
      return
    }
    Toast.show(t('deleted'))
  }

  async function saveForm() {
    const title = formTitle.trim()
    const context = formContext.trim()
    if (!title || !context) {
      Toast.show(t('fillRequired'))
      return
    }
    const priority = formPriority
    if (priority !== 1 && priority !== 2 && priority !== 3) {
      Toast.show(t('priorityRequired'))
      return
    }
    const res =
      formMode === 'edit'
        ? await editMutation.mutateAsync({ id: formId, billId, title, context, priority })
        : await addMutation.mutateAsync({ billId, title, context, priority })
    if (res.retCode !== 0) {
      Toast.show(res.message || t('saveFailed'))
      return
    }
    setShowForm(false)
    Toast.show(t('saved'))
  }

  return (
    <div className="page plan-page">
      <NavBar onBack={goBack} right={<AssistantNavAction billId={billId} />}>{t('title')}</NavBar>

      {loadError ? (
        <div className="page-pad">
          <Empty description={loadError} />
          <div className="retry">
            <Button size="small" color="primary" onClick={() => void refetch()}>
              {t('common:retry')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="plan-main">
          <div className="a-hint">{t('hint')}</div>

          <div className="plan-list">
            {planPriorityMeta.map((meta, idx) => (
              <div key={meta.priority}>
                <div className="p-head" style={{ background: meta.color }}>
                  {meta.label}
                </div>
                {groups[idx].length ? (
                  groups[idx].map((item) => (
                    <div key={item.id} className="p-card">
                      <div className="title">{item.title}</div>
                      <div className="context">{item.context}</div>
                      <div className="b-ops">
                        <button type="button" className="edit" onClick={() => openEdit(item)}>
                          {t('common:edit')}
                        </button>
                        <button type="button" className="del" onClick={() => void openDelete(item)}>
                          {t('common:delete')}
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="a-note">{t('emptyGroup')}</div>
                )}
              </div>
            ))}
          </div>

          <div className="a-foot">
            <button type="button" className="primary" onClick={openAdd}>
              {t('addPlan')}
            </button>
          </div>
        </div>
      )}

      <BookTabBar billId={billId} active="plan" />

      <Popup
        visible={showForm}
        onMaskClick={() => setShowForm(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="plan-sheet">
          <div className="sheet-bar">
            <button type="button" className="cancel" onClick={() => setShowForm(false)}>
              {t('common:cancel')}
            </button>
            <div className="sheet-title">{formMode === 'edit' ? t('editPlan') : t('addPlan')}</div>
            <button type="button" className="confirm" disabled={saving} onClick={() => void saveForm()}>
              {t('common:save')}
            </button>
          </div>
          <List>
            <List.Item extra={<Input value={formTitle} onChange={setFormTitle} placeholder={t('titlePlaceholder')} clearable />}>
              {t('titleLabel')}
            </List.Item>
            <List.Item extra={<Input value={formContext} onChange={setFormContext} placeholder={t('contentPlaceholder')} clearable />}>
              {t('contentLabel')}
            </List.Item>
          </List>
          <div className="hint">{t('priorityLabel')}</div>
          <div className="chips">
            {PRIORITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`chip${formPriority === opt.value ? ' on' : ''}`}
                onClick={() => setFormPriority(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Popup>

      <style>{`
        .plan-page {
          display: flex;
          flex-direction: column;
          height: 100vh;
          overflow: hidden;
          background: #f6f5f2;
          box-sizing: border-box;
          padding-bottom: calc(50px + env(safe-area-inset-bottom));
        }
        .plan-page .adm-nav-bar { flex: none; background: #fff; }
        .plan-main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
        .plan-page .a-hint {
          flex: none;
          margin: 8px 12px 10px;
          padding: 10px 12px;
          color: #666;
          font-size: 12px;
          line-height: 1.5;
          background: #fff;
          border-radius: 8px;
        }
        .plan-list {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          padding-bottom: 8px;
        }
        .plan-page .p-head {
          margin: 0 12px 8px;
          padding: 8px 12px;
          color: #fff;
          font-size: 13px;
          font-weight: 600;
          border-radius: 8px;
        }
        .plan-page .p-card {
          box-sizing: border-box;
          width: calc(100% - 24px);
          margin: 0 12px 10px;
          padding: 12px;
          background: #fff;
          border-radius: 10px;
          text-align: left;
        }
        .plan-page .p-card .title { font-size: 15px; font-weight: 600; color: #333; }
        .plan-page .p-card .context {
          margin-top: 6px;
          color: #666;
          font-size: 13px;
          line-height: 1.5;
          white-space: pre-wrap;
          word-break: break-word;
        }
        .plan-page .a-note { margin: 0 12px 10px; color: #999; font-size: 12px; line-height: 1.5; }
        .plan-page .b-ops { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; }
        .plan-page .b-ops button {
          flex: 1;
          max-width: 88px;
          height: 28px;
          padding: 0 10px;
          font-size: 12px;
          border: none;
          border-radius: 14px;
        }
        .plan-page .b-ops .edit { color: #1f6f5b; background: #e7f3ef; }
        .plan-page .b-ops .del { color: #c2413a; background: #f8eeec; }
        .plan-page .a-foot {
          flex: none;
          display: flex;
          gap: 8px;
          padding: 8px 12px;
          background: #fff;
          box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.04);
        }
        .plan-page .a-foot .primary {
          flex: 1;
          height: 40px;
          color: #fff;
          font-size: 14px;
          background: #1f6f5b;
          border: none;
          border-radius: 20px;
        }
        .plan-sheet { padding-bottom: 16px; }
        .plan-sheet .sheet-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
        }
        .plan-sheet .sheet-title { font-weight: 600; }
        .plan-sheet .cancel, .plan-sheet .confirm {
          border: none;
          background: transparent;
          color: #1f6f5b;
          font-size: 15px;
        }
        .plan-sheet .cancel { color: #999; }
        .plan-sheet .hint { padding: 8px 16px 0; color: #999; font-size: 12px; line-height: 1.5; }
        .plan-sheet .chips { display: flex; gap: 8px; padding: 8px 16px 4px; }
        .plan-sheet .chip {
          flex: 1;
          height: 32px;
          border: 1px solid #ebedf0;
          border-radius: 16px;
          background: #fff;
          color: #666;
          font-size: 13px;
        }
        .plan-sheet .chip.on { color: #fff; background: #1f6f5b; border-color: #1f6f5b; }
        .plan-page .retry { display: flex; justify-content: center; margin-top: 12px; }
      `}</style>
    </div>
  )
}
