<template>
  <div class="assistant-prefs">
    <div class="prefs-title">回答偏好</div>
    <el-form label-position="top" size="small">
      <el-form-item label="风格">
        <el-radio-group v-model="local.answerStyle">
          <el-radio-button value="concise">简洁</el-radio-button>
          <el-radio-button value="detailed">详细</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="金额侧重点">
        <el-radio-group v-model="local.amountFocus">
          <el-radio-button value="consumption">总消费</el-radio-button>
          <el-radio-button value="expense">总支出</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="备注（可选，最多 100 字）">
        <el-input
          v-model="local.note"
          type="textarea"
          :rows="2"
          maxlength="100"
          show-word-limit
          placeholder="例如：回答尽量用列表"
        />
      </el-form-item>
      <div class="prefs-actions">
        <el-button type="primary" size="small" :loading="saving" @click="onSave">保存</el-button>
        <el-button size="small" :disabled="saving" @click="onClear">清空偏好</el-button>
      </div>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import type { ChatPreferences } from './api'

const props = defineProps<{
  preferences: ChatPreferences
}>()

const emit = defineEmits<{
  save: [patch: Partial<ChatPreferences>]
  clear: []
}>()

const saving = ref(false)
const local = reactive({
  answerStyle: props.preferences.answerStyle,
  amountFocus: props.preferences.amountFocus,
  note: props.preferences.note || ''
})

watch(
  () => props.preferences,
  (p) => {
    local.answerStyle = p.answerStyle
    local.amountFocus = p.amountFocus
    local.note = p.note || ''
  },
  { deep: true }
)

const onSave = async () => {
  const note = local.note.trim()
  if (note.length > 100) {
    ElMessage.warning('备注不能超过 100 字')
    return
  }
  saving.value = true
  try {
    emit('save', {
      answerStyle: local.answerStyle,
      amountFocus: local.amountFocus,
      note: note || null
    })
  } finally {
    saving.value = false
  }
}

const onClear = () => {
  emit('clear')
}
</script>

<style scoped lang="scss">
.assistant-prefs {
  padding: 12px 14px 16px;
  border-top: 1px solid var(--ledger-line);
  background: var(--ledger-surface);
}
.prefs-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--ledger-ink);
  margin-bottom: 8px;
}
.prefs-actions {
  display: flex;
  gap: 8px;
}
:deep(.el-form-item) {
  margin-bottom: 10px;
}
:deep(.el-form-item__label) {
  font-size: 12px;
  color: var(--ledger-muted);
  padding-bottom: 2px;
}
/* 增大分段按钮命中区，避免点击落到间隙上无响应 */
:deep(.el-radio-button__inner) {
  min-height: 30px;
  min-width: 62px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
}
</style>
