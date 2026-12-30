import { changeLocale, getCurrentLocale } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, CenterPopup, Form, Input, Toast } from 'antd-mobile'
import { getLoginConfig, login, register } from '@/api/common'
import SliderCaptcha, { type SliderCaptchaHandle } from '@/components/SliderCaptcha'
import { encryptPassword } from '@/utils/rsa'
import { useSessionStore } from '@/stores/session'

type Mode = 'login' | 'register'

export default function LoginView() {
  const { t, i18n } = useTranslation('auth')
  const isEn = i18n.language === 'en-US'
  const toggleLang = () => changeLocale(getCurrentLocale() === 'en-US' ? 'zh-CN' : 'en-US')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const setSession = useSessionStore((s) => s.setSession)

  const [mode, setMode] = useState<Mode>('login')
  const [username, setUsername] = useState('')
  const [nickName, setNickName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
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

  function validateRegisterForm(): string | null {
    const name = username.trim()
    if (!/^[A-Za-z0-9]{3,20}$/.test(name)) {
      return t('errors.usernameFormat')
    }
    if (password.length < 8) return t('errors.passwordMin')
    if (!/[a-z]/.test(password)) return t('errors.passwordLower')
    if (!/[A-Z]/.test(password)) return t('errors.passwordUpper')
    if (!/\d/.test(password)) return t('errors.passwordDigit')
    if (!confirmPassword) return t('errors.confirmRequired')
    if (password !== confirmPassword) return t('errors.passwordMismatch')
    return null
  }

  async function doLogin(payload: { captchaId: string; captchaX: number }) {
    if (loadingRef.current) return
    if (!payload.captchaId) return
    setError('')
    loadingRef.current = true
    setLoading(true)
    try {
      const cfg = await getLoginConfig()
      const key = cfg.retCode === 0 ? cfg.data?.publicKey : ''
      if (!key) {
        setError(t('errors.configFailed'))
        Toast.show({ content: t('errors.configFailed') })
        captchaRef.current?.reload()
        return
      }
      const res = await login({
        username: username.trim(),
        password: await encryptPassword(password, key),
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0 || !res.data) {
        setError(res.message || t('errors.loginFailed'))
        Toast.show({ content: res.message || t('errors.loginFailed') })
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
      const message = e?.message || t('errors.loginFailed')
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
      const cfg = await getLoginConfig()
      const key = cfg.retCode === 0 ? cfg.data?.publicKey : ''
      if (!key) {
        setError(t('errors.configFailed'))
        Toast.show({ content: t('errors.configFailed') })
        captchaRef.current?.reload()
        return
      }
      const res = await register({
        username: name,
        password: await encryptPassword(password, key),
        nickName: nickName.trim() || name,
        captchaId: payload.captchaId,
        captchaX: payload.captchaX,
      })
      if (res.retCode !== 0) {
        setError(res.message || t('errors.registerFailed'))
        Toast.show({ content: res.message || t('errors.registerFailed') })
        captchaRef.current?.reload()
        return
      }
      setCaptchaVisible(false)
      pendingAction.current = null
      setPassword('')
      setConfirmPassword('')
      setNickName('')
      setMode('login')
      Toast.show({ content: t('registerSuccess') })
    } catch (e: any) {
      const message = e?.message || t('errors.registerFailed')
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
    if (mode === 'register') {
      const formErr = validateRegisterForm()
      if (formErr) {
        setError(formErr)
        Toast.show({ content: formErr })
        return
      }
    } else if (!username.trim() || !password) {
      Toast.show({ content: t('errors.inputRequired') })
      return
    }
    setCaptcha({ captchaId: '', captchaX: 0, ready: false })
    pendingAction.current = mode
    setCaptchaVisible(true)
  }

  return (
    <div className="login page">
      <div className="login__top-bar">
        <button type="button" className="login__lang-btn" onClick={toggleLang}>
          {isEn ? '中文' : 'EN'}
        </button>
      </div>
      <div className="login__hero">
        <div className="login__title">{t('title')}</div>
        <div className="login__sub muted">
          {mode === 'register' ? t('subtitleRegister') : t('subtitleLogin')}
        </div>
      </div>
      <Form onFinish={() => void onSubmit()} layout="horizontal">
        <Form.Item name="username" label={t('username')}>
          <Input
            value={username}
            onChange={setUsername}
            placeholder={mode === 'register' ? t('usernamePlaceholderRegister') : t('usernamePlaceholderLogin')}
            maxLength={20}
          />
        </Form.Item>
        {mode === 'register' ? (
          <Form.Item name="nickName" label={t('nickName')}>
            <Input value={nickName} onChange={setNickName} placeholder={t('nickNamePlaceholder')} maxLength={20} />
          </Form.Item>
        ) : null}
        <Form.Item name="password" label={t('password')}>
          <Input
            type="password"
            value={password}
            onChange={setPassword}
            placeholder={mode === 'register' ? t('passwordPlaceholderRegister') : t('passwordPlaceholderLogin')}
            maxLength={64}
          />
        </Form.Item>
        {mode === 'register' ? (
          <Form.Item name="confirmPassword" label={t('confirmPassword')}>
            <Input
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder={t('confirmPasswordPlaceholder')}
              maxLength={64}
            />
          </Form.Item>
        ) : null}
      </Form>
      <div className="login__switch">
        {mode === 'register' ? (
          <>
            <span className="muted">{t('hasAccount')}</span>
            <button type="button" className="login__link" onClick={() => switchMode('login')}>
              {t('backToLogin')}
            </button>
          </>
        ) : (
          <>
            <span className="muted">{t('noAccount')}</span>
            <button type="button" className="login__link" onClick={() => switchMode('register')}>
              {t('registerAccount')}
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
          {mode === 'register' ? t('register') : t('login')}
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
        <div className="login__captcha-title">{t('captchaTitle')}</div>
        {captchaVisible ? <SliderCaptcha ref={captchaRef} onUpdate={onCaptchaUpdate} /> : null}
      </CenterPopup>

      <style>{`
        .login { padding: 16px 0 24px; }
        .login__top-bar { display: flex; justify-content: flex-end; padding: 0 20px 12px; }
        .login__lang-btn { border: 1px solid #d7dcd8; background: #fff; color: #1f6f5b; border-radius: 999px; padding: 4px 12px; font-size: 13px; font-weight: 500; cursor: pointer; }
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
