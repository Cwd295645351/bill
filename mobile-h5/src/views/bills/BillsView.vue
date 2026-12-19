<template>
  <div class="page bills-page">
    <van-nav-bar title="账本" fixed placeholder />
    <van-pull-refresh v-model="refreshing" class="list-wrap" @refresh="load">
      <div class="page-pad">
        <van-loading v-if="loading && !bills.length" class="center" />
        <van-empty
          v-else-if="!loading && !bills.length"
          description="还没有账本，创建一个或让家人邀请你"
        >
          <van-button size="small" type="primary" color="#1f6f5b" @click="openCreate">
            新建账本
          </van-button>
        </van-empty>
        <template v-else>
          <van-cell-group inset>
            <template v-for="bill in bills" :key="bill.id">
              <van-swipe-cell v-if="bill.creator === userId" :right-width="144">
                <van-cell :title="bill.name" is-link @click="openBill(bill)" />
                <template #right>
                  <div class="actions">
                    <div class="edit" @click.stop="openEdit(bill)">改名</div>
                    <div class="del" @click.stop="onDelete(bill)">删除</div>
                  </div>
                </template>
              </van-swipe-cell>
              <van-swipe-cell v-else :right-width="72">
                <van-cell :title="bill.name" is-link @click="openBill(bill)" />
                <template #right>
                  <div class="del" @click.stop="onQuit(bill)">退出</div>
                </template>
              </van-swipe-cell>
            </template>
          </van-cell-group>
          <p v-if="error" class="err">{{ error }} <a href="#" @click.prevent="load">重试</a></p>
        </template>
      </div>
    </van-pull-refresh>

    <div class="footer">
      <van-button type="primary" block round color="#1f6f5b" @click="openCreate">新建账本</van-button>
    </div>

    <van-dialog
      v-model:show="createVisible"
      title="新建账本"
      show-cancel-button
      confirm-button-color="#1f6f5b"
      :before-close="onCreateBeforeClose"
    >
      <div class="create-body">
        <van-field
          v-model="createName"
          maxlength="10"
          placeholder="3-10个字，中文、字母或数字"
          clearable
        />
      </div>
    </van-dialog>

    <van-dialog
      v-model:show="editVisible"
      title="修改账本名称"
      show-cancel-button
      confirm-button-color="#1f6f5b"
      :before-close="onEditBeforeClose"
    >
      <div class="create-body">
        <van-field
          v-model="editName"
          maxlength="10"
          placeholder="3-10个字，中文、字母或数字"
          clearable
        />
      </div>
    </van-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { createBill, deleteBill, editBill, getBillList, quitBill } from '@/api/bill'
import { useSessionStore } from '@/stores/session'
import { useBillContextStore } from '@/stores/bill-context'

const NAME_REG = /^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/

const router = useRouter()
const session = useSessionStore()
const billCtx = useBillContextStore()

const bills = ref<any[]>([])
const loading = ref(false)
const refreshing = ref(false)
const error = ref('')
const userId = session.userInfo?.userId || ''

const createVisible = ref(false)
const createName = ref('')
const editVisible = ref(false)
const editName = ref('')
const editingBill = ref<any>(null)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await getBillList()
    if (res.retCode === 0 && Array.isArray(res.data)) {
      bills.value = res.data
    } else {
      bills.value = []
      error.value = res.message || '加载失败'
    }
  } catch {
    error.value = '加载失败，请检查网络'
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function openBill(bill: any) {
  billCtx.setCurrentBillId(bill.id, bill.name)
  router.push({ name: 'bill-detail', params: { id: bill.id } })
}

function openCreate() {
  createName.value = ''
  createVisible.value = true
}

function openEdit(bill: any) {
  editingBill.value = bill
  editName.value = bill.name || ''
  editVisible.value = true
}

async function onCreateBeforeClose(action: string) {
  if (action !== 'confirm') return true
  const name = createName.value.trim()
  if (!NAME_REG.test(name)) {
    showToast('名称需为 3-10 位中文、字母或数字')
    return false
  }
  const ret = await createBill(name)
  if (ret.retCode !== 0) {
    showToast(ret.message || '创建失败')
    return false
  }
  showToast('已创建')
  await load()
  return true
}

async function onEditBeforeClose(action: string) {
  if (action !== 'confirm') return true
  const bill = editingBill.value
  if (!bill) return true
  const name = editName.value.trim()
  if (!NAME_REG.test(name)) {
    showToast('名称需为 3-10 位中文、字母或数字')
    return false
  }
  const ret = await editBill(bill.id, name)
  if (ret.retCode !== 0) {
    showToast(ret.message || '改名失败')
    return false
  }
  showToast('已改名')
  if (billCtx.currentBillId === bill.id) {
    billCtx.setCurrentBillId(bill.id, name)
  }
  await load()
  return true
}

async function onDelete(bill: any) {
  try {
    await showConfirmDialog({
      title: '确定删除吗？',
      message: '删除后账本相关数据将无法恢复',
      confirmButtonColor: '#c2413a',
    })
  } catch {
    return
  }
  const ret = await deleteBill(bill.id)
  if (ret.retCode === 0) {
    showToast('已删除')
    await load()
  } else {
    showToast(ret.message || '删除失败')
  }
}


async function onQuit(bill: any) {
  const uid = session.userInfo?.userId || ''
  if (!uid) {
    showToast('请先登录')
    return
  }
  try {
    await showConfirmDialog({
      title: '退出账本',
      message: '退出后将无法再查看该账本，历史记账仍保留在账本中。',
      confirmButtonColor: '#c2413a',
    })
  } catch {
    return
  }
  const ret = await quitBill(bill.id, uid)
  if (ret.retCode === 0) {
    showToast('已退出')
    await load()
  } else {
    showToast(ret.message || '退出失败')
  }
}

onMounted(load)
</script>

<style scoped>
.bills-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding-bottom: 0;
}
.list-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding-bottom: 80px;
}
.center {
  display: flex;
  justify-content: center;
  padding: 48px 0;
}
.err {
  margin: 16px;
  color: #c2413a;
  font-size: 13px;
}
.actions {
  display: flex;
  height: 100%;
}
.edit,
.del {
  width: 72px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}
.edit {
  background: #1f6f5b;
}
.del {
  background: #c2413a;
}
.footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 50px;
  z-index: 10;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.04);
}
.create-body {
  padding: 12px 16px 8px;
}
</style>
