<template>
  <div class="login-page">
    <div class="login-stage">
      <el-carousel class="showcase" height="100%" :interval="5000" arrow="hover" indicator-position="none">
        <el-carousel-item v-for="item in 4" :key="item">
          <div class="slide" :class="'slide-' + item"></div>
        </el-carousel-item>
      </el-carousel>

      <section class="login-card">
      <header class="brand">
        <div class="mark" aria-hidden="true">记</div>
        <div class="brand-text">
          <div class="brand-name">记亿由薪</div>
          <div class="brand-slogan">轻记一笔，日子更清爽</div>
        </div>
      </header>

      <h1 class="title">{{ title }}</h1>
      <p class="hint">{{ status === 'register' ? '创建一个账号，开始记录收支' : '登录后继续你的账本' }}</p>

      <el-form :model="formInfo" :rules="rules" ref="$loginForm" @keyup.enter="onEnterSubmit">
        <el-form-item prop="username">
          <el-input :prefix-icon="UserFilled" v-model="formInfo.username" :placeholder="status === 'register' ? '请输入用户名（英文数字）' : '请输入用户名'"></el-input>
        </el-form-item>
        <el-form-item prop="nickName" v-if="status === 'register'">
          <el-input :prefix-icon="UserFilled" v-model="formInfo.nickName" placeholder="请输入昵称（选填）"></el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input :prefix-icon="Lock" type="password" show-password v-model="formInfo.password" placeholder="请输入密码" @input="onPasswordInput"></el-input>
        </el-form-item>
        <el-form-item prop="confirmPassword" v-if="status === 'register'">
          <el-input :prefix-icon="Lock" type="password" show-password v-model="formInfo.confirmPassword" placeholder="再次输入密码"></el-input>
        </el-form-item>
        <div class="operation">
          <template v-if="status === 'register'">
            <span class="operation-tip">已有账号？</span>
            <el-link type="primary" @click="backToLogin">返回登录</el-link>
          </template>
          <template v-else>
            <span class="operation-tip">还没有账号？</span>
            <el-link :disabled="operationDisabled" type="primary" @click="registerUser">注册账号</el-link>
          </template>
        </div>
        <el-form-item class="submit-item">
          <el-button class="login-btn" size="large" type="primary" @click="onEnterSubmit">{{ status === 'register' ? '注册' : '登录' }}</el-button>
        </el-form-item>
      </el-form>
      </section>
    </div>

    <el-dialog
      v-model="captchaVisible"
      title="安全验证"
      width="360px"
      align-center
      :close-on-click-modal="false"
      destroy-on-close
      @closed="onCaptchaDialogClosed"
    >
      <SliderCaptcha v-if="captchaVisible" ref="captchaRef" @update="onCaptchaUpdate" />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { UserFilled, Lock } from '@element-plus/icons-vue'
import { useLogin } from './hooks/use-login'
import SliderCaptcha from './SliderCaptcha.vue'

const rules = {
  username: [
    {
      validator: (rule: any, value: any, callback: any) => {
        if (!value) {
          return callback(new Error('请输入用户名'))
        }
        const reg = /^[A-Za-z\d]*$/
        if (reg.test(value)) {
          callback()
        } else {
          callback(new Error('用户名只能包含英文和数字'))
        }
      },
      trigger: 'change',
    },
  ],
  password: [
    {
      validator: (rule: any, value: any, callback: any) => {
        if (!value) {
          return callback(new Error('请输入密码'))
        }
        // 登录模式使用宽松校验，兼容旧密码
        if (status.value === 'login') {
          callback()
          return
        }
        // 注册模式：强密码校验
        if (value.length < 8) {
          return callback(new Error('密码至少8位'))
        }
        if (!/[a-z]/.test(value)) {
          return callback(new Error('密码必须包含小写字母'))
        }
        if (!/[A-Z]/.test(value)) {
          return callback(new Error('密码必须包含大写字母'))
        }
        if (!/\d/.test(value)) {
          return callback(new Error('密码必须包含数字'))
        }
        callback()
      },
      trigger: 'blur',
    },
  ],
  confirmPassword: [
    {
      validator: (_rule: any, value: any, callback: any) => {
        if (status.value !== 'register') {
          callback()
          return
        }
        if (!value) {
          return callback(new Error('请再次输入密码'))
        }
        if (value !== formInfo.value.password) {
          return callback(new Error('两次输入的密码不一致'))
        }
        callback()
      },
      trigger: 'blur',
    },
  ],
}
const { operationDisabled, status, title, $loginForm, formInfo, registerUser, backToLogin, forgetPassword, register, login, captchaRef, onCaptchaUpdate, captchaVisible, onCaptchaDialogClosed } = useLogin()

