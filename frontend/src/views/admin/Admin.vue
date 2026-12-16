<template>
  <div class="admin-page">
    <aside class="admin-sidebar">
      <div class="brand">
        <div class="brand-mark">运</div>
        <div>
          <div class="brand-title">运营后台</div>
          <div class="brand-subtitle">Operations</div>
        </div>
      </div>
      <nav class="admin-nav">
        <button
          v-for="item in navItems"
          :key="item.value"
          class="nav-item"
          :class="{ active: activeTab === item.value }"
          type="button"
          @click="activeTab = item.value as AdminTab"
        >
          <el-icon><component :is="item.icon" /></el-icon>
          <span>{{ item.label }}</span>
        </button>
      </nav>
      <div class="sidebar-tip">
        <el-icon><Lock /></el-icon>
        <span>仅指定管理员可访问</span>
      </div>
    </aside>

    <main class="admin-main">
      <header class="page-header">
        <div>
          <h1>{{ currentNav.label }}</h1>
          <p>{{ currentNav.description }}</p>
        </div>
      </header>

      <section class="content">
        <OverviewPanel v-if="activeTab === 'overview'" />
        <SecurityEventsPanel v-else-if="activeTab === 'security'" />
        <UsersPanel v-else-if="activeTab === 'users'" />
        <BillsPanel v-else-if="activeTab === 'bills'" />
        <AiAuditsPanel v-else-if="activeTab === 'ai'" />
        <ActionLogsPanel v-else-if="activeTab === 'actions'" />
        <CatalogDefaultsPanel v-else />
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import { DataAnalysis, User, Notebook, Cpu, Collection, Lock, Warning, Document } from '@element-plus/icons-vue'
import OverviewPanel from './OverviewPanel.vue'
import UsersPanel from './UsersPanel.vue'
import BillsPanel from './BillsPanel.vue'
import AiAuditsPanel from './AiAuditsPanel.vue'
import CatalogDefaultsPanel from './CatalogDefaultsPanel.vue'
import SecurityEventsPanel from './SecurityEventsPanel.vue'
import ActionLogsPanel from './ActionLogsPanel.vue'
import { ADMIN_NAVIGATE, ADMIN_PENDING_JUMP, type AdminJump, type AdminTab } from './admin-jump'

const activeTab = ref<AdminTab>('overview')
const pendingJump = ref<AdminJump | null>(null)
const navigate = (jump: AdminJump) => {
  pendingJump.value = jump
  activeTab.value = jump.tab
}
provide(ADMIN_NAVIGATE, navigate)
provide(ADMIN_PENDING_JUMP, pendingJump)

const navItems = [
  { value: 'overview', label: '数据总览', description: '查看核心运营指标和近期趋势', icon: DataAnalysis },
  { value: 'security', label: '安全事件', description: '检索登录失败、暂停与来源过频', icon: Warning },
  { value: 'users', label: '用户管理', description: '查询用户状态、账本和近期 AI 调用', icon: User },
  { value: 'bills', label: '账本管理', description: '查看账本规模、收支和成员信息', icon: Notebook },
  { value: 'ai', label: 'AI 审计', description: '追踪 AI 调用结果、耗时和用量', icon: Cpu },
  { value: 'catalog', label: '默认类型', description: '维护新建账本使用的默认类型', icon: Collection },
  { value: 'actions', label: '管理操作', description: '追溯默认类型与密钥轮换', icon: Document },
]
const currentNav = computed(() => navItems.find((item) => item.value === activeTab.value) || navItems[0])
</script>

<style scoped lang="scss">
.admin-page {
  height: calc(100vh - 60px);
  overflow: hidden;
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  background: var(--ledger-paper);
  color: var(--ledger-ink);
}
.admin-sidebar {
  height: 100%;
  min-height: 0;
  padding: 22px 14px 16px;
  background: var(--ledger-surface);
  border-right: 1px solid var(--ledger-line);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 18px;
  border-bottom: 1px solid var(--ledger-line);
}
.brand-mark {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #fff;
  background: var(--ledger-accent);
  font-weight: 700;
}
.brand-title {
  font-size: 15px;
  font-weight: 700;
}
.brand-subtitle {
  margin-top: 2px;
  color: var(--ledger-faint);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.admin-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 16px;
}
.nav-item {
  position: relative;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ledger-muted);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease;
  .el-icon {
    font-size: 16px;
  }
  &:hover {
    color: var(--ledger-ink);
    background: #f3f6f4;
  }
  &.active {
    color: var(--ledger-ink);
    background: var(--ledger-accent-soft);
    font-weight: 600;
    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 10px;
      bottom: 10px;
      width: 2px;
      border-radius: 2px;
      background: var(--ledger-accent);
    }
  }
}
.sidebar-tip {
  margin-top: auto;
  padding-top: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  border-top: 1px solid var(--ledger-line);
  color: var(--ledger-faint);
  font-size: 12px;
}
.admin-main {
  min-width: 0;
  min-height: 0;
  height: 100%;
  padding: 22px 28px 20px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.page-header {
  flex: 0 0 auto;
  margin-bottom: 18px;
  h1 {
    margin: 0;
    color: var(--ledger-ink);
    font-size: 22px;
    font-weight: 700;
    line-height: 1.3;
  }
  p {
    margin: 4px 0 0;
    color: var(--ledger-muted);
    font-size: 13px;
  }
}
.content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  > * {
    flex: 1;
    min-height: 0;
  }
}

@media (max-width: 900px) {
  .admin-page {
    grid-template-columns: 68px minmax(0, 1fr);
  }
  .admin-sidebar {
    padding: 18px 8px;
  }
  .brand {
    justify-content: center;
    padding: 0 0 16px;
    > div:last-child {
      display: none;
    }
  }
  .nav-item {
    justify-content: center;
    padding: 0;
    span {
      display: none;
    }
  }
  .sidebar-tip {
    justify-content: center;
    span {
      display: none;
    }
  }
  .admin-main {
    padding: 16px 14px;
  }
}

@media (max-width: 640px) {
  .admin-page {
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
  }
  .admin-sidebar {
    height: auto;
    padding: 8px 12px;
    border-right: 0;
    border-bottom: 1px solid var(--ledger-line);
  }
  .brand,
  .sidebar-tip {
    display: none;
  }
  .admin-nav {
    flex-direction: row;
    overflow-x: auto;
    padding: 0;
  }
  .nav-item {
    min-width: 40px;
    &.active::before {
      top: auto;
      bottom: 0;
      left: 10px;
      right: 10px;
      width: auto;
      height: 2px;
    }
  }
  .admin-main {
    padding: 14px 12px;
  }
}
</style>
