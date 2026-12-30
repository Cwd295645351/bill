import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { GlobalOutlined } from '@ant-design/icons'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toggleLocale } from '@/i18n'
import { toast } from '@/utils/toast'
import { getLoginConfig, login, register } from '@/api/common'
import { LoginShowcase } from '@/components/LoginShowcase'
import SliderCaptcha, { type SliderCaptchaHandle } from '@/components/SliderCaptcha'
import { Button, Form, Input, Modal } from 'antd'
import { isAuthenticated, sanitizeRedirect, setSession } from '@/session'
import { encryptPassword } from '@/utils/rsa'

type Mode = 'login' | 'register'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  beforeLoad: ({ search }) => {
    if (isAuthenticated()) {
      throw redirect({ to: sanitizeRedirect(search.redirect) || '/layout/bill' })
    }
  },
  component: LoginPage,
})

function LoginPage() {
  const { t } = useTranslation(['auth', 'common'])
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [mode, setMode] = useState<Mode>('login')
  const [form] = Form.useForm()
  const [error, setError] = useState('')
  const [captchaVisible, setCaptchaVisible] = useState(false)
  const captchaRef = useRef<SliderCaptchaHandle | null>(null)
  const pendingAction = useRef<Mode | null>(null)
  const loadingRef = useRef(false)
  const [loading, setLoading] = useState(false)

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    form.setFieldsValue({ nickName: '', confirmPassword: '' })
    form.setFields([
      { name: 'password', errors: [] },
      { name: 'confirmPassword', errors: [] },
    ])
    setCaptchaVisible(false)
    pendingAction.current = null
  }

  function credentials() {
    const values = form.getFieldsValue()
    return {
      username: String(values.username || '').trim(),
      password: String(values.password || ''),
      nickName: String(values.nickName || '').trim(),
    }
  }

  async function doLogin(payload: { captchaId: string; captchaX: number }) {
    if (loadingRef.current || !payload.captchaId) return
    loadingRef.current = true
    setLoading(true)
    try {
      const { username, password } = credentials()
      const cfg = await getLoginConfig()
      const key = cfg.retCode === 0 ? cfg.data?.publicKey : ''
      if (!key) {
        toast.error(t('auth:login.configFailed'))
        captchaRef.current?.reload()
        return
      }
      const res = await login({
        username,
        password: await encryptPassword(password, key),
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0 || !res.data) {
        const msg = res.message ? t('auth:login.loginFailedWithMsg', { message: res.message }) : t('auth:login.loginFailed')
        setError(msg)
        toast.error(msg)
        captchaRef.current?.reload()
        return
      }
      setCaptchaVisible(false)
      setSession(res.data)
      const to = sanitizeRedirect(search.redirect) || '/layout/bill'
      void navigate({ to: to as '/layout/bill' })
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  async function doRegister(payload: { captchaId: string; captchaX: number }) {
    if (loadingRef.current || !payload.captchaId) return
    loadingRef.current = true
    setLoading(true)
    try {
      const { username, password, nickName } = credentials()
      const cfg = await getLoginConfig()
      const key = cfg.retCode === 0 ? cfg.data?.publicKey : ''
      if (!key) {
        toast.error(t('auth:login.configFailed'))
        captchaRef.current?.reload()
        return
      }
      const res = await register({
        username,
        password: await encryptPassword(password, key),
        nickName: nickName || username,
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0) {
        toast.error(res.message ? t('auth:login.registerFailedWithMsg', { message: res.message }) : t('auth:login.registerFailed'))
        captchaRef.current?.reload()
        return
      }
      toast.success(t('auth:login.registerSuccess'))
      setCaptchaVisible(false)
      form.setFieldsValue({ password: '', confirmPassword: '', nickName: '' })
      setMode('login')
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  function onCaptchaUpdate(payload: { captchaId: string; captchaX: number; ready: boolean }) {
    if (!payload.ready || !captchaVisible || loadingRef.current) return
    if (pendingAction.current === 'login') void doLogin(payload)
    else if (pendingAction.current === 'register') void doRegister(payload)
  }

  async function onSubmit() {
    setError('')
    try {
      await form.validateFields()
    } catch {
      return
    }
    pendingAction.current = mode
    setCaptchaVisible(true)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--ledger-paper)] px-10 py-6">
      <button
        type="button"
        title={t('common:langSwitch.title')}
        onClick={toggleLocale}
        className="absolute top-5 right-6 z-20 inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[var(--ledger-line)] bg-[var(--ledger-surface)] px-3 text-xs font-medium text-[var(--ledger-muted)] transition-colors hover:border-[var(--ledger-accent)] hover:text-[var(--ledger-accent)]"
      >
        <GlobalOutlined />
        <span>{t('common:langSwitch.label')}</span>
      </button>
      <div className="relative z-[1] flex w-[min(1136px,100%)] items-center justify-center gap-24">
      <LoginShowcase />
      <section className="relative z-[1] w-[400px] max-w-full shrink-0 rounded-xl border border-border bg-[var(--ledger-surface)] px-7 pt-7 pb-[22px]">
        <header className="mb-6 flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-lg bg-[var(--ledger-accent)] text-xl font-bold text-white">{t('common:brandShort')}</div>
          <div>
            <div className="text-lg font-bold">{t('common:brand')}</div>
            <div className="text-sm text-muted-foreground">{t('common:slogan')}</div>
          </div>
        </header>
        <h1 className="mb-1 text-2xl font-semibold">{mode === 'register' ? t('auth:login.registerTitle') : t('auth:login.title')}</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          {mode === 'register' ? t('auth:login.registerSubtitle') : t('auth:login.subtitle')}
        </p>
        <Form form={form} className="login-fields" layout="vertical" onFinish={() => void onSubmit()}>
          <Form.Item
            name="username"
            rules={[
              { required: true, message: t('auth:login.usernameRequired') },
              { pattern: /^[A-Za-z\d]*$/, message: t('auth:login.usernamePattern') },
            ]}
          >
            <Input placeholder={mode === 'register' ? t('auth:login.usernameRegisterPlaceholder') : t('auth:login.usernamePlaceholder')} />
          </Form.Item>
          {mode === 'register' ? (
            <Form.Item name="nickName">
              <Input placeholder={t('auth:login.nicknamePlaceholder')} />
            </Form.Item>
          ) : null}
          <Form.Item
            name="password"
            rules={[
              { required: true, message: t('auth:login.passwordRequired') },
              {
                validator(_, value) {
                  if (mode !== 'register' || !value) return Promise.resolve()
                  if (String(value).length < 8) return Promise.reject(new Error(t('auth:login.passwordMinLen')))
                  if (!/[a-z]/.test(value)) return Promise.reject(new Error(t('auth:login.passwordLower')))
                  if (!/[A-Z]/.test(value)) return Promise.reject(new Error(t('auth:login.passwordUpper')))
                  if (!/\d/.test(value)) return Promise.reject(new Error(t('auth:login.passwordDigit')))
                  return Promise.resolve()
                },
              },
            ]}
          >
            <Input.Password placeholder={t('auth:login.passwordPlaceholder')} />
          </Form.Item>
          {mode === 'register' ? (
            <Form.Item
              name="confirmPassword"
              dependencies={['password']}
              rules={[
                { required: true, message: t('auth:login.confirmPasswordRequired') },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) return Promise.resolve()
                    return Promise.reject(new Error(t('auth:login.passwordMismatch')))
                  },
                }),
              ]}
            >
              <Input.Password placeholder={t('auth:login.confirmPasswordPlaceholder')} />
            </Form.Item>
          ) : null}
          {error ? <p className="login-error">{error}</p> : null}
          <div className="login-switch">
            {mode === 'register' ? (
              <>
                <span>{t('auth:login.hasAccount')}</span>
                <button type="button" onClick={() => switchMode('login')}>
                  {t('auth:login.backToLogin')}
                </button>
              </>
            ) : (
              <>
                <span>{t('auth:login.noAccount')}</span>
                <button type="button" onClick={() => switchMode('register')}>
                  {t('auth:login.goRegister')}
                </button>
              </>
            )}
          </div>
          <Form.Item className="login-submit-item">
            <Button type="primary" htmlType="submit" className="login-submit" size="large" loading={loading}>
              {mode === 'register' ? t('auth:login.submitRegister') : t('auth:login.submitLogin')}
            </Button>
          </Form.Item>
        </Form>
      </section>
      </div>
      <Modal
        title={t('auth:login.captchaTitle')}
        open={captchaVisible}
        onCancel={() => setCaptchaVisible(false)}
        footer={null}
        width={360}
        maskClosable={false}
        destroyOnHidden
      >
        {captchaVisible ? <SliderCaptcha ref={captchaRef} onUpdate={onCaptchaUpdate} /> : null}
      </Modal>
    </div>
  )
}
