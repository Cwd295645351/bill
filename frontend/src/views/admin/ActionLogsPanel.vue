<template>
  <div class="admin-actions">
    <div class="filter-card">
      <div class="filter-main">
        <el-select v-model="action" clearable placeholder="全部操作" style="width: 160px">
          <el-option v-for="item in adminActions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
        <el-radio-group v-model="windowMode" @change="search">
          <el-radio-button label="all">不限</el-radio-button>
          <el-radio-button label="7">近 7 日</el-radio-button>
          <el-radio-button label="30">近 30 日</el-radio-button>
          <el-radio-button label="custom">自定义</el-radio-button>
        </el-radio-group>
        <div class="date-slot" :class="{ 'is-open': windowMode === 'custom' }">
          <el-date-picker
            v-if="windowMode === 'custom'"
            v-model="customRange"
            type="daterange"
            value-format="x"
            start-placeholder="开始"
            end-placeholder="结束"
          />
        </div>
        <el-button type="primary" @click="search">查询</el-button>
      </div>
    </div>

    <div class="table-card">
      <div class="table-title"><div><strong>管理操作</strong><span>共 {{ total }} 条 · 不含密钥</span></div></div>
      <div class="table-body">
        <el-table :data="list" height="100%" table-layout="fixed" v-loading="loading">
          <el-table-column label="时间" width="176">
            <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" min-width="120">
            <template #default="{ row }">{{ actionLabel(ACTION_LOG_LABEL, row.action) }}</template>
          </el-table-column>
          <el-table-column prop="actorName" label="操作者" min-width="100" show-overflow-tooltip />
          <el-table-column prop="summary" label="摘要" min-width="160" show-overflow-tooltip />
          <el-table-column prop="targetKind" label="对象种类" width="100" show-overflow-tooltip />
          <el-table-column prop="targetId" label="对象编号" width="100" show-overflow-tooltip />
        </el-table>
      </div>
      <div class="pager">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :page-size="pageSize"
          :current-page="page"
          @current-change="onPage"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getAdminActionLogs } from './api'
import { ACTION_LOG_LABEL, actionLabel } from './labels'
import { dayEndTs, dayStartTs } from '@/utils/dateUtil'

const adminActions = [
  { value: 'catalog_create', label: ACTION_LOG_LABEL.catalog_create },
  { value: 'catalog_rename', label: ACTION_LOG_LABEL.catalog_rename },
  { value: 'catalog_delete', label: ACTION_LOG_LABEL.catalog_delete },
  { value: 'encryption_rotate', label: ACTION_LOG_LABEL.encryption_rotate },
]

const action = ref('')
const windowMode = ref<'all' | '7' | '30' | 'custom'>('all')
const customRange = ref<[number, number] | null>(null)
const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20

const pad2 = (n: number) => String(n).padStart(2, '0')
const fmtTime = (v: string | number | null | undefined) => {
  if (v == null || v === '') return '—'
  const d = new Date(Number(v) || v)
  if (Number.isNaN(d.getTime())) return String(v)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

const load = async () => {
  loading.value = true
  try {
    const params: Record<string, unknown> = {
      scope: 'admin',
      action: action.value || undefined,
      page: page.value,
      pageSize,
    }
    if (windowMode.value === '7' || windowMode.value === '30') params.range = windowMode.value
    else if (windowMode.value === 'custom' && customRange.value) {
      params.beginDate = dayStartTs(customRange.value[0])
      params.endDate = dayEndTs(customRange.value[1])
    }
    const [err, res] = await getAdminActionLogs({ params })
    if (err) return
    if (res.retCode !== 0) {
      ElMessage.error(res.message || '加载管理操作失败')
      return
    }
    list.value = res.data?.list || []
    total.value = Number(res.data?.total) || 0
  } finally {
    loading.value = false
  }
}

const search = () => {
  page.value = 1
  load()
}

const onPage = (p: number) => {
  page.value = p
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
@import './admin-filters.scss';
.admin-actions {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.table-card {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ledger-line);
  border-radius: 12px;
  background: var(--ledger-surface);
}
.table-body { flex: 1; min-height: 0; }
.table-title {
  flex: 0 0 auto;
  padding: 14px 16px;
  border-bottom: 1px solid var(--ledger-line);
  strong { color: var(--ledger-ink); font-size: 13px; font-weight: 600; }
  span { margin-left: 9px; color: var(--ledger-muted); font-size: 12px; }
}
.pager {
  flex: 0 0 auto;
  padding: 13px 16px;
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid var(--ledger-line);
}
</style>