/** 改密码后，若确认密码已填则重新比对 */
const onPasswordInput = () => {
  if (status.value === 'register' && formInfo.value.confirmPassword) {
    $loginForm.value?.validateField('confirmPassword')
  }
}

/** 回车与按钮共用：登录页登录，注册页注册 */
const onEnterSubmit = () => {
  if (status.value === 'register') register()
  else login()
}
</script>

<style scoped lang="scss">
.login-page {
  position: relative;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 40px;
  overflow: hidden;
  background: var(--ledger-paper, #f6f5f2);
  color: var(--ledger-ink, #1f2430);
}

.login-stage {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 96px;
  width: min(1136px, 100%);
}

.showcase {
  width: min(640px, calc(100% - 496px));
  aspect-ratio: 4 / 3;
  flex-shrink: 1;
  border: 1px solid var(--ledger-line, #eceae4);
  border-radius: 12px;
  overflow: hidden;
}

.slide {
  width: 100%;
  height: 100%;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;

  &.slide-1 {
    background-image: url('/images/img1.jpg');
  }

  &.slide-2 {
    background-image: url('/images/img2.jpg');
  }

  &.slide-3 {
    background-image: url('/images/img3.jpg');
  }

  &.slide-4 {
    background-image: url('/images/img4.jpg');
  }
}

.login-card {
  position: relative;
  z-index: 1;
  width: 400px;
  flex-shrink: 0;
  max-width: 100%;
  padding: 28px 28px 22px;
  background: var(--ledger-surface, #fffcf8);
  border: 1px solid var(--ledger-line, #eceae4);
  border-radius: 12px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 22px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--ledger-line, #eceae4);
}

.mark {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  background: var(--ledger-accent, #1f6f5b);
}

.brand-name {
  color: var(--ledger-ink, #1f2430);
  font-size: 16px;
  font-weight: 700;
}

.brand-slogan {
  margin-top: 2px;
  color: var(--ledger-faint, #9aa193);
  font-size: 12px;
}

.title {
  margin: 0;
  color: var(--ledger-ink, #1f2430);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
}

.hint {
  margin: 4px 0 22px;
  color: var(--ledger-muted, #6b7280);
  font-size: 13px;
}

.operation {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin: -4px 0 22px;
  font-size: 13px;
}

.operation-tip {
  color: var(--ledger-muted, #6b7280);
}

.submit-item {
  margin-bottom: 0;
}

.login-btn {
  width: 100%;
  height: 40px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
}

:deep(.el-form-item) {
  margin-bottom: 18px;
}

:deep(.el-input__wrapper) {
  min-height: 42px;
  padding: 4px 12px;
  border-radius: 8px;
  background: var(--ledger-paper, #f6f5f2);
  box-shadow: 0 0 0 1px var(--ledger-line, #eceae4) inset;
  transition: background 0.18s ease, box-shadow 0.18s ease;
}

:deep(.el-input__wrapper:hover) {
  background: var(--ledger-surface, #fffcf8);
  box-shadow: 0 0 0 1px #d7e3de inset;
}

:deep(.el-input__wrapper.is-focus) {
  background: var(--ledger-surface, #fffcf8);
  box-shadow: 0 0 0 1px var(--ledger-accent, #1f6f5b) inset;
}

:deep(.el-input__prefix) {
  color: var(--ledger-faint, #9aa193);
}

:deep(.el-link) {
  font-size: 13px;
  font-weight: 500;
}

.showcase {
  :deep(.el-carousel__container) {
    height: 100%;
  }

  :deep(.el-carousel__arrow) {
    width: 36px;
    height: 36px;
    color: var(--ledger-muted, #6b7280);
    background: rgba(255, 255, 255, 0.92);
  }

  :deep(.el-carousel__arrow:hover) {
    background: #fff;
  }
}

@media (max-width: 1180px) {
  .showcase {
    display: none;
  }
}
</style>