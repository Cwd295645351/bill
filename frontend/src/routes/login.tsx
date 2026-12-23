import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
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
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [mode, setMode] = useState<Mode>('login')
  const [form] = Form.useForm()
  const [publicKey, setPublicKey] = useState('')
  const publicKeyRef = useRef('')
  const [error, setError] = useState('')
  const [captchaVisible, setCaptchaVisible] = useState(false)
  const captchaRef = useRef<SliderCaptchaHandle | null>(null)
  const pendingAction = useRef<Mode | null>(null)
  const loadingRef = useRef(false)
  const [loading, setLoading] = useState(false)

  async function loadConfig() {
    const res = await getLoginConfig()
    if (res.retCode === 0 && res.data?.publicKey) {
      publicKeyRef.current = res.data.publicKey
      setPublicKey(res.data.publicKey)
    } else {
      setError(res.message || '获取登录配置失败')
    }
  }

  useEffect(() => {
    void loadConfig()
  }, [])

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
      const res = await login({
        username,
        password: encryptPassword(password, publicKeyRef.current || publicKey),
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0 || !res.data) {
        const msg = res.message ? `登录失败，${res.message}` : '登录失败'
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
      const res = await register({
        username,
        password: encryptPassword(password, publicKeyRef.current || publicKey),
        nickName: nickName || username,
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0) {
        toast.error(res.message ? `注册失败，${res.message}` : '注册失败')
        captchaRef.current?.reload()
        return
      }
      toast.success('注册成功，请登录')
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
    let key = publicKeyRef.current || publicKey
    if (!key) {
      await loadConfig()
      key = publicKeyRef.current
      if (!key) {
        toast.error('无法获取登录配置')
        return
      }
    }
    try {
      await form.validateFields()
    } catch {
      return
    }
    pendingAction.current = mode
    setCaptchaVisible(true)
  }

  return (
    <div className="flex min-h-screen items-center justify-center overflow-hidden bg-[var(--ledger-paper)] px-10 py-6">
      <div className="relative z-[1] flex w-[min(1136px,100%)] items-center justify-center gap-24">
        <LoginShowcase />
      <section className="relative z-[1] w-[400px] max-w-full shrink-0 rounded-xl border border-border bg-[var(--ledger-surface)] px-7 pt-7 pb-[22px]">
        <header className="mb-6 flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-lg bg-[var(--ledger-accent)] text-xl font-bold text-white">记</div>
          <div>
            <div className="text-lg font-bold">记亿由薪</div>
            <div className="text-sm text-muted-foreground">轻记一笔，日子更清爽</div>
          </div>
        </header>
        <h1 className="mb-1 text-2xl font-semibold">{mode === 'register' ? '注册账号' : '账号登录'}</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          {mode === 'register' ? '创建一个账号，开始记录收支' : '登录后继续你的账本'}
        </p>
        <Form form={form} className="login-fields" layout="vertical" onFinish={() => void onSubmit()}>
          <Form.Item
            name="username"
            rules={[
              { required: true, message: '请输入用户名' },
              { pattern: /^[A-Za-z\d]*$/, message: '用户名只能包含英文和数字' },
            ]}
          >
            <Input placeholder={mode === 'register' ? '请输入用户名（英文数字）' : '请输入用户名'} />
          </Form.Item>
          {mode === 'register' ? (
            <Form.Item name="nickName">
              <Input placeholder="请输入昵称（选填）" />
            </Form.Item>
          ) : null}
          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              {
                validator(_, value) {
                  if (mode !== 'register' || !value) return Promise.resolve()
                  if (String(value).length < 8) return Promise.reject(new Error('密码至少8位'))
                  if (!/[a-z]/.test(value)) return Promise.reject(new Error('密码必须包含小写字母'))
                  if (!/[A-Z]/.test(value)) return Promise.reject(new Error('密码必须包含大写字母'))
                  if (!/\d/.test(value)) return Promise.reject(new Error('密码必须包含数字'))
                  return Promise.resolve()
                },
              },
            ]}
          >
            <Input.Password placeholder="请输入密码" />
          </Form.Item>
          {mode === 'register' ? (
            <Form.Item
              name="confirmPassword"
              dependencies={['password']}
              rules={[
                { required: true, message: '请再次输入密码' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) return Promise.resolve()
                    return Promise.reject(new Error('两次输入的密码不一致'))
                  },
                }),
              ]}
            >
              <Input.Password placeholder="再次输入密码" />
            </Form.Item>
          ) : null}
          {error ? <p className="login-error">{error}</p> : null}
          <div className="login-switch">
            {mode === 'register' ? (
              <>
                <span>已有账号？</span>
                <button type="button" onClick={() => switchMode('login')}>
                  返回登录
                </button>
              </>
            ) : (
              <>
                <span>还没有账号？</span>
                <button type="button" onClick={() => switchMode('register')}>
                  注册账号
                </button>
              </>
            )}
          </div>
          <Form.Item className="login-submit-item">
            <Button type="primary" htmlType="submit" className="login-submit" size="large" loading={loading}>
              {mode === 'register' ? '注册' : '登录'}
            </Button>
          </Form.Item>
        </Form>
      </section>
      </div>
      <Modal
        title="安全验证"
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
