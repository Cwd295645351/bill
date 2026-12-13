<template>
  <aside class="assistant-history">
    <div class="history-head">
      <el-button class="new-chat-btn" type="primary" plain @click="emit('new')">开启新对话</el-button>
    </div>
    <div v-loading="loading" class="history-body">
      <div v-if="!groups.length && !loading" class="empty">暂无历史对话</div>
      <div v-for="group in groups" :key="group.label" class="group">
        <div class="group-label">{{ group.label }}</div>
        <div
          v-for="item in group.sessions"
          :key="item.id"
          class="session-row"
          :class="{ active: item.id === currentId }"
          @click="emit('select', item.id)"
        >
          <span class="session-title" :title="item.title">{{ item.title }}</span>
          <span v-if="streamingIds.includes(item.id)" class="live-dot" title="回答中" /> 
          <button
            type="button"
            class="del-btn"
            title="删除"
            :aria-label="`删除对话：${item.title}`"
            @click.stop="emit('remove', item.id)"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { SessionGroup } from './api'

defineProps<{
  groups: SessionGroup[]
  currentId: string | null
  streamingIds: string[]
  loading: boolean
}>()

const emit = defineEmits<{
  new: []
  select: [id: string]
  remove: [id: string]
}>()
</script>

<style scoped lang="scss">
.assistant-history {
  width: 168px;
  flex: 0 0 168px;
  border-right: 1px solid var(--ledger-line);
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #faf9f6;
}
.history-head {
  padding: 12px 10px 8px;
  display: flex;
  justify-content: center;
}
.new-chat-btn {
  width: 100%;
  height: 34px;
  font-size: 13px;
  margin: 0;
}
.history-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 6px 10px;
}
.empty {
  font-size: 12px;
  color: var(--ledger-faint);
  padding: 12px 6px;
  text-align: center;
}
.group-label {
  font-size: 11px;
  color: var(--ledger-faint);
  padding: 8px 6px 4px;
}
.session-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  color: var(--ledger-ink);
  &:hover {
    background: var(--ledger-accent-soft);
  }
  &.active {
    background: var(--ledger-accent-soft);
    color: var(--ledger-accent);
    font-weight: 600;
  }
}
.session-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.live-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ledger-accent);
  animation: live-pulse 1.1s ease-in-out infinite;
}
@keyframes live-pulse {
  0%,
  100% {
    opacity: 0.25;
    transform: scale(0.8);
  }
  50% {
    opacity: 1;
    transform: scale(1);
  }
}
.del-btn {
  flex: 0 0 auto;
  border: none;
  background: transparent;
  color: var(--ledger-faint);
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.15s ease, background 0.15s ease, color 0.15s ease;
  &:hover,
  &:focus-visible {
    opacity: 1;
    color: var(--ledger-expense);
    background: rgba(192, 80, 72, 0.1);
    outline: none;
  }
}
.session-row:hover .del-btn,
.session-row:focus-within .del-btn {
  opacity: 1;
}
</style>
