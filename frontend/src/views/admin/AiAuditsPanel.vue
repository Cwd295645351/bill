<template>
  <div class="admin-ai-audits">
    <div class="filter-card">
      <div class="filter-main">
        <el-input v-model="keyword" placeholder="搜索发起用户" clearable style="width: 150px" @keyup.enter="search">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="capability" clearable placeholder="全部能力" style="width: 120px">
          <el-option label="chat" value="chat" />
          <el-option label="parse-batch" value="parse-batch" />
          <el-option label="parse-one" value="parse-one" />
          <el-option label="parse-image" value="parse-image" />
          <el-option label="annual-narrative" value="annual-narrative" />
        </el-select>
        <el-select v-model="result" clearable placeholder="全部结果" style="width: 110px">
          <el-option label="成功" value="success" />
          <el-option label="失败" value="error" />
          <el-option label="已停止" value="aborted" />
        </el-select>
        <el-input v-model="errorCategory" placeholder="错误分类" clearable style="width: 110px" @keyup.enter="search" />
        <el-input v-model="billKeyword" placeholder="账本名称" clearable style="width: 110px" @keyup.enter="search" />
        <el-radio-group v-model="windowMode">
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
        <el-button @click="exportCsv" :loading="exporting">导出 CSV</el-button>
      </div>
      <span class="safe-tip"><el-icon><Lock /></el-icon> 不含 Prompt / 密钥</span>
    </div>

    <div class="table-card">
      <div class="table-title"><div><strong>调用记录</strong><span>共 {{ total }} 条审计记录</span></div></div>
      <div class="table-body">
        <el-table :data="list" height="100%" table-layout="fixed" v-loading="loading">
          <el-table-column label="时间" width="176">
            <template #default="{ row }"><span class="time-text">{{ fmtTime(row.createdAt) }}</span></template>
          </el-table-column>
          <el-table-column prop="userName" label="用户" min-width="88" show-overflow-tooltip />
          <el-table-column prop="billName" label="账本" min-width="100" show-overflow-tooltip />
          <el-table-column prop="capability" label="能力" min-width="96" show-overflow-tooltip />
          <el-table-column label="结果" width="80">
            <template #default="{ row }">
              <el-tag size="small" :type="resultTag(row)" effect="light">{{ resultText(row) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="intent" label="intent" min-width="110" show-overflow-tooltip>
            <template #default="{ row }">{{ row.intent || '—' }}</template>
          </el-table-column>
          <el-table-column prop="errorCategory" label="错误分类" min-width="88" show-overflow-tooltip>
            <template #default="{ row }">{{ row.errorCategory || '—' }}</template>
          </el-table-column>
          <el-table-column label="耗时" width="88">
            <template #default="{ row }">{{ row.durationMs == null ? '—' : `${row.durationMs} ms` }}</template>
          </el-table-column>
          <el-table-column label="当日序号" width="88">
            <template #default="{ row }">{{ row.dailyCount == null || row.dailyCount === '' ? '—' : row.dailyCount }}</template>
          </el-table-column>
          <el-table-column prop="promptTokens" label="Prompt" width="88" />
          <el-table-column prop="completionTokens" label="Completion" width="104" />
          <el-table-column prop="totalTokens" label="Tokens" width="80" />
          <el-table-column label="上游" width="72">
            <template #default="{ row }"><span class="upstream" :class="{ active: row.upstreamRequested }"><i></i>{{ row.upstreamRequested ? '是' : '否' }}</span></template>
          </el-table-column>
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
import { Lock, Search } from '@element-plus/icons-vue'
import { exportAdminAiAudits, getAdminAiAudits } from './api'
import { ADMIN_PENDING_JUMP } from './admin-jump'
import { dayEndTs, dayStartTs } from '@/utils/dateUtil'

const pendingJump = inject(ADMIN_PENDING_JUMP)
const keyword = ref('')
const capability = ref('')
const result = ref('')
const errorCategory = ref('')
const billKeyword = ref('')
const userId = ref('')
const windowMode = ref<'all' | '7' | '30' | 'custom'>('all')
const customRange = ref<[number, number] | null>(null)
const exporting = ref(false)
const loading = ref(false)
const list = ref<any[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20

const pad2 = (n: number) => String(n).padStart(2, '0')
const fmtTime = (v: string | null | undefined) => {
  if (!v) return '—'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return String(v)
  // 固定紧凑格式，避免 toLocaleString 过长导致列宽撑爆
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

const resultText = (row: { errorCategory?: string; outcome?: string }) => {
  if (row.errorCategory === 'aborted') return '已停止'
  return row.outcome === 'success' ? '成功' : '失败'
}
const resultTag = (row: { errorCategory?: string; outcome?: string }) => {
  if (row.errorCategory === 'aborted') return 'warning'
  return row.outcome === 'success' ? 'success' : 'danger'
}

const queryParams = (withPage = true) => {
  const params: Record<string, unknown> = {
    keyword: keyword.value.trim() || undefined,
    capability: capability.value || undefined,
    result: result.value || undefined,
    errorCategory: errorCategory.value.trim() || undefined,
    billKeyword: billKeyword.value.trim() || undefined,
    userId: userId.value || undefined,
  }
  if (withPage) {
    params.page = page.value
    params.pageSize = pageSize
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
    const [err, res] = await getAdminAiAudits({
      params: queryParams(),
    })
    if (err) return
    if (res.retCode !== 0) {
      ElMessage.error(res.message || '加载审计失败')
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

const exportCsv = async () => {
  exporting.value = true
  try {
    const [err, res] = await exportAdminAiAudits(queryParams(false))
    if (err || !res) return
    const blob: Blob = res.data
    const ct = String(res.headers?.['content-type'] || '')
    if (ct.includes('json') || (blob.type && blob.type.includes('json'))) {
      const text = await blob.text()
      try {
        const json = JSON.parse(text)
        ElMessage.error(json.message || '导出失败')
      } catch {
        ElMessage.error('导出失败')
      }
      return
    }
    const truncated = String(res.headers?.['x-export-truncated'] || '') === '1'
    const totalHit = res.headers?.['x-export-total']
    const href = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = 'ai-audits.csv'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(href)
    if (truncated) {
      ElMessage.warning(`导出已截断为最近 5000 条（命中 ${totalHit || '超过上限'} 条）`)
    } else {
      ElMessage.success('导出完成')
    }
  } finally {
    exporting.value = false
  }
}

const consumeJump = () => {
  const jump = pendingJump?.value
  if (!jump || jump.tab !== 'ai') return false
  if (pendingJump) pendingJump.value = null
  userId.value = jump.userId || ''
  page.value = 1
  return true
}

onMounted(() => {
  consumeJump()
  load()
})

watch(
  () => pendingJump?.value,
  (jump) => {
    if (!jump || jump.tab !== 'ai') return
    consumeJump()
    load()
  }
)
</script>

<style scoped lang="scss">
@import './admin-filters.scss';
.admin-ai-audits {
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
.table-body {
  flex: 1;
  min-height: 0;
}
.table-title {
  flex: 0 0 auto;
  padding: 14px 16px;
  border-bottom: 1px solid var(--ledger-line);
  strong {
    color: var(--ledger-ink);
    font-size: 13px;
    font-weight: 600;
  }
  span {
    margin-left: 9px;
    color: var(--ledger-muted);
    font-size: 12px;
  }
}
.pager {
  flex: 0 0 auto;
  padding: 13px 16px;
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid var(--ledger-line);
}
.time-text {
  display: inline-block;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.upstream {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ledger-faint);
  font-size: 12px;
  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #c4c1b8;
  }
  &.active {
    color: var(--ledger-ink);
    i { background: var(--ledger-accent); }
  }
}
</style>
