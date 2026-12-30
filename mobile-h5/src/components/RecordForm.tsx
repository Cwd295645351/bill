import i18n, { displayCatalogName } from '@/i18n'
import { useTranslation } from 'react-i18next'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { DatePicker, Dialog, List, Swiper, Toast } from 'antd-mobile'
import MoneyKeyboard from '@/components/MoneyKeyboard'
import { isolatePhotoTap, usePhotoViewer } from '@/components/PhotoViewer'
import { useSessionStore } from '@/stores/session'
import { dayStartTs, today, toDayText } from '@/utils/date'
import { emptyPref, getLastPref, setLastPref, type RecordPref } from '@/utils/record-pref'
import {
  addCustomSuggestion,
  composeRemark,
  removeCustomSuggestion,
  splitRemark,
  suggestionChips,
  type SuggestionChip,
} from '@/utils/content-suggestions'
import { applyAmountKey } from '@/utils/money-key'
import type { PendingPhoto } from '@/utils/upload-photos'
import type { RecordImage } from '@/utils/records'
import {
  chunkCategories,
  pageIndexForCategoryId,
  resolveCategoryIcon,
} from '@/utils/category-icon'
import dayjs from 'dayjs'

const MAX_PHOTOS = 9
const CAT_PAGE_SIZE = 12
const MAX_PHOTO_BYTES = 10485760

interface BillMember {
  id: string
  name: string
}

export type AiDraft = {
  type?: number
  money?: number
  date?: string
  remark?: string
  costTypeId?: string
  costTypeName?: string
  incomesTypeId?: string
  incomesTypeName?: string
}

export type RecordFormSubmitDetail = {
  payload: Record<string, any>
  pref: RecordPref
  photos: PendingPhoto[]
  /** 为 true 时表示保存后继续记下一笔，不离开页面 */
  again: boolean
}

export type RecordFormHandle = {
  setPhotoServerIds: (ids: Array<string | undefined>) => void
  resetForAgain: () => void
  applyAiDraft: (draft: AiDraft) => void
  discardAiDraft: () => void
  images: RecordImage[]
  photos: PendingPhoto[]
}

type Props = {
  bill: any
  mode?: 'add' | 'edit'
  initial?: any
  saving?: boolean
  onSubmit: (detail: RecordFormSubmitDetail) => void
  onDelete?: (id: string) => void
}

function visibleTypes(list: any[]) {
  return (list || []).filter((item) => !item.isDel && !item.hidden)
}

function normalizeBelong(users: BillMember[], ids: string[]) {
  const picked = new Set(ids.map(String))
  const ordered = users.filter((u) => picked.has(String(u.id)))
  return {
    belongUserIds: ordered.map((u) => String(u.id)),
    belongUserName: ordered.length ? ordered.map((u) => u.name).join('、') : '全部',
  }
}

function belongTagsComputed(users: BillMember[], ids: string[], t: number) {
  const picked = new Set(ids.map(String))
  const tags = users.map((u) => ({
    id: String(u.id),
    name: u.name,
    on: picked.has(String(u.id)),
  }))
  if (t === 1) tags.unshift({ id: '', name: i18n.t('common:all'), on: ids.length === 0 })
  return tags
}

function incomeDefault(users: BillMember[], prefIds: string[] | undefined, selfId: string): string[] {
  if (
    prefIds &&
    prefIds.length === 1 &&
    users.some((u) => String(u.id) === String(prefIds[0]))
  ) {
    return [String(prefIds[0])]
  }
  return users.some((u) => String(u.id) === String(selfId)) ? [String(selfId)] : []
}

