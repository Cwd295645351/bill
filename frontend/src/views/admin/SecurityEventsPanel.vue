<template>
  <div class="admin-security">
    <div class="filter-card">
      <div class="filter-main">
        <el-radio-group v-model="windowMode" @change="onWindowChange">
          <el-radio-button label="today">今日</el-radio-button>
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
        <el-select v-model="action" clearable placeholder="全部种类" style="width: 140px">
          <el-option v-for="(label, value) in SECURITY_ACTION_LABEL" :key="value" :label="label" :value="value" />
        </el-select>
        <el-select v-model="outcome" clearable placeholder="全部结果" style="width: 110px">
          <el-option label="成功" value="success" />
          <el-option label="失败" value="error" />
        </el-select>
        <el-input v-model="keyword" placeholder="登录名 / 用户名 / 昵称" clearable style="width: 200px" @keyup.enter="search">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button type="primary" @click="search">查询</el-button>
      </div>
    </div>

    <div class="table-card">
      <div class="table-title"><div><strong>安全事件</strong><span>共 {{ total }} 条</span></div></div>
      <div class="table-body">
        <el-table :data="list" height="100%" table-layout="fixed" v-loading="loading">
          <el-table-column label="时间" width="176">
            <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="种类" min-width="110">
            <template #default="{ row }">{{ actionLabel(SECURITY_ACTION_LABEL, row.action) }}</template>
          </el-table-column>
          <el-table-column label="结果" width="80">
            <template #default="{ row }">
              <el-tag size="small" :type="row.outcome === 'success' ? 'success' : 'danger'" effect="light">
                {{ row.outcome === 'success' ? '成功' : '失败' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="loginName" label="登录名" min-width="100" show-overflow-tooltip />
          <el-table-column prop="userName" label="用户" min-width="88" show-overflow-tooltip />
          <el-table-column label="端" width="72">
            <template #default="{ row }">{{ CHANNEL_LABEL[row.channel] || row.channel }}</template>
          </el-table-column>
          <el-table-column label="来源地址" min-width="120" show-overflow-tooltip>
            <template #default="{ row }">{{ row.source || '—' }}</template>
          </el-table-column>
          <el-table-column prop="detail" label="说明" min-width="88" show-overflow-tooltip />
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
import { inject, onMounted, ref, watch } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { getAdminSecurityEvents } from './api'
import { ADMIN_PENDING_JUMP } from './admin-jump'
import { CHANNEL_LABEL, SECURITY_ACTION_LABEL, actionLabel } from './labels'
import { dayEndTs, dayStartTs } from '@/utils/dateUtil'

const pendingJump = inject(ADMIN_PENDING_JUMP)
const windowMode = ref<'today' | '7' | '30' | 'custom'>('today')
const customRange = ref<[number, number] | null>(null)
const action = ref('')
const outcome = ref('')
const keyword = ref('')
const userId = ref('')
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

const queryParams = () => {
  const params: Record<string, unknown> = {
    action: action.value || undefined,
    outcome: outcome.value || undefined,
    keyword: keyword.value.trim() || undefined,
    userId: userId.value || undefined,
    page: page.value,
    pageSize,
  }
  if (windowMode.value === '7' || windowMode.value === '30') params.range = windowMode.value
  else if (windowMode.value === 'custom' && customRange.value) {
    params.beginDate = dayStartTs(customRange.value[0])
    params.endDate = dayEndTs(customRange.value[1])
  }
  return params
}

const load = async () => {
  loading.value = true
  try {
    const [err, res] = await getAdminSecurityEvents({ params: queryParams() })
    if (err) return
    if (res.retCode !== 0) {
      ElMessage.error(res.message || '加载安全事件失败')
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

const onWindowChange = () => search()

const onPage = (p: number) => {
  page.value = p
  load()
}

const consumeJump = () => {
  const jump = pendingJump?.value
  if (!jump || jump.tab !== 'security') return
  if (pendingJump) pendingJump.value = null
  action.value = jump.action || ''
  userId.value = jump.userId || ''
  if (jump.today) windowMode.value = 'today'
}

onMounted(() => {
  consumeJump()
  load()
})

watch(
  () => pendingJump?.value,
  (jump) => {
    if (!jump || jump.tab !== 'security') return
    consumeJump()
    page.value = 1
    load()
  }
)
</script>

<style scoped lang="scss">
@import './admin-filters.scss';
.admin-security {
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
