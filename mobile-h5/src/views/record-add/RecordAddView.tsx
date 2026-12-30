import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Empty, NavBar, Picker, Popup, SpinLoading, TextArea, Toast } from 'antd-mobile'
import RecordForm, { type RecordFormHandle, type RecordFormSubmitDetail } from '@/components/RecordForm'
import { getBillDetail, getBillList } from '@/api/bill'
import { parseImage, parseOne, readClientTimeZone, type ParseDraftItem } from '@/api/ai'
import { useBillContextStore } from '@/stores/bill-context'
import { setLastPref } from '@/utils/record-pref'
import { hideSaveLoading, showSaveLoading, uploadPendingPhotos } from '@/utils/upload-photos'
import { useAddTransactionMutation } from '@/queries/transactions'



const MODE_SWITCH_STYLE = `
  .record-entry { min-height: 100%; display: flex; flex-direction: column; background: #fff; }
  .record-entry__link {
    color: #1f6f5b;
    font-size: 13px;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .record-entry__center { display: flex; justify-content: center; padding: 48px; }
  .record-entry__mode-switch {
    display: flex;
    width: auto;
    max-width: 100%;
    margin: 10px 12px 4px;
    overflow: hidden;
    background: #f2f3f5;
    border-radius: 16px;
  }
  .record-entry__mode {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0 4px;
    color: #8a9692;
    font-size: 12px;
    line-height: 32px;
    text-align: center;
    white-space: nowrap;
    background: transparent;
    border: none;
  }
  .record-entry__mode.on { background: #fff; color: #1f6f5b; font-weight: 600; }
  .record-entry__manual {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .record-entry__draft-status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 4px 16px 0;
  }
  .record-entry__sentence-tip {
    padding: 0 4px 10px;
    font-size: 12px;
    color: #5b6b66;
    line-height: 1.4;
  }
  .record-entry__sentence-bar { padding: 8px 12px 0; background: #f7faf8; }
  .record-entry__shot-input { display: none; }
  .record-entry__sentence-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 8px 4px;
  }
  .record-entry__queue-hint, .record-entry__skip, .record-entry__prefill-hint {
    font-size: 12px;
    color: #5b6b66;
  }
  .record-entry__skip { color: #1f6f5b; }
  .record-entry__prefill-hint { padding: 0 4px 8px; line-height: 1.4; }
  .record-entry__draft-sheet { padding: 16px 16px 24px; }
  .record-entry__draft-title { font-weight: 600; margin-bottom: 8px; }
  .record-entry__draft-item {
    display: flex;
    gap: 10px;
    padding: 12px 0;
    border-bottom: 1px solid #eef2f0;
    font-size: 14px;
  }
`

