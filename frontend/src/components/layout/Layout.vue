<template>
  <div class="bill-layout-container">
    <header class="header">
      <div class="title" @click="backToBills">记亿由薪</div>
      <div class="top-menus">
        <div class="menu" :class="{ active: currentMenu === item.value }" v-for="item in menus" :key="item.value" @click="changeMenu(item)">
          {{ item.label }}
        </div>
      </div>
      <el-popover placement="bottom-end" width="240" popper-class="bill-information" trigger="click">
        <div class="name-line">
          <div class="avatar avatar-shell">
            <img v-if="avatarSrc" :src="avatarSrc" alt="" />
            <el-icon v-else class="avatar-fallback" :size="28"><UserFilled /></el-icon>
          </div>
          <div class="nick-name">{{ userInfo.nickName }}</div>
        </div>
        <div class="num-line">
          <div class="item">
            <div class="num is-expense">{{ userInfo.expenses.toFixed(2) }}</div>
            <div class="label">总支出</div>
          </div>
          <div class="item">
            <div class="num is-income">{{ userInfo.incomes.toFixed(2) }}</div>
            <div class="label">总收入</div>
          </div>
        </div>
        <div class="updateInfo" @click="showProfileDialog">修改个人信息</div>
        <div class="updateInfo" @click="showJoinBillDialog">加入账本</div>
        <div class="logout" @click="logout">退出登录</div>
        <template #reference>
          <div class="avatar avatar-shell header-avatar">
            <img v-if="avatarSrc" :src="avatarSrc" alt="" />
            <el-icon v-else class="avatar-fallback" :size="26"><UserFilled /></el-icon>
          </div>
        </template>
      </el-popover>
    </header>
    <router-view @changeValue="changeTabValue"></router-view>
    <AssistantFab v-if="routeBillId" />
    <el-dialog title="加入账本" class="join-bill-dialog" v-model="joinBillDialog">
      <el-form ref="$joinForm" :model="form" :rules="rules">
        <el-form-item label="分享码" label-width="80px" prop="name" style="margin-bottom: 0">
          <el-input v-model="form.name" autocomplete="off"></el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button size="small" :loading="dialogLoading" type="primary" @click="join">确定</el-button>
          <el-button size="small" :disabled="dialogLoading" @click="joinBillDialog = false">取消</el-button>
        </div>
      </template>
    </el-dialog>
    <el-dialog title="修改个人信息" class="profile-dialog" v-model="profileDialog" width="440px" @closed="onProfileDialogClosed">
      <el-tabs v-model="profileTab">
        <el-tab-pane label="个人资料" name="info">
          <el-form :model="profileForm" label-width="88px">
            <el-form-item label="头像">
              <div class="profile-avatar-row">
                <div class="profile-avatar-preview" @click="triggerAvatarPick" title="点击也可选择图片">
                  <img v-if="profileAvatarPreview" :src="profileAvatarPreview" alt="头像预览" />
                  <el-icon v-else class="avatar-fallback" :size="32"><UserFilled /></el-icon>
                </div>
                <div class="profile-avatar-actions">
                  <el-button size="small" @click="triggerAvatarPick">选择图片</el-button>
                  <div class="profile-avatar-hint">未上传时显示默认头像；选图后可预览，点下方保存生效</div>
                </div>
                <input ref="$avatarInput" type="file" accept="image/jpeg,image/png,image/gif,image/webp" style="display: none" @change="onAvatarPicked" />
              </div>
            </el-form-item>
            <el-form-item label="昵称">
              <el-input v-model="profileForm.nickName" maxlength="20" autocomplete="off" placeholder="1～20 位中文、英文、数字或下划线"></el-input>
            </el-form-item>
          </el-form>
          <div class="tab-footer">
            <el-button size="small" :loading="dialogLoading" type="primary" @click="saveProfileInfo">保存资料</el-button>
            <el-button size="small" :disabled="dialogLoading" @click="profileDialog = false">取消</el-button>
          </div>
        </el-tab-pane>
        <el-tab-pane label="修改密码" name="password">
          <el-form :model="passwordForm" label-width="88px">
            <el-form-item label="旧密码">
              <el-input v-model="passwordForm.oldPassword" type="password" show-password autocomplete="off" placeholder="请输入当前密码"></el-input>
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="passwordForm.newPassword" type="password" show-password autocomplete="off" placeholder="至少8位，含大小写与数字"></el-input>
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="passwordForm.confirmPassword" type="password" show-password autocomplete="off" placeholder="再次输入新密码"></el-input>
            </el-form-item>
          </el-form>
          <div class="tab-footer">
            <el-button size="small" :loading="dialogLoading" type="primary" @click="savePassword">保存密码</el-button>
            <el-button size="small" :disabled="dialogLoading" @click="profileDialog = false">取消</el-button>
          </div>
        </el-tab-pane>
      </el-tabs>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { UserFilled } from '@element-plus/icons-vue'
