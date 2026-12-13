<template>
  <div class="assistant-root">
    <transition name="assistant-panel">
      <div v-if="panelOpen" class="assistant-panel" role="dialog" aria-label="账本助手">
        <header class="panel-header">
          <div class="header-main">
            <span class="brand">账本助手</span>
            <span class="session-name" :title="sessionTitle">{{ sessionTitle }}</span>
          </div>
          <div class="header-actions">
            <el-button text size="small" @click="showPrefs = !showPrefs">
              {{ showPrefs ? '对话' : '偏好' }}
            </el-button>
            <el-button text size="small" @click="panelOpen = false">收起</el-button>
          </div>
        </header>
        <div class="panel-body">
          <AssistantHistory
            :groups="groups"
            :current-id="sessionId"
            :streaming-ids="streamingIds"
            :loading="historyLoading"
            @new="startNewSession"
            @select="switchSession"
            @remove="removeSession"
          />
          <div class="panel-main">
            <AssistantPrefs
              v-if="showPrefs"
              :preferences="preferences"
              @save="onSavePrefs"
              @clear="clearPreferences"
            />
            <AssistantThread
              v-else
              :messages="messages"
              :status-label="statusLabel"
              :busy="busy"
              :loading="viewLoading"
              :viewing-live="viewingLive"
              :error="error"
              :message-text="messageText"
              @send="sendUserText"
              @stop="stopGeneration"
              @retry="retryLast"
            />
          </div>
        </div>
      </div>
    </transition>
    <button
      type="button"
      class="assistant-fab"
      :class="{ open: panelOpen }"
      aria-label="打开账本助手"
      @click="panelOpen = !panelOpen"
    >
      <span class="fab-label">{{ panelOpen ? '收起' : '问' }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import AssistantHistory from './AssistantHistory.vue'
import AssistantThread from './AssistantThread.vue'
import AssistantPrefs from './AssistantPrefs.vue'
import { useAssistantChat } from './use-assistant-chat'
import type { ChatPreferences } from './api'

const showPrefs = ref(false)

const {
  sessionId,
  sessionTitle,
  panelOpen,
  groups,
  preferences,
  historyLoading,
  viewLoading,
  streamingIds,
  messages,
  statusLabel,
  busy,
  viewingLive,
  error,
  messageText,
  sendUserText,
  stopGeneration,
  retryLast,
  startNewSession,
  switchSession,
  removeSession,
  savePreferences,
  clearPreferences
} = useAssistantChat()

const onSavePrefs = async (patch: Partial<ChatPreferences>) => {
  const ok = await savePreferences(patch)
  if (ok) showPrefs.value = false
}
</script>

<style scoped lang="scss">
.assistant-root {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1800;
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
}
.assistant-fab {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  background: var(--ledger-accent);
  color: #fff;
  box-shadow: 0 6px 18px rgba(31, 111, 91, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.18s ease, background 0.18s ease;
  &:hover {
    transform: translateY(-1px);
    background: #195e4d;
  }
  &.open {
    background: var(--ledger-ink);
  }
  .fab-label {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.02em;
  }
}
.assistant-panel {
  position: absolute;
  right: 0;
  bottom: 64px;
  width: min(960px, calc(100vw - 48px));
  height: min(760px, calc(100vh - 96px));
  background: var(--ledger-surface);
  border: 1px solid var(--ledger-line);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(31, 36, 48, 0.14);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px 8px 14px;
  border-bottom: 1px solid var(--ledger-line);
  background: #fffcf8;
}
.header-main {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}
.brand {
  font-size: 15px;
  font-weight: 700;
  color: var(--ledger-accent);
  flex: 0 0 auto;
}
.session-name {
  font-size: 12px;
  color: var(--ledger-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.header-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 4px;
  :deep(.el-button) {
    min-height: 28px;
    padding: 0 12px;
    margin: 0;
  }
}
.panel-body {
  display: flex;
  flex: 1;
  min-height: 0;
}
.panel-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.assistant-panel-enter-active,
.assistant-panel-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.assistant-panel-enter-from,
.assistant-panel-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.98);
}
</style>
