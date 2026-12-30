import { useTranslation } from 'react-i18next'
import { UserOutlined } from '@ant-design/icons'
import { Button, Form, Input, Modal, Tabs } from 'antd'
import { useRef, useState } from 'react'
import { changePassword, getLoginConfig, updateProfile, uploadAvatar } from '@/api/common'
import { queryClient } from '@/queries/client'
import { clearSession, getUserInfo, patchUserInfo } from '@/session'
import { currentPathForRedirect, navigateToLogin } from '@/session/nav'
import { encryptPassword } from '@/utils/rsa'
import { toast } from '@/utils/toast'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

const NICK = /^[\u4e00-\u9fa5A-Za-z0-9_]{1,20}$/

export function ProfileDialog({ open, onOpenChange }: Props) {
  const { t } = useTranslation(['auth', 'common'])
  const user = getUserInfo()
  const [tab, setTab] = useState('info')
  const [infoForm] = Form.useForm()
  const [pwdForm] = Form.useForm()
  const [preview, setPreview] = useState(user?.avatarUrl || '')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function resetInfo() {
    const u = getUserInfo()
    infoForm.setFieldsValue({ nickName: u?.nickName || '' })
    setPreview(u?.avatarUrl || '')
    setFile(null)
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const okType = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(f.type)
    if (!okType) {
      toast.error(t('auth:profile.invalidImageType'))
      return
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error(t('auth:profile.imageTooLarge'))
      return
    }
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function saveInfo() {
    let name = ''
    try {
      const values = await infoForm.validateFields()
      name = String(values.nickName || '').trim()
    } catch {
      return
    }
    setLoading(true)
    try {
      if (file) {
        const up = await uploadAvatar(file)
        if (up.retCode !== 0) {
          toast.error(up.message || t('auth:profile.avatarUploadFailed'))
          return
        }
        const url = (up.data as { url?: string; avatarUrl?: string } | undefined)?.url
          || (up.data as { url?: string; avatarUrl?: string } | undefined)?.avatarUrl
        if (url) patchUserInfo({ avatarUrl: url })
      }
      const res = await updateProfile(name)
      if (res.retCode !== 0) {
        toast.error(res.message || t('common:status.saveFailed'))
        return
      }
      patchUserInfo({ nickName: name })
      toast.success(t('common:status.saved'))
      onOpenChange(false)
    } finally {
      setLoading(false)
    }
  }

  async function savePassword() {
    let oldPassword = ''
    let newPassword = ''
    try {
      const values = await pwdForm.validateFields()
      oldPassword = String(values.oldPassword || '')
      newPassword = String(values.newPassword || '')
    } catch {
      return
    }
    setLoading(true)
    try {
      const cfg = await getLoginConfig()
      const key = cfg.data?.publicKey
      if (cfg.retCode !== 0 || !key) {
        toast.error(t('auth:login.configFailed'))
        return
      }
      const res = await changePassword(await encryptPassword(oldPassword, key), await encryptPassword(newPassword, key))
      if (res.retCode !== 0) {
        toast.error(res.message || t('auth:profile.changePasswordFailed'))
        return
      }
      toast.success(t('auth:profile.reloginNotice'))
      queryClient.clear()
      const redirect = currentPathForRedirect()
      clearSession()
      navigateToLogin(redirect)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title={t('auth:profile.title')}
      className="profile-dialog"
      open={open}
      onCancel={() => {
        resetInfo()
        pwdForm.resetFields()
        setTab('info')
        onOpenChange(false)
      }}
      footer={null}
      width={440}
      destroyOnHidden
    >
      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          {
            key: 'info',
            label: t('auth:profile.tabInfo'),
            children: (
              <>
                <Form form={infoForm} layout="horizontal" labelCol={{ flex: '88px' }} wrapperCol={{ flex: '1' }} colon={false} initialValues={{ nickName: user?.nickName || '' }}>
                  <Form.Item label={t('auth:profile.avatar')}>
                    <div className="profile-avatar-row">
                      <button
                        type="button"
                        className="profile-avatar-preview"
                        title={t('auth:profile.avatarClickTitle')}
                        onClick={() => inputRef.current?.click()}
                      >
                        {preview ? <img src={preview} alt={t('auth:profile.avatarPreviewAlt')} /> : <UserOutlined className="avatar-fallback" />}
                      </button>
                      <div className="profile-avatar-actions">
                        <Button size="small" onClick={() => inputRef.current?.click()}>{t('auth:profile.chooseImage')}</Button>
                        <div className="profile-avatar-hint">{t('auth:profile.avatarHint')}</div>
                      </div>
                    </div>
                  </Form.Item>
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    style={{ display: 'none' }}
                    onChange={onPick}
                  />
                  <Form.Item
                    name="nickName"
                    label={t('auth:profile.nickname')}
                    rules={[
                      {
                        validator(_, value) {
                          const name = String(value || '').trim()
                          if (!NICK.test(name)) return Promise.reject(new Error(t('auth:profile.nicknameRule')))
                          return Promise.resolve()
                        },
                      },
                    ]}
                  >
                    <Input
                      maxLength={20}
                      autoComplete="off"
                      placeholder={t('auth:profile.nicknamePlaceholder')}
                    />
                  </Form.Item>
                </Form>
                <div className="tab-footer">
                  <Button type="primary" size="small" loading={loading} onClick={() => void saveInfo()}>{t('auth:profile.saveProfile')}</Button>
                  <Button size="small" disabled={loading} onClick={() => onOpenChange(false)}>{t('common:actions.cancel')}</Button>
                </div>
              </>
            ),
          },
          {
            key: 'password',
            label: t('auth:profile.tabPassword'),
            children: (
              <>
                <Form form={pwdForm} layout="horizontal" labelCol={{ flex: '88px' }} wrapperCol={{ flex: '1' }} colon={false}>
                  <Form.Item name="oldPassword" label={t('auth:profile.oldPassword')} rules={[{ required: true, message: t('auth:profile.oldPasswordRequired') }]}>
                    <Input.Password placeholder={t('auth:profile.oldPasswordPlaceholder')} autoComplete="off" />
                  </Form.Item>
                  <Form.Item
                    name="newPassword"
                    label={t('auth:profile.newPassword')}
                    rules={[
                      { required: true, message: t('auth:profile.newPasswordRequired') },
                      {
                        validator(_, value) {
                          const pwd = String(value || '')
                          if (!pwd) return Promise.resolve()
                          if (pwd.length < 8 || !/[a-z]/.test(pwd) || !/[A-Z]/.test(pwd) || !/\d/.test(pwd)) {
                            return Promise.reject(new Error(t('auth:profile.newPasswordRule')))
                          }
                          return Promise.resolve()
                        },
                      },
                    ]}
                  >
                    <Input.Password placeholder={t('auth:profile.newPasswordPlaceholder')} autoComplete="off" />
                  </Form.Item>
                  <Form.Item
                    name="confirmPassword"
                    label={t('auth:profile.confirmPassword')}
                    dependencies={['newPassword']}
                    rules={[
                      { required: true, message: t('auth:profile.confirmPasswordRequired') },
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          if (!value || getFieldValue('newPassword') === value) return Promise.resolve()
                          return Promise.reject(new Error(t('auth:profile.passwordMismatch')))
                        },
                      }),
                    ]}
                  >
                    <Input.Password placeholder={t('auth:profile.confirmPasswordPlaceholder')} autoComplete="off" />
                  </Form.Item>
                </Form>
                <div className="tab-footer">
                  <Button type="primary" size="small" loading={loading} onClick={() => void savePassword()}>{t('auth:profile.savePassword')}</Button>
                  <Button size="small" disabled={loading} onClick={() => onOpenChange(false)}>{t('common:actions.cancel')}</Button>
                </div>
              </>
            ),
          },
        ]}
      />
    </Modal>
  )
}