export default function RecordAddView() {
  const { t } = useTranslation('record')
  const PREFILL_HINT = t('entry.prefillHint')
  const navigate = useNavigate()
  const currentBillId = useBillContextStore((s) => s.currentBillId)
  const setCurrentBill = useBillContextStore((s) => s.setCurrentBill)
  const setCurrentBillId = useBillContextStore((s) => s.setCurrentBillId)

  const [bills, setBills] = useState<any[]>([])
  const [bill, setBill] = useState<any>(null)
  const [billName, setBillName] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showBills, setShowBills] = useState(false)
  const formRef = useRef<RecordFormHandle | null>(null)
  /** 默认进入手工记账；一句话 / 账单截图用顶部切换 */
  const [entryMode, setEntryMode] = useState<'manual' | 'sentence' | 'screenshot'>('manual')
  const [sentenceText, setSentenceText] = useState('')
  const [shotFiles, setShotFiles] = useState<File[]>([])
  const shotInputRef = useRef<HTMLInputElement | null>(null)
  const [parsing, setParsing] = useState(false)
  const [prefillHint, setPrefillHint] = useState('')
  const [showDraftList, setShowDraftList] = useState(false)
  const [draftList, setDraftList] = useState<ParseDraftItem[]>([])
  const [draftQueue, setDraftQueue] = useState<ParseDraftItem[]>([])
  const [queueHint, setQueueHint] = useState('')
  const [canSkip, setCanSkip] = useState(false)
  const pickedDraftRef = useRef(false)

  const addMutation = useAddTransactionMutation(bill?.id || '')

  const billColumns = useMemo(
    () => [bills.map((b) => ({ label: b.name, value: b.id }))],
    [bills],
  )

  function resetSentenceState() {
    setEntryMode('manual')
    setSentenceText('')
    setPrefillHint('')
    setShowDraftList(false)
    setDraftList([])
    setDraftQueue([])
    setQueueHint('')
    setCanSkip(false)
  }

  async function useBill(id: string, name?: string) {
    const res = await getBillDetail(id)
    if (res.retCode !== 0 || !res.data) {
      Toast.show({ content: res.message || t('common:errors.loadBills') })
      return
    }
    setBill(res.data)
    setBillName(name || res.data.name)
    setCurrentBill(res.data)
    resetSentenceState()
  }

  async function loadBills() {
    setLoading(true)
    try {
      const res = await getBillList()
      const list = res.retCode === 0 && Array.isArray(res.data) ? res.data : []
      setBills(list)
      if (!list.length) {
        setBill(null)
        setBillName(t('entry.noBillsShort'))
        return
      }
      const last = currentBillId
      const current = list.find((b: any) => b.id === last) || list[0]
      await useBill(current.id, current.name)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadBills()
    // 仅进入时拉一次账本列表
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function openBills() {
    if (!bills.length) {
      goBills()
      return
    }
    setShowBills(true)
  }

  function goBills() {
    navigate('/bills', { replace: true })
  }

  function applyDraft(item: ParseDraftItem, remain: number) {
    formRef.current?.applyAiDraft?.(item)
    setEntryMode('manual')
    setPrefillHint(PREFILL_HINT)
    setQueueHint(remain > 0 ? t('entry.queueRemain', { count: remain }) : '')
    setCanSkip(true)
  }

  async function onParseSentence() {
    if (parsing) return
    if (!bill?.id) {
      Toast.show({ content: t('entry.selectBill') })
      return
    }
    const text = sentenceText.trim()
    if (!text) {
      Toast.show({ content: t('entry.enterSentence') })
      return
    }
    setParsing(true)
    try {
      const res = await parseOne({
        billId: bill.id,
        text,
        timezone: readClientTimeZone(),
      })
      if (res.retCode !== 0 || !res.data || !Array.isArray(res.data.items) || !res.data.items.length) {
        Toast.show({ content: res.message || t('entry.parseFailed') })
        return
      }
      const items = res.data.items
      if (items.length === 1) {
        setDraftQueue([])
        applyDraft(items[0], 0)
        return
      }
      pickedDraftRef.current = false
      setDraftList(items)
      setShowDraftList(true)
    } catch {
      Toast.show({ content: t('entry.parseFailed') })
    } finally {
      setParsing(false)
    }
  }

  function onShotFilesChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const list = Array.from(input.files || []).slice(0, 9)
    setShotFiles(list)
    input.value = ''
  }

  async function onParseScreenshot() {
    if (parsing) return
    if (!bill?.id) {
      Toast.show({ content: t('entry.selectBill') })
      return
    }
    if (!shotFiles.length) {
      Toast.show({ content: t('entry.pick1to9') })
      return
    }
    setParsing(true)
    try {
      const res = await parseImage({
        billId: bill.id,
        files: shotFiles,
        timezone: readClientTimeZone(),
      })
      if (res.retCode !== 0 || !res.data || !Array.isArray(res.data.items) || !res.data.items.length) {
        Toast.show({ content: res.message || t('entry.parseFailed') })
        return
      }
      const items = res.data.items
      if (items.length === 1) {
        setDraftQueue([])
        applyDraft(items[0], 0)
        return
      }
      pickedDraftRef.current = false
      setDraftList(items)
      setShowDraftList(true)
    } catch {
      Toast.show({ content: t('entry.parseFailed') })
    } finally {
      setParsing(false)
    }
  }

  function abandonDraftList() {
    pickedDraftRef.current = false
    setShowDraftList(false)
  }

  function onDraftListClosed() {
    if (!pickedDraftRef.current) {
      setDraftList([])
    }
  }

  function onPickDraft(index: number) {
    const picked = draftList[index]
    if (!picked) return
    pickedDraftRef.current = true
    const queue = draftList.filter((_, i) => i !== index)
    setShowDraftList(false)
    setDraftList([])
    setDraftQueue(queue)
    applyDraft(picked, queue.length)
  }

  function onSkipDraft() {
    const queue = draftQueue.slice()
    if (!queue.length) {
      formRef.current?.discardAiDraft?.()
      setCanSkip(false)
      setQueueHint('')
      setPrefillHint('')
      setDraftQueue([])
      return
    }
    const next = queue.shift() as ParseDraftItem
    setDraftQueue(queue)
    applyDraft(next, queue.length)
  }

  async function onSubmit(detail: RecordFormSubmitDetail) {
    if (saving) return
    const { payload, pref, photos, again } = detail
    setSaving(true)
    try {
      const list = Array.isArray(photos) ? photos : []
      let res
      if (list.length) {
        const serverIds = await uploadPendingPhotos(payload.billId, list, (ids) => {
          formRef.current?.setPhotoServerIds?.(ids)
        })
        if (!serverIds) return
        showSaveLoading()
        res = await addMutation.mutateAsync({ ...payload, imageIds: serverIds })
      } else {
        showSaveLoading()
        res = await addMutation.mutateAsync(payload)
      }
      if (res.retCode !== 0) {
        Toast.show({ content: res.message || t('entry.saveFailed') })
        return
      }
      setLastPref(pref)
      setCurrentBillId(payload.billId)
      hideSaveLoading()
      Toast.show({ content: t('entry.saved') })
      if (again) {
        formRef.current?.resetForAgain?.()
        setSentenceText('')
        const queue = draftQueue.slice()
        if (queue.length) {
          const next = queue.shift() as ParseDraftItem
          setDraftQueue(queue)
          applyDraft(next, queue.length)
        } else {
          setPrefillHint('')
          setQueueHint('')
          setCanSkip(false)
          setDraftQueue([])
        }
      } else {
        resetSentenceState()
        navigate(`/bill/${payload.billId}`)
      }
    } finally {
      hideSaveLoading()
      setSaving(false)
    }
  }

  return (
    <div className="record-entry">
      <NavBar back={null} backArrow={false} right={<span className="record-entry__link" onClick={openBills}>{billName}</span>}>
        {t('entry.title')}
      </NavBar>

      {!loading && !bills.length ? (
        <Empty
          description={
            <div>
              <div>{t('entry.noBillsEmpty')}</div>
              <div style={{ marginTop: 12 }}>
                <Button size="small" color="primary" onClick={goBills}>
                  {t('entry.goBills')}
                </Button>
              </div>
            </div>
          }
        />
      ) : loading && !bill ? (
        <div className="record-entry__center">
          <SpinLoading color="primary" />
        </div>
      ) : bill ? (
        <>
          <div className="record-entry__mode-switch">
            <button
              type="button"
              className={`record-entry__mode${entryMode === 'manual' ? ' on' : ''}`}
              onClick={() => setEntryMode('manual')}
            >
              {t('entry.manual')}
            </button>
            <button
              type="button"
              className={`record-entry__mode${entryMode === 'sentence' ? ' on' : ''}`}
              onClick={() => setEntryMode('sentence')}
            >
              {t('entry.sentence')}
            </button>
            <button
              type="button"
              className={`record-entry__mode${entryMode === 'screenshot' ? ' on' : ''}`}
              onClick={() => setEntryMode('screenshot')}
            >
              {t('entry.screenshot')}
            </button>
          </div>
          <div className="record-entry__sentence-bar" style={{ display: entryMode === 'sentence' ? undefined : 'none' }}>
            <TextArea
              value={sentenceText}
              rows={2}
              autoSize={{ minRows: 2 }}
              maxLength={2000}
              placeholder={t('entry.sentencePlaceholder')}
              onChange={setSentenceText}
            />
            <div className="record-entry__sentence-actions">
              <Button
                size="small"
                color="primary"
                loading={parsing}
                disabled={parsing}
                onClick={() => void onParseSentence()}
              >
                {parsing ? t('entry.parsing') : t('entry.parse')}
              </Button>
            </div>
            <div className="record-entry__sentence-tip">{t('entry.sentenceTip')}</div>
          </div>
          <div className="record-entry__sentence-bar" style={{ display: entryMode === 'screenshot' ? undefined : 'none' }}>
            <div className="record-entry__sentence-tip">
              {t('entry.screenshotTip')}
            </div>
            <input
              ref={shotInputRef}
              className="record-entry__shot-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={onShotFilesChange}
            />
            <div className="record-entry__sentence-actions">
              <Button size="small" fill="outline" color="primary" onClick={() => shotInputRef.current?.click()}>
                {t('entry.pickImages', { count: shotFiles.length })}
              </Button>
              {shotFiles.length ? (
                <Button size="small" fill="outline" onClick={() => setShotFiles([])}>
                  {t('entry.clear')}
                </Button>
              ) : null}
              <Button
                size="small"
                color="primary"
                loading={parsing}
                disabled={parsing}
                onClick={() => void onParseScreenshot()}
              >
                {parsing ? t('entry.parsing') : t('entry.parse')}
              </Button>
            </div>
          </div>
          <div className="record-entry__manual" style={{ display: entryMode === 'manual' ? undefined : 'none' }}>
            {prefillHint || queueHint || canSkip ? (
              <div className="record-entry__draft-status">
                {queueHint ? <span className="record-entry__queue-hint">{queueHint}</span> : null}
                {canSkip ? (
                  <span className="record-entry__skip" onClick={onSkipDraft}>
                    {t('entry.skipCurrent')}
                  </span>
                ) : null}
                {prefillHint ? <div className="record-entry__prefill-hint">{prefillHint}</div> : null}
              </div>
            ) : null}
            <RecordForm ref={formRef} bill={bill} mode="add" saving={saving} onSubmit={onSubmit} />
          </div>
        </>
      ) : null}

      <Picker
        title={t('entry.pickBillTitle')}
        columns={billColumns}
        visible={showBills}
        onClose={() => setShowBills(false)}
        onConfirm={(val) => {
          setShowBills(false)
          const id = String(val[0] || '')
          const found = bills.find((b) => b.id === id)
          if (id) void useBill(id, found?.name)
        }}
      />

      <Popup
        visible={showDraftList}
        onMaskClick={abandonDraftList}
        afterClose={onDraftListClosed}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="record-entry__draft-sheet">
          <div className="record-entry__draft-title">{t('entry.pickDraftTitle')}</div>
          {draftList.map((item, index) => (
            <div
              key={index}
              className="record-entry__draft-item"
              onClick={() => onPickDraft(index)}
            >
              <span>{item.type === 2 ? t('income') : t('expense')}</span>
              <span>{(item.type === 2 ? item.incomesTypeName : item.costTypeName) || t('entry.categoryPending')}</span>
              <span>{item.money}</span>
              <span>{item.date}</span>
            </div>
          ))}
          <Button block fill="outline" onClick={abandonDraftList}>
            {t('entry.closeAndDiscard')}
          </Button>
        </div>
      </Popup>
      <style>{MODE_SWITCH_STYLE}</style>
    </div>
  )
}
