import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, CenterPopup, Form, Input, Toast } from 'antd-mobile'
import { getLoginConfig, login, register } from '@/api/common'
import SliderCaptcha, { type SliderCaptchaHandle } from '@/components/SliderCaptcha'
import { encryptPassword } from '@/utils/rsa'
import { useSessionStore } from '@/stores/session'

type Mode = 'login' | 'register'

export default function LoginView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const setSession = useSessionStore((s) => s.setSession)

  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [nickName, setNickName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [publicKey, setPublicKey] = useState('')
  const publicKeyRef = useRef('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [captchaVisible, setCaptchaVisible] = useState(false)
  const captchaRef = useRef<SliderCaptchaHandle | null>(null)
  const [, setCaptcha] = useState({ captchaId: '', captchaX: 0, ready: false })
  const pendingAction = useRef<Mode | null>(null)
  const loadingRef = useRef(false)

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    setNickName('')
    setConfirmPassword('')
    setCaptchaVisible(false)
    pendingAction.current = null
    setCaptcha({ captchaId: '', captchaX: 0, ready: false })
  }

  async function loadConfig() {
    try {
      const res = await getLoginConfig()
      if (res.retCode === 0 && res.data?.publicKey) {
        publicKeyRef.current = res.data.publicKey
        setPublicKey(res.data.publicKey)
      } else {
        setError(res.message || '获取登录配置失败')
      }
    } catch {
      setError('获取登录配置失败')
    }
  }

  useEffect(() => {
    void loadConfig()
  }, [])

  function validateRegisterForm(): string | null {
    const name = username.trim()
    if (!/^[A-Za-z0-9]{3,20}$/.test(name)) {
      return '用户名为 3～20 位英文字母或数字'
    }
    if (password.length < 8) return '密码至少 8 位'
    if (!/[a-z]/.test(password)) return '密码必须包含小写字母'
    if (!/[A-Z]/.test(password)) return '密码必须包含大写字母'
    if (!/\d/.test(password)) return '密码必须包含数字'
    if (!confirmPassword) return '请再次输入密码'
    if (password !== confirmPassword) return '两次输入的密码不一致'
    return null
  }

  async function doLogin(payload: { captchaId: string; captchaX: number }) {
    if (loadingRef.current) return
    if (!payload.captchaId) return
    setError('')
    loadingRef.current = true
    setLoading(true)
    try {
      const res = await login({
        username: username.trim(),
        password: encryptPassword(password, publicKeyRef.current || publicKey),
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0 || !res.data) {
        setError(res.message || '登录失败')
        Toast.show({ content: res.message || '登录失败' })
        captchaRef.current?.reload()
        return
      }
      setCaptchaVisible(false)
      pendingAction.current = null
      setSession(res.data)
      const redirect = searchParams.get('redirect') || ''
      if (redirect.startsWith('/') && !redirect.startsWith('//')) {
        navigate(redirect, { replace: true })
      } else {
        navigate('/bills', { replace: true })
      }
    } catch (e: any) {
      const message = e?.message || '登录失败'
      setError(message)
      Toast.show({ content: message })
      captchaRef.current?.reload()
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  async function doRegister(payload: { captchaId: string; captchaX: number }) {
    if (loadingRef.current) return
    if (!payload.captchaId) return
    setError('')
    loadingRef.current = true
    setLoading(true)
    try {
      const name = username.trim()
      const res = await register({
        username: name,
        password: encryptPassword(password, publicKeyRef.current || publicKey),
        nickName: nickName.trim() || name,
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0) {
        setError(res.message || '注册失败')
        Toast.show({ content: res.message || '注册失败' })
        captchaRef.current?.reload()
        return
      }
      setCaptchaVisible(false)
      pendingAction.current = null
      setPassword('')
      setConfirmPassword('')
      setNickName('')
      setMode('login')
      Toast.show({ content: '注册成功，请登录' })
    } catch (e: any) {
      const message = e?.message || '注册失败'
      setError(message)
      Toast.show({ content: message })
      captchaRef.current?.reload()
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }

  function onCaptchaUpdate(payload: { captchaId: string; captchaX: number; ready: boolean }) {
    setCaptcha(payload)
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
        Toast.show({ content: '无法获取登录配置' })
        return
      }
    }
    if (mode === 'register') {
      const formErr = validateRegisterForm()
      if (formErr) {
        setError(formErr)
        Toast.show({ content: formErr })
        return
      }
    } else if (!username.trim() || !password) {
      Toast.show({ content: '请输入账号和密码' })
      return
    }
    setCaptcha({ captchaId: '', captchaX: 0, ready: false })
    pendingAction.current = mode
    setCaptchaVisible(true)
  }

  return (
    <div className="login page">
      <div className="login__hero">
        <div className="login__title">记账</div>
        <div className="login__sub muted">
          {mode === 'register' ? '注册账号后即可登录记账' : '使用账号密码登录，也可在本页注册新账号'}
        </div>
      </div>
      <Form onFinish={() => void onSubmit()} layout="horizontal">
        <Form.Item name="username" label="账号">
          <Input
            value={username}
            onChange={setUsername}
            placeholder={mode === 'register' ? '英文与数字，3～20 位' : '请输入账号'}
            maxLength={20}
          />
        </Form.Item>
        {mode === 'register' ? (
          <Form.Item name="nickName" label="昵称">
            <Input value={nickName} onChange={setNickName} placeholder="选填，默认与账号相同" maxLength={20} />
          </Form.Item>
        ) : null}
        <Form.Item name="password" label="密码">
          <Input
            type="password"
            value={password}
            onChange={setPassword}
            placeholder={mode === 'register' ? '至少 8 位，含大小写与数字' : '请输入密码'}
            maxLength={64}
          />
        </Form.Item>
        {mode === 'register' ? (
          <Form.Item name="confirmPassword" label="确认密码">
            <Input
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="再次输入密码"
              maxLength={64}
            />
          </Form.Item>
        ) : null}
      </Form>
      <div className="login__switch">
        {mode === 'register' ? (
          <>
            <span className="muted">已有账号？</span>
            <button type="button" className="login__link" onClick={() => switchMode('login')}>
              返回登录
            </button>
          </>
        ) : (
          <>
            <span className="muted">还没有账号？</span>
            <button type="button" className="login__link" onClick={() => switchMode('register')}>
              注册账号
            </button>
          </>
        )}
      </div>
      <div className="login__actions">
        <Button
          block
          shape="rounded"
          color="primary"
          loading={loading}
          onClick={() => void onSubmit()}
        >
          {mode === 'register' ? '注册' : '登录'}
        </Button>
      </div>
      {error ? <p className="login__error">{error}</p> : null}

      <CenterPopup
        visible={captchaVisible}
        onMaskClick={() => {
          setCaptchaVisible(false)
          setCaptcha({ captchaId: '', captchaX: 0, ready: false })
          pendingAction.current = null
        }}
        style={{ '--max-width': 'min(360px, 96vw)', '--min-width': 'min(360px, 96vw)' } as CSSProperties}
        bodyStyle={{ width: '100%', padding: '16px 12px 12px', borderRadius: 12, boxSizing: 'border-box' }}
      >
        <div className="login__captcha-title">安全验证</div>
        {captchaVisible ? <SliderCaptcha ref={captchaRef} onUpdate={onCaptchaUpdate} /> : null}
      </CenterPopup>

      <style>{`
        .login { padding: 48px 0 24px; }
        .login__hero { padding: 0 28px 28px; }
        .login__title { font-size: 28px; font-weight: 600; color: #1f6f5b; }
        .login__sub { margin-top: 8px; }
        .login__switch { margin: 16px 28px 0; font-size: 14px; }
        .login__link { margin-left: 4px; padding: 0; border: 0; background: transparent; color: #1f6f5b; font-size: 14px; }
        .login__actions { margin: 24px 16px 0; }
        .login__error { margin: 16px 28px 0; color: #c2413a; font-size: 13px; }
        .login__captcha-title { text-align: center; font-size: 16px; font-weight: 600; margin-bottom: 12px; color: #323233; }
      `}</style>
    </div>
  )
}
