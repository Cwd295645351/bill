<template>
  <div class="page">
    <van-nav-bar title="记一笔" fixed placeholder>
      <template #right>
        <span class="link" @click="openBills">{{ billName }}</span>
      </template>
    </van-nav-bar>

    <van-empty v-if="!loading && !bills.length" description="还没有账本，请先加入或在电脑端创建">
      <van-button size="small" type="primary" color="#1f6f5b" @click="goBills">去账本</van-button>
    </van-empty>

    <van-loading v-else-if="loading && !bill" class="center" />

    <template v-else-if="bill">
      <div class="mode-switch">
        <button type="button" class="mode" :class="{ on: entryMode === 'manual' }" @click="entryMode = 'manual'">手工记账</button>
        <button type="button" class="mode" :class="{ on: entryMode === 'sentence' }" @click="entryMode = 'sentence'">一句话解析</button>
        <button type="button" class="mode" :class="{ on: entryMode === 'screenshot' }" @click="entryMode = 'screenshot'">账单截图</button>
      </div>
      <div v-show="entryMode === 'sentence'" class="sentence-bar">
        <van-field
          v-model="sentenceText"
          rows="2"
          autosize
          type="textarea"
          maxlength="2000"
          placeholder="用一句话描述花费、收入或混合内容，例如今天午饭 35、工资到账 12000"
        />
        <div class="sentence-actions">
          <van-button size="small" type="primary" color="#1f6f5b" :loading="parsing" :disabled="parsing" @click="onParseSentence">
            {{ parsing ? '解析中' : '解析' }}
          </van-button>
        </div>
        <div class="sentence-tip">解析只预填草稿，确认后才保存。解析失败仍可切回手工记账。</div>
      </div>
      <div v-show="entryMode === 'screenshot'" class="sentence-bar">
        <div class="sentence-tip">从相册选择 1～9 张账单列表截图（jpeg/png/webp），一次解析；截图不会保存为附图。</div>
        <input
          ref="shotInputRef"
          class="shot-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          @change="onShotFilesChange"
        />
        <div class="sentence-actions">
          <van-button size="small" plain color="#1f6f5b" @click="shotInputRef?.click()">选图（{{ shotFiles.length }}/9）</van-button>
          <van-button v-if="shotFiles.length" size="small" plain @click="shotFiles = []">清空</van-button>
          <van-button size="small" type="primary" color="#1f6f5b" :loading="parsing" :disabled="parsing" @click="onParseScreenshot">
            {{ parsing ? '解析中' : '解析' }}
          </van-button>
        </div>
      </div>
      <div v-show="entryMode === 'manual'" class="manual-wrap">
        <div v-if="prefillHint || queueHint || canSkip" class="draft-status">
          <span v-if="queueHint" class="queue-hint">{{ queueHint }}</span>
          <span v-if="canSkip" class="skip" @click="onSkipDraft">跳过当前条</span>
          <div v-if="prefillHint" class="prefill-hint">{{ prefillHint }}</div>
        </div>
        <RecordForm
          ref="formRef"
          :bill="bill"
          mode="add"
          :saving="saving"
          @submit="onSubmit"
        />
      </div>
    </template>

    <van-popup v-model:show="showBills" position="bottom" round>
      <van-picker
        title="选择账本"
        :columns="billColumns"
        @confirm="onPickBill"
        @cancel="showBills = false"
      />
    </van-popup>

    <van-popup v-model:show="showDraftList" position="bottom" round @closed="onDraftListClosed">
      <div class="draft-sheet">
        <div class="draft-title">请选择要记的一条</div>
        <div
          v-for="(item, index) in draftList"
          :key="index"
          class="draft-item"
          @click="onPickDraft(index)"
        >
          <span>{{ item.type === 2 ? '收入' : '支出' }}</span>
          <span>{{ (item.type === 2 ? item.incomesTypeName : item.costTypeName) || '类型待选' }}</span>
          <span>{{ item.money }}</span>
          <span>{{ item.date }}</span>
        </div>
        <van-button block plain @click="abandonDraftList">关闭并放弃</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import RecordForm from '@/components/RecordForm.vue'
import { getBillDetail, getBillList } from '@/api/bill'
import { addTransaction } from '@/api/transaction'
import { parseImage, parseOne, readClientTimeZone, type ParseDraftItem } from '@/api/ai'
import { useBillContextStore } from '@/stores/bill-context'
import { setLastPref, type RecordPref } from '@/utils/record-pref'
import {
  hideSaveLoading,
  showSaveLoading,
  uploadPendingPhotos,
  type PendingPhoto,
} from '@/utils/upload-photos'

