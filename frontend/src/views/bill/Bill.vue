<template>
  <div class="bills">
    <div
      class="bill"
      v-for="item in bills"
      :key="item.id"
      role="button"
      tabindex="0"
      :aria-label="`进入账本：${item.name}`"
      @click="showBillDetail(item)"
      @keydown.enter.prevent="showBillDetail(item)"
      @keydown.space.prevent="showBillDetail(item)"
    >
      <div class="modal">
        <el-icon class="item" @click.stop="showBillDetail(item)" title="进入"><View /></el-icon>
        <el-icon class="item" v-if="item.creator === userInfo.userId" @click.stop="createShareBillCode(item)" title="分享"><Share /></el-icon>
        <el-icon class="item" v-if="item.creator === userInfo.userId" @click.stop="showMembersDialog(item)" title="成员"><User /></el-icon>
        <el-icon class="item" v-if="item.creator === userInfo.userId" @click.stop="showTypeManager(item)" title="管理类型"><Setting /></el-icon>
        <el-icon class="item" v-if="item.creator === userInfo.userId" @click.stop="showDeleteDialog(item)" title="删除"><Delete /></el-icon>
        <el-icon class="item" v-if="item.creator !== userInfo.userId" @click.stop="showQuitDialog(item)" title="退出账本"><SwitchButton /></el-icon>
      </div>
      <span class="bill-name">{{ item.name }}</span>
    </div>
    <div class="bill add-bill" @click="showBillDialog">+</div>
    <el-dialog title="新增账本" class="add-bill-dialog" v-model="addBillDialog">
      <el-form ref="$addForm" :model="form" :rules="rules">
        <el-form-item label="账本名称" label-width="100px" prop="name" style="margin-bottom: 0">
          <el-input v-model="form.name" autocomplete="off"></el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" :loading="dialogLoading" type="primary" @click="addBill">确定</el-button>
          <el-button size="small" :disabled="dialogLoading" @click="addBillDialog = false">取消</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog title="您确定要删除吗？" class="delete-bill-dialog" v-model="deleteBillDialog">
      <div class="hint">删除后账本相关数据将无法恢复</div>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" :loading="dialogLoading" type="primary" @click="delBill">确定</el-button>
          <el-button size="small" :disabled="dialogLoading" @click="deleteBillDialog = false">取消</el-button>
        </div>
      </template>
    </el-dialog>
    <TypeManager v-model:visible="typeManagerVisible" :bill-id="currentTypeBill" />
    <el-dialog title="分享码已生成，时长为30分钟" class="delete-bill-dialog" v-model="shareBillDialog">
      <div class="hint hint-break">分享码：{{ shareCode }}</div>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" type="primary" @click="shareBillDialog = false">确定</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog title="退出账本" class="delete-bill-dialog" v-model="quitBillDialog">
      <div class="hint">退出后将无法再查看该账本，历史记账仍保留在账本中。</div>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" :loading="dialogLoading" type="primary" @click="doQuitBill">确定退出</el-button>
          <el-button size="small" :disabled="dialogLoading" @click="quitBillDialog = false">取消</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog :title="'成员管理 - ' + currentOperateBill.name" class="members-bill-dialog" v-model="membersDialog">
      <div v-if="membersLoading" class="hint">加载中…</div>
      <div v-else-if="!members.length" class="hint">暂无成员</div>
      <div v-else class="member-list">
        <div class="member-row" v-for="m in members" :key="m.id">
          <span class="member-name"
            >{{ m.name }}<span v-if="m.id === currentOperateBill.creator" class="tag">创建者</span
            ><span v-else-if="m.id === userInfo.userId" class="tag">我</span></span
          >
          <el-button
            v-if="m.id !== currentOperateBill.creator && m.id !== userInfo.userId"
            size="small"
            type="danger"
            plain
            :loading="dialogLoading"
            @click="removeMember(m)"
            >移除</el-button
          >
        </div>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" @click="membersDialog = false">关闭</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Share, View, Delete, Setting, SwitchButton, User } from '@element-plus/icons-vue'
import { useBill } from './hooks/use-bill'
import TypeManager from '../billtype/TypeManager.vue'

const {
  $addForm,
  addBillDialog,
  deleteBillDialog,
  shareBillDialog,
  quitBillDialog,
  membersDialog,
  members,
  membersLoading,
  typeManagerVisible,
  currentTypeBill,
  dialogLoading,
  bills,
  form,
  shareCode,
  userInfo,
  currentOperateBill,
  showBillDetail,
  showBillDialog,
  showDeleteDialog,
  showQuitDialog,
  doQuitBill,
  showMembersDialog,
  removeMember,
  showTypeManager,
  addBill,
  delBill,
  createShareBillCode,
} = useBill()

const rules = {
  name: [
    {
      validator: (rule: any, value: any, callback: Function) => {
        if (!value) {
          return callback(new Error('请输入账本名称'))
        }
        const reg = /^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/
        if (reg.test(value)) {
          callback()
        } else {
          callback(new Error('账本只能包含中文、英文、数字以及下划线，长度在3-10之间'))
        }
      },
      trigger: 'blur',
    },
  ],
}
</script>

<style scoped lang="scss">
.bills {
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 20px;
  display: flex;
  align-items: flex-start;
  align-content: flex-start;
  flex-wrap: wrap;
  overflow: auto;
  .bill {
    position: relative;
    width: 200px;
    height: 132px;
    padding: 16px;
    margin: 0 16px 16px 0;
    border: 1px solid var(--ledger-line);
    border-radius: 12px;
    background: var(--ledger-surface);
    color: var(--ledger-ink);
    font-size: 18px;
    font-weight: 650;
    cursor: pointer;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
    &:focus-visible {
      border-color: var(--ledger-accent);
      box-shadow: 0 0 0 3px var(--ledger-accent-soft);
    }
    .bill-name {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .modal {
      position: absolute;
      top: 0;
      left: 0;
      visibility: hidden;
      width: 100%;
      height: 100%;
      border-radius: 12px;
      background: rgba(31, 36, 48, 0.46);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      .item {
        font-size: 18px;
        &:hover {
          color: #d7e3de;
        }
        & + .item {
          margin-left: 12px;
        }
      }
    }
    &:hover {
      border-color: #b7d4c8;
      .modal {
        visibility: visible;
      }
    }
    &.add-bill {
      background: transparent;
      border-style: dashed;
      border-color: #d5ddd6;
      color: var(--ledger-muted);
      font-size: 32px;
      font-weight: 400;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      &:hover {
        border-color: var(--ledger-accent);
        color: var(--ledger-accent);
      }
    }
  }
}
.hint {
  color: var(--ledger-muted);
  font-size: 13px;
  line-height: 1.5;
}
.hint-break {
  word-wrap: break-word;
}
</style>
<style lang="scss">
.add-bill-dialog {
  width: 380px;
}
.delete-bill-dialog {
  width: 380px;
}
.members-bill-dialog {
  width: 420px;
  .member-list {
    max-height: 360px;
    overflow: auto;
  }
  .member-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 0;
    border-bottom: 1px solid var(--ledger-line);
    .member-name {
      color: var(--ledger-ink);
      .tag {
        margin-left: 8px;
        font-size: 12px;
        color: var(--ledger-accent);
      }
    }
  }
}
</style>