const RecordForm = forwardRef<RecordFormHandle, Props>(function RecordForm(
  { bill, mode: modeProp, initial, saving: savingProp, onSubmit, onDelete },
  ref,
) {
  const userId = useSessionStore((s) => s.userInfo?.userId)
  const mode = modeProp || 'add'
  const saving = !!savingProp

  const [type, setType] = useState(1)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [remark, setRemark] = useState('')
  const [contentTag, setContentTag] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [belongUserIds, setBelongUserIds] = useState<string[]>([])
  const { t, i18n: i18nInst } = useTranslation('record')
  const locale = i18nInst.language === 'en-US' ? 'en-US' : 'zh-CN'
  const [belongUserName, setBelongUserName] = useState('全部')
  const [recordId, setRecordId] = useState('')
  const [reimbursement, setReimbursement] = useState(0)
  const [showDate, setShowDate] = useState(false)
  const [showKeyboard, setShowKeyboard] = useState(true)
  const [suggestions, setSuggestions] = useState<SuggestionChip[]>([])
  const [removingSuggestion, setRemovingSuggestion] = useState(false)
  const [showAddChip, setShowAddChip] = useState(false)
  const [newChipText, setNewChipText] = useState('')
  const [images, setImages] = useState<RecordImage[]>([])
  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  const viewer = usePhotoViewer()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  /** 预填后锁住，避免随后的账本同步用偏好分类盖掉草稿 */
  const draftLockedRef = useRef(false)
  const draftBillIdRef = useRef('')

  const imagesRef = useRef(images)
  const photosRef = useRef(photos)
  imagesRef.current = images
  photosRef.current = photos

  const typeRef = useRef(type)
  const amountRef = useRef(amount)
  const dateRef = useRef(date)
  const remarkRef = useRef(remark)
  const contentTagRef = useRef(contentTag)
  const categoryIdRef = useRef(categoryId)
  const categoryNameRef = useRef(categoryName)
  const belongUserIdsRef = useRef(belongUserIds)
  const belongUserNameRef = useRef(belongUserName)
  const recordIdRef = useRef(recordId)
  const reimbursementRef = useRef(reimbursement)
  typeRef.current = type
  amountRef.current = amount
  dateRef.current = date
  remarkRef.current = remark
  contentTagRef.current = contentTag
  categoryIdRef.current = categoryId
  categoryNameRef.current = categoryName
  belongUserIdsRef.current = belongUserIds
  belongUserNameRef.current = belongUserName
  recordIdRef.current = recordId
  reimbursementRef.current = reimbursement

  const billRef = useRef(bill)
  billRef.current = bill
  const modeRef = useRef(mode)
  modeRef.current = mode
  const initialRef = useRef(initial)
  initialRef.current = initial
  const onSubmitRef = useRef(onSubmit)
  onSubmitRef.current = onSubmit
  const onDeleteRef = useRef(onDelete)
  onDeleteRef.current = onDelete
  const userIdRef = useRef(userId)
  userIdRef.current = userId
  const savingRef = useRef(saving)
  savingRef.current = saving

  const minDate = useMemo(() => new Date(2018, 0, 1), [])
  const maxDate = useMemo(() => new Date(), [])

  const canEdit = useMemo(() => {
    if (mode !== 'edit') return true
    const me = userId
    if (!me) return false
    if (String(initial?.userId) === String(me)) return true
    if (!bill || String(bill.creator) !== String(me)) return false
    const members = bill.users || []
    return !members.some((item: { id: string }) => String(item.id) === String(initial?.userId || ''))
  }, [mode, userId, initial, bill])

  const canDelete = mode === 'edit' && canEdit && !!recordId

  const categories = useMemo(
    () => visibleTypes(type === 2 ? bill?.incomesTypes : bill?.costTypes),
    [type, bill],
  )

  const categoryItems = useMemo(
    () =>
      categories.map((item: { id: string; name: string; nameEn?: string | null }) => {
        const icon = resolveCategoryIcon(item.name || '')
        return {
          id: item.id,
          name: item.name,
          nameEn: item.nameEn ?? null,
          iconClass: icon.iconClass,
          short: icon.short,
        }
      }),
    [categories],
  )

  const categoryPages = useMemo(
    () => chunkCategories(categoryItems, CAT_PAGE_SIZE),
    [categoryItems],
  )

  /** 打开/切收支/改选中时定位到含当前分类的页（配合 swipe 的 key 重挂） */
  useEffect(() => {
    if (categoryId) {
      setSuggestions(suggestionChips(categoryId, categoryName, contentTagRef.current, locale))
    }
  }, [categoryId, categoryName, locale])

  const catSwipeIndex = useMemo(
    () => pageIndexForCategoryId(categories, categoryId, CAT_PAGE_SIZE),
    [categories, categoryId],
  )

  const belongTags = useMemo(
    () => belongTagsComputed((bill?.users || []) as BillMember[], belongUserIds, type),
    [bill, belongUserIds, type],
  )

  const refreshSuggestions = useCallback((catId: string, catName: string, tag: string) => {
    setContentTag(tag)
    setCategoryId(catId)
    setCategoryName(catName)
    setSuggestions(suggestionChips(catId, catName, tag, locale))
    contentTagRef.current = tag
    categoryIdRef.current = catId
    categoryNameRef.current = catName
  }, [])

  const applyCategoryFromPref = useCallback(
    (t: number, currentBill: any) => {
      const list = visibleTypes(t === 2 ? currentBill?.incomesTypes : currentBill?.costTypes)
      const pref = getLastPref()
      let id = ''
      let name = ''
      if (pref) {
        id = t === 2 ? pref.incomesTypeId : pref.costTypeId
        name = t === 2 ? pref.incomesTypeName : pref.costTypeName
      }
      if (!list.some((item: any) => item.id === id)) {
        id = ''
        name = ''
      }
      refreshSuggestions(id, name, '')
    },
    [refreshSuggestions],
  )

  const applyTypeChange = useCallback(
    (next: number) => {
      const currentBill = billRef.current
      const users: BillMember[] = currentBill?.users || []
      const me = userIdRef.current || ''
      setType(next)
      typeRef.current = next
      if (next === 2 && belongUserIdsRef.current.length !== 1) {
        const ids = incomeDefault(users, undefined, me)
        const nextBelong = normalizeBelong(users, ids)
        setBelongUserIds(nextBelong.belongUserIds)
        setBelongUserName(nextBelong.belongUserName)
        belongUserIdsRef.current = nextBelong.belongUserIds
        belongUserNameRef.current = nextBelong.belongUserName
        Toast.show({ content: t('form.incomeSingleBelong') })
      }
      applyCategoryFromPref(next, currentBill)
      setRemark('')
      remarkRef.current = ''
    },
    [applyCategoryFromPref],
  )

  const syncFromProps = useCallback(() => {
    const currentBill = billRef.current
    if (!currentBill?.id) return
    const currentMode = modeRef.current
    if (
      draftLockedRef.current &&
      currentMode !== 'edit' &&
      String(currentBill.id) === draftBillIdRef.current
    ) {
      return
    }
    draftLockedRef.current = false
    const init = initialRef.current
    const users: BillMember[] = currentBill.users || []
    const me = userIdRef.current || ''
    const pref = getLastPref()

    if (currentMode === 'edit' && init?.id) {
      const nextType = init.type === 2 ? 2 : 1
      setType(nextType)
      typeRef.current = nextType
      const nextAmount = init.money != null ? String(init.money) : ''
      setAmount(nextAmount)
      amountRef.current = nextAmount
      const nextDate = toDayText(init.dateText) || toDayText(init.date) || today()
      setDate(nextDate)
      dateRef.current = nextDate
      const ids = Array.isArray(init.belongUserIds) ? init.belongUserIds.map(String) : []
      setBelongUserIds(ids)
      belongUserIdsRef.current = ids
      const nextBelongName = init.belongUserName || '全部'
      setBelongUserName(nextBelongName)
      belongUserNameRef.current = nextBelongName
      setRecordId(init.id)
      recordIdRef.current = init.id
      const nextReimb = init.reimbursement || 0
      setReimbursement(nextReimb)
      reimbursementRef.current = nextReimb
      const catId = nextType === 2 ? init.incomesTypeId : init.costTypeId
      const catName = nextType === 2 ? init.incomesTypeName : init.costTypeName
      const list = visibleTypes(nextType === 2 ? currentBill.incomesTypes : currentBill.costTypes)
      const ok = list.some((item: any) => item.id === catId)
      const parts = splitRemark(init.remark || '', ok ? catId : '', ok ? catName || '' : '')
      setRemark(parts.desc)
      remarkRef.current = parts.desc
      refreshSuggestions(ok ? catId || '' : '', ok ? catName || '' : '', parts.tag)
      const nextImages = Array.isArray(init.images)
        ? init.images.map((img: any) => ({
            id: img.id,
            sort: img.sort || 0,
            viewUrl: img.viewUrl || '',
          }))
        : []
      setImages(nextImages)
      imagesRef.current = nextImages
      setPhotos([])
      photosRef.current = []
      setShowKeyboard(false)
    } else {
      const nextDate = today()
      setDate(nextDate)
      dateRef.current = nextDate
      setRecordId('')
      recordIdRef.current = ''
      setAmount('')
      amountRef.current = ''
      setRemark('')
      remarkRef.current = ''
      const nextType = 1
      setType(nextType)
      typeRef.current = nextType
      setReimbursement(0)
      reimbursementRef.current = 0
      setImages([])
      imagesRef.current = []
      setPhotos([])
      photosRef.current = []
      setShowKeyboard(true)
      const prefIds = pref?.belongUserIds
      const ids =
        prefIds && prefIds.length
          ? prefIds.filter((id) => users.some((u) => String(u.id) === String(id)))
          : incomeDefault(users, undefined, me)
      const next = normalizeBelong(users, ids)
      setBelongUserIds(next.belongUserIds)
      setBelongUserName(next.belongUserName)
      belongUserIdsRef.current = next.belongUserIds
      belongUserNameRef.current = next.belongUserName
      applyCategoryFromPref(nextType, currentBill)
    }
  }, [applyCategoryFromPref, refreshSuggestions])

  useEffect(() => {
    syncFromProps()
  }, [bill, initial, mode, syncFromProps])

  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => {
        if (p.url) URL.revokeObjectURL(p.url)
      })
    }
  }, [])

  function onSelectCat(item: { id: string; name: string }) {
    if (!canEdit) return
    setShowKeyboard(false)
    refreshSuggestions(item.id, item.name, '')
  }

  function handleSetType(next: number) {
    if (!canEdit || next === type) return
    applyTypeChange(next === 2 ? 2 : 1)
  }

  function onToggleBelong(id: string) {
    if (!canEdit) return
    setShowKeyboard(false)
    const users: BillMember[] = bill?.users || []
    let ids: string[]
    if (type === 2) {
      if (!id) return
      ids = [id]
    } else if (!id) {
      ids = []
    } else {
      const current = belongUserIds
      ids = current.includes(id) ? current.filter((x) => x !== id) : current.concat(id)
    }
    const next = normalizeBelong(users, ids)
    setBelongUserIds(next.belongUserIds)
    setBelongUserName(next.belongUserName)
  }

  function onPickSuggestion(item: SuggestionChip) {
    if (!canEdit) return
    setShowKeyboard(false)
    if (removingSuggestion) {
      if (!item.custom) {
        Toast.show({ content: t('form.defaultSuggestionNoDelete') })
        return
      }
      removeCustomSuggestion(categoryId, item.text)
      const tag = contentTag === item.text ? '' : contentTag
      refreshSuggestions(categoryId, categoryName, tag)
      return
    }
    const tag = contentTag === item.text ? '' : item.text
    refreshSuggestions(categoryId, categoryName, tag)
  }

  function onAddSuggestion() {
    if (!canEdit) return
    if (!categoryId) {
      Toast.show({ content: t('form.selectCategoryFirst') })
      return
    }
    setNewChipText('')
    setShowAddChip(true)
  }

  function confirmAddChip() {
    const text = newChipText.trim()
    if (!text) return
    if (text.length > 10) {
      Toast.show({ content: t('form.maxChars10') })
      return
    }
    addCustomSuggestion(categoryId, text)
    refreshSuggestions(categoryId, categoryName, text)
  }

  function onKey(key: string) {
    setAmount((prev) => applyAmountKey(prev, key))
  }

  function openDate() {
    if (!canEdit) return
    setShowKeyboard(false)
    setShowDate(true)
  }

  function photoCount(nextImages = images, nextPhotos = photos) {
    return nextImages.length + nextPhotos.length
  }

  function onAddPhoto() {
    if (!canEdit) return
    const remain = MAX_PHOTOS - photoCount()
    if (remain <= 0) {
      Toast.show({ content: t('form.maxPhotos9') })
      return
    }
    fileInputRef.current?.click()
  }

  function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const files = Array.from(input.files || [])
    input.value = ''
    if (!files.length) return
    const accepted = photos.slice()
    let total = photoCount()
    for (const file of files) {
      if (total >= MAX_PHOTOS) {
        Toast.show({ content: t('form.maxPhotos9') })
        break
      }
      if (!file.size || file.size > MAX_PHOTO_BYTES) {
        Toast.show({ content: t('form.photoMax10MB') })
        continue
      }
      if (!file.type.startsWith('image/')) {
        Toast.show({ content: t('form.imageOnly') })
        continue
      }
      accepted.push({
        file,
        url: URL.createObjectURL(file),
        size: file.size,
      })
      total += 1
    }
    setPhotos(accepted)
    setShowKeyboard(false)
  }

  function onRemovePhoto(index: number) {
    if (!canEdit) return
    const list = photos.slice()
    const removed = list.splice(index, 1)[0]
    if (removed?.url) URL.revokeObjectURL(removed.url)
    setPhotos(list)
  }

  function onRemoveExisting(index: number) {
    if (!canEdit || mode !== 'edit') return
    const list = images.slice()
    list.splice(index, 1)
    setImages(list)
  }

  function onPreviewLocal(index: number) {
    viewer.open(
      photos.map((p) => p.url),
      index,
    )
  }

  function onPreviewExisting(index: number) {
    viewer.open(
      images.map((img) => img.viewUrl).filter(Boolean),
      index,
    )
  }

  /** 供父页上传成功后回写 serverId */
  function setPhotoServerIds(ids: Array<string | undefined>) {
    setPhotos((prev) => prev.map((p, i) => (ids[i] ? { ...p, serverId: ids[i] } : p)))
  }

  /**
   * 用解析草稿预填新增表单。
   * 不改归属人；先切收支再写备注，避免切类型清空备注。
   */
  function applyAiDraft(draft: AiDraft) {
    if (modeRef.current !== 'add') return
    const currentBill = billRef.current
    draftLockedRef.current = true
    draftBillIdRef.current = String(currentBill?.id || '')
    const nextType = Number(draft.type) === 2 ? 2 : 1
    if (typeRef.current !== nextType) {
      applyTypeChange(nextType)
    }
    const money = Number(draft.money)
    const nextAmount = Number.isFinite(money) ? String(money) : ''
    setAmount(nextAmount)
    amountRef.current = nextAmount
    const nextDate = draft.date || today()
    setDate(nextDate)
    dateRef.current = nextDate
    const list = visibleTypes(nextType === 2 ? currentBill?.incomesTypes : currentBill?.costTypes)
    const catId = nextType === 2 ? String(draft.incomesTypeId || '') : String(draft.costTypeId || '')
    const catName =
      nextType === 2 ? String(draft.incomesTypeName || '') : String(draft.costTypeName || '')
    const matched = list.find((item: any) => String(item.id) === catId)
    refreshSuggestions(matched ? catId : '', matched ? catName || matched.name : '', '')
    const nextRemark = String(draft.remark || '').slice(0, 150)
    setRemark(nextRemark)
    remarkRef.current = nextRemark
    setShowKeyboard(false)
  }

  function mergePref(): RecordPref {
    const prev = getLastPref() || emptyPref()
    if (typeRef.current === 1) {
      return {
        ...prev,
        costTypeId: categoryIdRef.current,
        costTypeName: categoryNameRef.current,
        belongUserIds: belongUserIdsRef.current.slice(),
        belongUserName: belongUserNameRef.current,
      }
    }
    return {
      ...prev,
      incomesTypeId: categoryIdRef.current,
      incomesTypeName: categoryNameRef.current,
      belongUserIds: belongUserIdsRef.current.slice(),
      belongUserName: belongUserNameRef.current,
    }
  }

  function buildPayload(): Record<string, any> | null {
    const money = Number(amountRef.current)
    if (!money) {
      Toast.show({ content: t('form.enterAmount') })
      return null
    }
    if (!categoryIdRef.current) {
      Toast.show({ content: t('form.selectCategoryFirst') })
      return null
    }
    if (typeRef.current === 2 && belongUserIdsRef.current.length !== 1) {
      Toast.show({ content: t('form.incomeBelongRequired') })
      return null
    }
    const payload: Record<string, any> = {
      billId: billRef.current.id,
      date: dayStartTs(dateRef.current),
      money,
      type: typeRef.current,
      belongUserIds: belongUserIdsRef.current,
      remark: composeRemark(contentTagRef.current, remarkRef.current),
    }
    if (recordIdRef.current) payload.id = recordIdRef.current
    if (typeRef.current === 1) {
      payload.costTypeId = categoryIdRef.current
      payload.reimbursement = reimbursementRef.current || 0
    } else {
      payload.incomesTypeId = categoryIdRef.current
    }
    if (recordIdRef.current) {
      const fromExisting = imagesRef.current.map((img) => img.id)
      const fromLocal = photosRef.current.map((p) => p.serverId).filter(Boolean) as string[]
      payload.imageIds = fromExisting.concat(fromLocal)
    }
    return payload
  }

  function handleConfirm() {
    if (!canEdit) {
      Toast.show({ content: t('detail.onlyEditOwn') })
      return
    }
    const payload = buildPayload()
    if (!payload) return
    const pref = mergePref()
    setLastPref(pref)
    onSubmitRef.current({ payload, pref, photos: photosRef.current.slice(), again: false })
  }

  /** 再记一笔：先保存当前数据，成功后由父页调用 resetForAgain */
  function handleAgain() {
    if (!canEdit) {
      Toast.show({ content: t('detail.onlyEditOwn') })
      return
    }
    if (savingRef.current) return
    const payload = buildPayload()
    if (!payload) return
    const pref = mergePref()
    setLastPref(pref)
    onSubmitRef.current({ payload, pref, photos: photosRef.current.slice(), again: true })
  }

  /** 保存成功后清空金额、内容与照片，保留日期/分类/归属人，继续记下一笔 */
  function resetForAgain() {
    draftLockedRef.current = false
    refreshSuggestions(categoryIdRef.current, categoryNameRef.current, '')
    setAmount('')
    amountRef.current = ''
    setRemark('')
    remarkRef.current = ''
    photosRef.current.forEach((p) => {
      if (p.url) URL.revokeObjectURL(p.url)
    })
    setPhotos([])
    photosRef.current = []
    setShowKeyboard(true)
  }

  /** 跳过当前草稿且没有后续时，丢掉预填内容，回到可手填的新增态 */
  function discardAiDraft() {
    if (modeRef.current !== 'add') return
    draftLockedRef.current = false
    draftBillIdRef.current = ''
    syncFromProps()
  }

  useImperativeHandle(ref, () => ({
    setPhotoServerIds,
    resetForAgain,
    applyAiDraft,
    discardAiDraft,
    get images() {
      return imagesRef.current
    },
    get photos() {
      return photosRef.current
    },
  }))

  const dateValue = useMemo(() => {
    const text = toDayText(date) || today()
    const parsed = dayjs(text)
    return parsed.isValid() ? parsed.toDate() : new Date()
  }, [date])

  return (
    <div className="record-form">
      <div className={`record-form__body${showKeyboard && canEdit ? ' with-kb' : ''}`}>
        <div className="record-form__type-switch">
          <button
            type="button"
            className={`record-form__type${type === 1 ? ' on cost' : ''}`}
            disabled={!canEdit}
            onClick={() => handleSetType(1)}
          >
            {t('expense')}
          </button>
          <button
            type="button"
            className={`record-form__type${type === 2 ? ' on income' : ''}`}
            disabled={!canEdit}
            onClick={() => handleSetType(2)}
          >
            {t('income')}
          </button>
        </div>

        <div
          className={`record-form__amount ${type === 1 ? 'cost' : 'income'}${showKeyboard ? ' editing' : ''}`}
          onClick={() => canEdit && setShowKeyboard(true)}
        >
          <span className="record-form__yen">¥</span>
          <span>{amount || '0.00'}</span>
        </div>

        {/* 分类：三行四列轮播 */}
        <div className="record-form__cat-section">
          {!categories.length ? (
            <div className="record-form__cat-empty muted">{t('form.noCategories')}</div>
          ) : (
            <Swiper
              key={`cat-${type}-${categoryId}-${categories.length}`}
              className="record-form__cat-swipe"
              loop={false}
              defaultIndex={catSwipeIndex}
              indicator={categoryPages.length > 1 ? undefined : false}
              indicatorProps={{ color: 'primary' }}
              style={{ '--height': '292px' } as React.CSSProperties}
            >
              {categoryPages.map((page, pageIndex) => (
                <Swiper.Item key={pageIndex}>
                  <div className="record-form__cat-grid">
                    {page.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`record-form__cat-item${categoryId === item.id ? ' on' : ''}`}
                        disabled={!canEdit}
                        onClick={() => onSelectCat(item)}
                      >
                        <span className="record-form__cat-icon">
                          {item.iconClass ? (
                            <i className={`iconfont ${item.iconClass}`} />
                          ) : (
                            item.short
                          )}
                        </span>
                        <span className="record-form__cat-name">{displayCatalogName(item, locale)}</span>
                      </button>
                    ))}
                  </div>
                </Swiper.Item>
              ))}
            </Swiper>
          )}
        </div>

        {categoryId ? (
          <div className="record-form__suggest">
            <div className="record-form__chips">
              {suggestions.map((item) => (
                <button
                  key={item.text}
                  type="button"
                  className={`record-form__chip${item.on ? ' on' : ''}`}
                  disabled={!canEdit}
                  onClick={() => onPickSuggestion(item)}
                >
                  {removingSuggestion && item.custom ? '× ' : ''}
                  {item.text}
                </button>
              ))}
              <button
                type="button"
                className="record-form__chip tool"
                disabled={!canEdit}
                onClick={onAddSuggestion}
              >
                +
              </button>
              <button
                type="button"
                className={`record-form__chip tool${removingSuggestion ? ' on' : ''}`}
                disabled={!canEdit}
                onClick={() => setRemovingSuggestion((v) => !v)}
              >
                -
              </button>
            </div>
            <div className="record-form__desc-box">
              <textarea
                className="record-form__desc"
                value={remark}
                maxLength={150}
                placeholder={t('form.remarkPlaceholder')}
                disabled={!canEdit}
                onChange={(e) => setRemark(e.target.value)}
                onFocus={() => setShowKeyboard(false)}
              />
              <div className="record-form__count">{remark.length}/150</div>
            </div>
          </div>
        ) : null}

        {mode === 'add' || mode === 'edit' ? (
          <div className="record-form__photos">
            <div className="record-form__photos-title">{t('form.photosTitle', { max: MAX_PHOTOS })}</div>
            <div className="record-form__photos-grid">
              {images.map((img, index) => (
                <div
                  key={img.id}
                  className="record-form__photo-item"
                  onPointerDown={isolatePhotoTap}
                  onTouchStart={isolatePhotoTap}
                  onClick={() => onPreviewExisting(index)}
                >
                  <img className="record-form__photo-thumb" src={img.viewUrl} alt="" />
                  {mode === 'edit' && canEdit ? (
                    <button
                      type="button"
                      className="record-form__photo-del"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemoveExisting(index)
                      }}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              ))}
              {photos.map((photo, index) => (
                <div
                  key={photo.url}
                  className="record-form__photo-item"
                  onPointerDown={isolatePhotoTap}
                  onTouchStart={isolatePhotoTap}
                  onClick={() => onPreviewLocal(index)}
                >
                  <img className="record-form__photo-thumb" src={photo.url} alt="" />
                  {canEdit ? (
                    <button
                      type="button"
                      className="record-form__photo-del"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemovePhoto(index)
                      }}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              ))}
              {canEdit && images.length + photos.length < MAX_PHOTOS ? (
                <button type="button" className="record-form__photo-add" onClick={onAddPhoto}>
                  +
                </button>
              ) : null}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="record-form__file-hidden"
              onChange={onFilePicked}
            />
          </div>
        ) : null}

        <List>
          <List.Item extra={date} clickable={canEdit} arrow={canEdit} onClick={openDate}>
            {t('form.dateLabel')}
          </List.Item>
        </List>

        <div className="record-form__belong">
          <div className="record-form__belong-title">{t('form.belongLabel')}</div>
          <div className="record-form__belong-tags">
            {belongTags.map((tag) => (
              <button
                key={tag.id === '' ? 'all' : tag.id}
                type="button"
                className={`record-form__belong-tag${tag.on ? ' on' : ''}`}
                disabled={!canEdit}
                onClick={() => onToggleBelong(tag.id)}
              >
                {tag.name}
              </button>
            ))}
          </div>
        </div>

        {canDelete ? (
          <button
            type="button"
            className="record-form__danger"
            onClick={() => recordId && onDeleteRef.current?.(recordId)}
          >
            {t('form.deleteRecord')}
          </button>
        ) : null}
      </div>

      {!showKeyboard && canEdit ? (
        <div className="record-form__submit-bar">
          {mode === 'add' ? (
            <button
              type="button"
              className="record-form__again"
              disabled={saving}
              onClick={handleAgain}
            >
              {t('common:keyboard.addAgain')}
            </button>
          ) : null}
          <button
            type="button"
            className="record-form__ok"
            disabled={saving}
            onClick={handleConfirm}
          >
            {mode === 'add' ? t('common:done') : t('common:save')}
          </button>
        </div>
      ) : null}

      {showKeyboard && canEdit ? (
        <MoneyKeyboard showAgain={false} confirmText={t('common:done')} onKey={onKey} onConfirm={() => setShowKeyboard(false)} />
      ) : null}

      <DatePicker
        title={t('form.selectDate')}
        visible={showDate}
        value={dateValue}
        min={minDate}
        max={maxDate}
        precision="day"
        onClose={() => setShowDate(false)}
        onConfirm={(val) => {
          setDate(dayjs(val).format('YYYY-MM-DD'))
          setShowDate(false)
        }}
      />

      <Dialog
        visible={showAddChip}
        title={t('form.customContentTitle')}
        content={
          <input
            className="record-form__chip-input"
            value={newChipText}
            maxLength={10}
            placeholder={t('form.customContentPlaceholder')}
            onChange={(e) => setNewChipText(e.target.value)}
          />
        }
        closeOnAction
        onClose={() => setShowAddChip(false)}
        actions={[
          [
            { key: 'cancel', text: t('common:cancel') },
            { key: 'confirm', text: t('common:confirm') },
          ],
        ]}
        onAction={(action) => {
          if (action.key === 'confirm') confirmAddChip()
        }}
      />

      <style>{`
        .record-form {
          display: flex;
          flex-direction: column;
          flex: 1;
          height: 100%;
          min-height: calc(100vh - 46px);
          background: #fff;
        }
        .record-form__body {
          flex: 1;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          padding-bottom: 8px;
        }
        .record-form__body.with-kb {
          padding-bottom: calc(240px + env(safe-area-inset-bottom));
        }
        .record-form__type-switch {
          display: flex;
          width: 140px;
          margin: 10px auto 0;
          overflow: hidden;
          background: #f2f3f5;
          border-radius: 16px;
        }
        .record-form__type {
          flex: 1;
          margin: 0;
          padding: 0;
          color: #999;
          font-size: 14px;
          line-height: 32px;
          text-align: center;
          background: transparent;
          border: none;
        }
        .record-form__type.on {
          background: #fff;
          font-weight: 600;
        }
        .record-form__type.on.cost { color: #c2413a; }
        .record-form__type.on.income { color: #1f7a4d; }
        .record-form__amount {
          display: flex;
          align-items: baseline;
          justify-content: center;
          width: fit-content;
          margin: 0 auto;
          padding: 12px 6px 4px;
          font-size: 36px;
          font-weight: 600;
          border-bottom: 2px solid transparent;
        }
        .record-form__amount.cost { color: #c2413a; }
        .record-form__amount.income { color: #1f7a4d; }
        .record-form__amount.editing { border-bottom-color: currentColor; }
        .record-form__yen { margin-right: 4px; font-size: 20px; }
        .record-form__cat-section { margin-top: 4px; }
        .record-form__cat-empty { padding: 16px; text-align: center; }
        .record-form__cat-swipe { height: 292px; box-sizing: border-box; }
        .record-form__cat-swipe .adm-swiper,
        .record-form__cat-swipe .adm-swiper-item { height: 100%; }
        .record-form__cat-grid {
          display: flex;
          flex-wrap: wrap;
          align-content: flex-start;
          height: 100%;
          padding: 4px 6px 28px;
          box-sizing: border-box;
        }
        .record-form__cat-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 25%;
          margin: 0;
          padding: 6px 2px;
          background: transparent;
          border: none;
        }
        .record-form__cat-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 42px;
          height: 42px;
          color: #4b5563;
          font-size: 18px;
          line-height: 40px;
          text-align: center;
          border: 1px solid #d1d5db;
          border-radius: 21px;
          background: transparent;
          box-sizing: border-box;
        }
        .record-form__cat-icon .iconfont { font-size: 18px; line-height: 1; }
        .record-form__cat-item.on .record-form__cat-icon {
          color: #1f6f5b;
          border-color: #1f6f5b;
          border-width: 2px;
        }
        .record-form__cat-name {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          max-width: 100%;
          min-height: 27px;
          padding: 0 2px;
          box-sizing: border-box;
          margin-top: 4px;
          overflow: hidden;
          color: #666;
          font-size: 11px;
          line-height: 1.25;
          text-align: center;
          white-space: normal;
          word-break: break-word;
        }
        .record-form__cat-item.on .record-form__cat-name { color: #1f6f5b; }
        .record-form__suggest { padding: 4px 12px 0; }
        .record-form__chips { display: flex; flex-wrap: wrap; }
        .record-form__chip {
          margin: 0 8px 8px 0;
          padding: 5px 11px;
          border: none;
          border-radius: 14px;
          color: #666;
          font-size: 13px;
          background: #f3f4f6;
          cursor: pointer;
        }
        .record-form__chip.on { color: #1f6f5b; background: #e7f3ef; }
        .record-form__chip.tool { min-width: 32px; text-align: center; color: #999; }
        .record-form__desc-box { position: relative; margin: 4px 0 8px; }
        .record-form__desc {
          width: 100%;
          height: 70px;
          padding: 4px 0 18px;
          border: none;
          resize: none;
          font-size: 14px;
          line-height: 1.5;
          box-sizing: border-box;
        }
        .record-form__count {
          position: absolute;
          right: 0;
          bottom: 0;
          color: #bbb;
          font-size: 11px;
        }
        .record-form__photos { padding: 8px 12px 4px; }
        .record-form__photos-title { margin-bottom: 6px; color: #666; font-size: 13px; }
        .record-form__photos-grid { display: flex; flex-wrap: wrap; }
        .record-form__photo-item, .record-form__photo-add {
          position: relative;
          width: 74px;
          height: 74px;
          margin: 0 8px 8px 0;
          overflow: hidden;
          border-radius: 6px;
          background: #f3f4f6;
          touch-action: manipulation;
        }
        .record-form__photo-thumb { width: 100%; height: 100%; object-fit: cover; }
        .record-form__photo-del {
          position: absolute;
          top: 0;
          right: 0;
          width: 20px;
          height: 20px;
          margin: 0;
          padding: 0;
          border: none;
          border-radius: 0 0 0 6px;
          color: #fff;
          font-size: 14px;
          line-height: 20px;
          text-align: center;
          background: rgba(0, 0, 0, 0.45);
        }
        .record-form__photo-add {
          color: #999;
          font-size: 32px;
          line-height: 74px;
          text-align: center;
          border: 1px dashed #d0d3d9;
          background: #fafafa;
        }
        .record-form__file-hidden { display: none; }
        .record-form__belong {
          padding: 10px 16px 2px;
          border-top: 1px solid #f0f0f0;
        }
        .record-form__belong-title { margin-bottom: 8px; color: #323233; font-size: 14px; }
        .record-form__belong-tags { display: flex; flex-wrap: wrap; }
        .record-form__belong-tag {
          margin: 0 8px 8px 0;
          padding: 5px 14px;
          border: 1px solid #dcdee0;
          border-radius: 14px;
          color: #666;
          font-size: 13px;
          background: #fff;
        }
        .record-form__belong-tag.on {
          color: #fff;
          border-color: #1f6f5b;
          background: #1f6f5b;
        }
        .record-form__danger {
          display: block;
          width: calc(100% - 24px);
          margin: 12px auto;
          padding: 0;
          border: none;
          color: #c2413a;
          font-size: 15px;
          line-height: 40px;
          text-align: center;
          background: transparent;
        }
        .record-form__submit-bar {
          display: flex;
          flex-shrink: 0;
          padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
          background: #fff;
          box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.04);
        }
        .record-form__again, .record-form__ok {
          flex: 1;
          height: 44px;
          margin: 0 4px;
          border: none;
          border-radius: 6px;
          font-size: 15px;
        }
        .record-form__again { color: #1f6f5b; background: #e7f3ef; }
        .record-form__ok { color: #fff; background: #1f6f5b; }
        .record-form__again:disabled, .record-form__ok:disabled { opacity: 0.6; }
        .record-form__chip-input {
          display: block;
          width: 100%;
          margin: 8px 0;
          padding: 8px 10px;
          border: 1px solid #dcdee0;
          border-radius: 6px;
          font-size: 15px;
          box-sizing: border-box;
        }
      `}</style>
      {viewer.node}
    </div>
  )
})

export default RecordForm