const PREFILL_HINT = '已预填，请确认后保存；归属沿用默认，请手改'

const router = useRouter()
const billCtx = useBillContextStore()

const bills = ref<any[]>([])
const bill = ref<any>(null)
const billName = ref('请选择账本')
const loading = ref(false)
const saving = ref(false)
const showBills = ref(false)
const formRef = ref<InstanceType<typeof RecordForm> | null>(null)
/** 默认进入手工记账；一句话 / 账单截图用顶部切换 */
const entryMode = ref<'manual' | 'sentence' | 'screenshot'>('manual')
const sentenceText = ref('')
const shotFiles = ref<File[]>([])
const shotInputRef = ref<HTMLInputElement | null>(null)
const parsing = ref(false)
const prefillHint = ref('')
const showDraftList = ref(false)
const draftList = ref<ParseDraftItem[]>([])
const draftQueue = ref<ParseDraftItem[]>([])
const queueHint = ref('')
const canSkip = ref(false)
const pickedDraft = ref(false)

const billColumns = computed(() => bills.value.map((b) => ({ text: b.name, value: b.id })))

function resetSentenceState() {
  entryMode.value = 'manual'
  sentenceText.value = ''
  prefillHint.value = ''
  showDraftList.value = false
  draftList.value = []
  draftQueue.value = []
  queueHint.value = ''
  canSkip.value = false
}

async function useBill(id: string, name?: string) {
  const res = await getBillDetail(id)
  if (res.retCode !== 0 || !res.data) {
    showToast(res.message || '加载账本失败')
    return
  }
  bill.value = res.data
  billName.value = name || res.data.name
  billCtx.setCurrentBill(res.data)
  resetSentenceState()
}

async function loadBills() {
  loading.value = true
  try {
    const res = await getBillList()
    bills.value = res.retCode === 0 && Array.isArray(res.data) ? res.data : []
    if (!bills.value.length) {
      bill.value = null
      billName.value = '还没有账本'
      return
    }
    const last = billCtx.currentBillId
    const current = bills.value.find((b) => b.id === last) || bills.value[0]
    await useBill(current.id, current.name)
  } finally {
    loading.value = false
  }
}

function openBills() {
  if (!bills.value.length) {
    goBills()
    return
  }
  showBills.value = true
}

function onPickBill({ selectedOptions }: any) {
  showBills.value = false
  const id = selectedOptions?.[0]?.value
  const name = selectedOptions?.[0]?.text
  if (id) useBill(id, name)
}

function goBills() {
  router.replace({ name: 'bills' })
}

function applyDraft(item: ParseDraftItem, remain: number) {
  formRef.value?.applyAiDraft?.(item)
  entryMode.value = 'manual'
  prefillHint.value = PREFILL_HINT
  queueHint.value = remain > 0 ? `还剩 ${remain} 条待确认` : ''
  canSkip.value = true
}

async function onParseSentence() {
  if (parsing.value) return
  if (!bill.value?.id) {
    showToast('请选择账本')
    return
  }
  const text = sentenceText.value.trim()
  if (!text) {
    showToast('请输入一句话')
    return
  }
  parsing.value = true
  try {
    const res = await parseOne({
      billId: bill.value.id,
      text,
      timezone: readClientTimeZone(),
    })
    if (res.retCode !== 0 || !res.data || !Array.isArray(res.data.items) || !res.data.items.length) {
      showToast(res.message || '解析失败，可继续手填')
      return
    }
    const items = res.data.items
    if (items.length === 1) {
      draftQueue.value = []
      applyDraft(items[0], 0)
      return
    }
    pickedDraft.value = false
    draftList.value = items
    showDraftList.value = true
  } catch {
    showToast('解析失败，可继续手填')
  } finally {
    parsing.value = false
  }
}

function onShotFilesChange(e: Event) {
  const input = e.target as HTMLInputElement
  const list = Array.from(input.files || []).slice(0, 9)
  shotFiles.value = list
  input.value = ''
}

