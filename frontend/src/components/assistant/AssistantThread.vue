<template>
  <div class="assistant-thread">
    <div ref="$scroll" class="thread-scroll">
      <div v-if="!messages.length" class="welcome">
        <p class="welcome-title">{{ loading ? '正在载入…' : '账本助手' }}</p>
        <p class="welcome-text">
          {{ loading ? '正在载入这段对话' : '想查本账本的花销、预算或年度数据，直接问我。' }}
        </p>
      </div>
      <div v-for="m in messages" :key="m.id" class="bubble" :class="m.role">
        <div v-if="m.role === 'user'" class="bubble-body user-body">{{ messageText(m) }}</div>
        <div v-else class="bubble-body assistant-body">
          <MarkdownRender
            :content="messageText(m)"
            v-bind="ASSISTANT_RENDER_OPTIONS"
            :custom-id="ASSISTANT_CUSTOM_ID"
          />
        </div>
      </div>
      <div v-if="statusLabel" class="status-line">{{ statusLabel }}</div>
      <div v-if="error && viewingLive" class="error-line">
        <span>{{ error.message || '请求失败' }}</span>
        <button type="button" class="retry-btn" @click="emit('retry')">重试</button>
      </div>
    </div>
    <form class="composer" @submit.prevent="onSubmit">
      <el-input
        v-model="draft"
        type="textarea"
        :rows="2"
        maxlength="2000"
        show-word-limit
        resize="none"
        placeholder="例如：这个月花了多少？预算还剩多少？"
        :disabled="busy"
        @keydown.enter.exact.prevent="onSubmit"
      />
      <el-button v-if="busy" class="composer-action stop-btn" @click="onStop">
        <span class="stop-icon" aria-hidden="true"></span>停止
      </el-button>
      <el-button v-else class="composer-action" type="primary" :disabled="!draft.trim()" @click="onSubmit">发送</el-button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { MarkdownRender } from 'markstream-vue'
import type { UIMessage } from 'ai'
import { ASSISTANT_CUSTOM_ID, ASSISTANT_RENDER_OPTIONS, registerAssistantRender } from './assistant-markdown'

const props = defineProps<{
  messages: UIMessage[]
  statusLabel: string
  busy: boolean
  viewingLive: boolean
  loading?: boolean
  error?: Error
  messageText: (m: UIMessage) => string
}>()

const emit = defineEmits<{
  send: [text: string]
  retry: []
  stop: []
}>()

const draft = ref('')
const $scroll = ref<HTMLElement | null>(null)

onMounted(() => {
  registerAssistantRender()
})

const scrollToBottom = async () => {
  await nextTick()
  const el = $scroll.value
  if (el) el.scrollTop = el.scrollHeight
}

watch(
  () => {
    const last = props.messages[props.messages.length - 1]
    return [props.messages.length, props.statusLabel, last ? props.messageText(last) : ''] as const
  },
  () => {
    void scrollToBottom()
  }
)

const onSubmit = () => {
  const text = draft.value.trim()
  if (!text || props.busy) return
  emit('send', text)
  draft.value = ''
}

const onStop = () => {
  emit('stop')
}
</script>

<style scoped lang="scss">
.assistant-thread {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}
.thread-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px;
}
.welcome {
  padding: 28px 8px 16px;
  text-align: center;
  color: var(--ledger-muted);
  .welcome-title {
    margin: 0 0 8px;
    font-size: 18px;
    font-weight: 700;
    color: var(--ledger-ink);
  }
  .welcome-text {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
  }
}
.bubble {
  margin-bottom: 12px;
  display: flex;
  &.user {
    justify-content: flex-end;
  }
  &.assistant {
    justify-content: flex-start;
  }
}
.bubble-body {
  max-width: 92%;
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 13px;
  line-height: 1.55;
  word-break: break-word;
}
.user-body {
  background: var(--ledger-accent);
  color: #fff;
  white-space: pre-wrap;
}
.assistant-body {
  background: var(--ledger-accent-soft);
  color: var(--ledger-ink);
  :deep(p) {
    margin: 0 0 0.5em;
  }
  :deep(p:last-child) {
    margin-bottom: 0;
  }
  :deep(ul),
  :deep(ol) {
    margin: 0.35em 0;
    padding-left: 1.2em;
  }
}
.status-line {
  font-size: 12px;
  color: var(--ledger-muted);
  padding: 4px 2px 8px;
}
.error-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--ledger-expense);
  padding: 4px 2px 8px;
}
.retry-btn {
  border: none;
  background: transparent;
  color: var(--ledger-accent);
  cursor: pointer;
  padding: 0;
  font-size: 12px;
}
.composer {
  display: flex;
  gap: 8px;
  align-items: stretch;
  padding: 10px 12px 12px;
  border-top: 1px solid var(--ledger-line);
  background: var(--ledger-surface);
  :deep(.el-textarea) {
    flex: 1;
    min-width: 0;
  }
  :deep(.el-textarea__inner) {
    font-size: 13px;
    height: 100%;
  }
  .composer-action {
    height: auto;
    margin: 0;
    padding: 0 16px;
    flex: 0 0 auto;
    align-self: stretch;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .stop-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }
}
.stop-icon {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: currentColor;
  flex: 0 0 auto;
}
</style>