import { useRoute } from 'vue-router'
import { AssistantFab } from '@/components/assistant'
import { useLayout } from './hooks/use-layout'

/** 仅在账本子路由（带 billId）挂载助手，账本列表/后台不显示 */
const route = useRoute()
const routeBillId = computed(() => String(route.params.billId || ''))

const {
  $joinForm,
  $avatarInput,
  joinBillDialog,
  profileDialog,
  profileTab,
  dialogLoading,
  form,
  profileForm,
  passwordForm,
  profileAvatarPreview,
  avatarSrc,
  currentMenu,
  menus,
  userInfo,
  changeMenu,
  backToBills,
  logout,
  showJoinBillDialog,
  showProfileDialog,
  saveProfileInfo,
  savePassword,
  triggerAvatarPick,
  onAvatarPicked,
  onProfileDialogClosed,
  join,
  changeTabValue,
} = useLayout()

const rules = {
  name: [
    {
      validator: (rule: any, value: any, callback: any) => {
        if (!value) {
          return callback(new Error('请输入分享码'))
        }
        const reg = /^[A-Za-z0-9]{128}$/
        if (reg.test(value)) {
          callback()
        } else {
          callback(new Error('分享码只包括英文、数字，长度为128位'))
        }
      },
      trigger: 'blur',
    },
  ],
}
</script>

<style scoped lang="scss">
.bill-layout-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  background: var(--ledger-paper);
  color: var(--ledger-ink);
  .header {
    height: 60px;
    width: 100%;
    display: flex;
    align-items: center;
    flex: 0 0 auto;
    background: var(--ledger-surface);
    border-bottom: 1px solid var(--ledger-line);
    position: relative;
    .title {
      margin-left: 22px;
      color: var(--ledger-ink);
      font-size: 24px;
      font-weight: 700;
      cursor: pointer;
      &:hover {
        color: var(--ledger-accent);
      }
    }
    .top-menus {
      display: flex;
      align-items: center;
      margin-left: 36px;
      height: 100%;
      .menu {
        height: 100%;
        padding: 0 2px;
        display: flex;
        align-items: center;
        color: var(--ledger-muted);
        font-size: 18px;
        cursor: pointer;
        &:hover {
          color: var(--ledger-ink);
        }
        &.active {
          color: var(--ledger-ink);
          font-weight: 600;
          box-shadow: inset 0 -2px 0 var(--ledger-accent);
        }
        & + .menu {
          margin-left: 28px;
        }
      }
    }
    .header-avatar {
      position: absolute;
      right: 20px;
      width: 36px;
      height: 36px;
      box-shadow: none;
      background: var(--ledger-accent-soft);
    }
  }
}
</style>
<style lang="scss">
.bill-information {
  width: 240px !important;
  color: var(--ledger-ink);
  .name-line {
    display: flex;
    align-items: center;
    .avatar {
      width: 42px;
      height: 42px;
    }
    .nick-name {
      flex: 1;
      margin-left: 10px;
      font-size: 15px;
      font-weight: 650;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  .num-line {
    display: flex;
    align-items: center;
    padding: 16px 0;
    border-bottom: 1px solid var(--ledger-line);
    .item {
      flex: 1;
      text-align: center;
      .num {
        font-size: 18px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .is-expense {
        color: var(--ledger-expense);
      }
      .is-income {
        color: var(--ledger-income);
      }
      .label {
        margin-top: 4px;
        color: var(--ledger-muted);
        font-size: 12px;
      }
    }
  }
  .updateInfo,
  .logout {
    cursor: pointer;
    padding: 10px 0;
    text-align: center;
    border-radius: 8px;
    &:hover {
      background: var(--ledger-accent-soft);
    }
  }
  .updateInfo {
    border-bottom: 1px solid var(--ledger-line);
    border-radius: 0;
  }
}

.avatar-shell {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background: var(--ledger-accent-soft);
  box-shadow: none;
  overflow: hidden;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .avatar-fallback {
    color: var(--ledger-accent);
  }
}

.join-bill-dialog {
  width: 380px;
}

.profile-dialog .profile-avatar-row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
}
.profile-dialog .profile-avatar-preview {
  flex: 0 0 auto;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--ledger-accent-soft);
  border: 1px solid var(--ledger-line);
  box-shadow: none;
  overflow: hidden;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.profile-dialog .profile-avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.profile-dialog .profile-avatar-preview .avatar-fallback {
  color: var(--ledger-accent);
}
.profile-dialog .profile-avatar-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.profile-dialog .profile-avatar-hint {
  color: var(--ledger-muted);
  font-size: 12px;
  line-height: 1.4;
}
.profile-dialog .tab-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
}
</style>