async function onParseScreenshot() {
  if (parsing.value) return
  if (!bill.value?.id) {
    showToast('请选择账本')
    return
  }
  if (!shotFiles.value.length) {
    showToast('请选择 1～9 张图片')
    return
  }
  parsing.value = true
  try {
    const res = await parseImage({
      billId: bill.value.id,
      files: shotFiles.value,
      timezone: readClientTimeZone(),
    })
    if (res.retCode !== 0 || !res.data || !Array.isArray(res.data.items) || !res.data.items.length) {
      showToast(res.message || '解析失败，可继续手填')
      return
    }
    const items = res.data.items
    if (items.length === 1) {
      draftQueue.value = []
      applyDraft(items[0], 0)
      return
    }
    pickedDraft.value = false
    draftList.value = items
    showDraftList.value = true
  } catch {
    showToast('解析失败，可继续手填')
  } finally {
    parsing.value = false
  }
}

function abandonDraftList() {
  pickedDraft.value = false
  showDraftList.value = false
}

function onDraftListClosed() {
  if (!pickedDraft.value) {
    draftList.value = []
  }
}

function onPickDraft(index: number) {
  const list = draftList.value
  const picked = list[index]
  if (!picked) return
  pickedDraft.value = true
  const queue = list.filter((_, i) => i !== index)
  showDraftList.value = false
  draftList.value = []
  draftQueue.value = queue
  applyDraft(picked, queue.length)
}

function onSkipDraft() {
  const queue = draftQueue.value.slice()
  if (!queue.length) {
    formRef.value?.discardAiDraft?.()
    canSkip.value = false
    queueHint.value = ''
    prefillHint.value = ''
    draftQueue.value = []
    return
  }
  const next = queue.shift() as ParseDraftItem
  draftQueue.value = queue
  applyDraft(next, queue.length)
}

async function onSubmit(detail: {
  payload: Record<string, any>
  pref: RecordPref
  photos: PendingPhoto[]
  again: boolean
}) {
  if (saving.value) return
  const { payload, pref, photos, again } = detail
  saving.value = true
  try {
    const list = Array.isArray(photos) ? photos : []
    if (list.length) {
      const serverIds = await uploadPendingPhotos(payload.billId, list, (ids) => {
        formRef.value?.setPhotoServerIds?.(ids)
      })
      if (!serverIds) return
      showSaveLoading('保存中')
      const res = await addTransaction({ ...payload, imageIds: serverIds })
      if (res.retCode !== 0) {
        showToast(res.message || '保存失败')
        return
      }
    } else {
      showSaveLoading('保存中')
      const res = await addTransaction(payload)
      if (res.retCode !== 0) {
        showToast(res.message || '保存失败')
        return
      }
    }
    setLastPref(pref)
    billCtx.setCurrentBillId(payload.billId)
    hideSaveLoading()
    showToast('已保存')
    if (again) {
      formRef.value?.resetForAgain?.()
      sentenceText.value = ''
      const queue = draftQueue.value.slice()
      if (queue.length) {
        const next = queue.shift() as ParseDraftItem
        draftQueue.value = queue
        applyDraft(next, queue.length)
      } else {
        prefillHint.value = ''
        queueHint.value = ''
        canSkip.value = false
        draftQueue.value = []
      }
    } else {
      resetSentenceState()
      router.push({ name: 'bill-detail', params: { id: payload.billId } })
    }
  } finally {
    hideSaveLoading()
    saving.value = false
  }
}

onMounted(loadBills)
</script>

<style scoped>
.link {
  color: #1f6f5b;
  font-size: 13px;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.center {
  display: flex;
  justify-content: center;
  padding: 48px;
}
.page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.mode-switch {
  display: flex;
  width: auto;
  max-width: 100%;
  margin: 10px 12px 4px;
  overflow: hidden;
  background: #f2f3f5;
  border-radius: 16px;
}
.mode {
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
.mode.on {
  background: #fff;
  color: #1f6f5b;
  font-weight: 600;
}
.manual-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.draft-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 4px 16px 0;
}
.sentence-tip {
  padding: 0 4px 10px;
  font-size: 12px;
  color: #5b6b66;
  line-height: 1.4;
}
.sentence-bar {
  padding: 8px 12px 0;
  background: #f7faf8;
}
.shot-input {
  display: none;
}
.sentence-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
}
.queue-hint,
.skip,
.prefill-hint {
  font-size: 12px;
  color: #5b6b66;
}
.skip {
  color: #1f6f5b;
}
.prefill-hint {
  padding: 0 4px 8px;
  line-height: 1.4;
}
.draft-sheet {
  padding: 16px 16px 24px;
}
.draft-title {
  font-weight: 600;
  margin-bottom: 8px;
}
.draft-item {
  display: flex;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid #eef2f0;
  font-size: 14px;
}
</style>
