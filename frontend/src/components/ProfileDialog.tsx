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
      toast.error('请选择 jpeg/png/gif/webp 图片')
      return
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error('单张不超过 10MB')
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
          toast.error(up.message || '头像上传失败')
          return
        }
        const url = (up.data as { url?: string; avatarUrl?: string } | undefined)?.url
          || (up.data as { url?: string; avatarUrl?: string } | undefined)?.avatarUrl
        if (url) patchUserInfo({ avatarUrl: url })
      }
      const res = await updateProfile(name)
      if (res.retCode !== 0) {
        toast.error(res.message || '保存失败')
        return
      }
      patchUserInfo({ nickName: name })
      toast.success('已保存')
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
        toast.error('无法获取登录配置')
        return
      }
      const res = await changePassword(await encryptPassword(oldPassword, key), await encryptPassword(newPassword, key))
      if (res.retCode !== 0) {
        toast.error(res.message || '改密失败')
        return
      }
      toast.success('请重新登录')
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
      title="修改个人信息"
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
            label: '个人资料',
            children: (
              <>
                <Form form={infoForm} layout="horizontal" labelCol={{ flex: '88px' }} wrapperCol={{ flex: '1' }} colon={false} initialValues={{ nickName: user?.nickName || '' }}>
                  <Form.Item label="头像">
                    <div className="profile-avatar-row">
                      <button
                        type="button"
                        className="profile-avatar-preview"
                        title="点击也可选择图片"
                        onClick={() => inputRef.current?.click()}
                      >
                        {preview ? <img src={preview} alt="头像预览" /> : <UserOutlined className="avatar-fallback" />}
                      </button>
                      <div className="profile-avatar-actions">
                        <Button size="small" onClick={() => inputRef.current?.click()}>选择图片</Button>
                        <div className="profile-avatar-hint">未上传时显示默认头像；选图后可预览，点下方保存生效</div>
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
                    label="昵称"
                    rules={[
                      {
                        validator(_, value) {
                          const name = String(value || '').trim()
                          if (!NICK.test(name)) return Promise.reject(new Error('昵称 trim 后 1～20 位，中文/英文/数字/下划线'))
                          return Promise.resolve()
                        },
                      },
                    ]}
                  >
                    <Input
                      maxLength={20}
                      autoComplete="off"
                      placeholder="1～20 位中文、英文、数字或下划线"
                    />
                  </Form.Item>
                </Form>
                <div className="tab-footer">
                  <Button type="primary" size="small" loading={loading} onClick={() => void saveInfo()}>保存资料</Button>
                  <Button size="small" disabled={loading} onClick={() => onOpenChange(false)}>取消</Button>
                </div>
              </>
            ),
          },
          {
            key: 'password',
            label: '修改密码',
            children: (
              <>
                <Form form={pwdForm} layout="horizontal" labelCol={{ flex: '88px' }} wrapperCol={{ flex: '1' }} colon={false}>
                  <Form.Item name="oldPassword" label="旧密码" rules={[{ required: true, message: '请输入当前密码' }]}>
                    <Input.Password placeholder="请输入当前密码" autoComplete="off" />
                  </Form.Item>
                  <Form.Item
                    name="newPassword"
                    label="新密码"
                    rules={[
                      { required: true, message: '请输入新密码' },
                      {
                        validator(_, value) {
                          const pwd = String(value || '')
                          if (!pwd) return Promise.resolve()
                          if (pwd.length < 8 || !/[a-z]/.test(pwd) || !/[A-Z]/.test(pwd) || !/\d/.test(pwd)) {
                            return Promise.reject(new Error('新密码至少8位且必须同时包含小写字母、大写字母和数字'))
                          }
                          return Promise.resolve()
                        },
                      },
                    ]}
                  >
                    <Input.Password placeholder="至少8位，含大小写与数字" autoComplete="off" />
                  </Form.Item>
                  <Form.Item
                    name="confirmPassword"
                    label="确认密码"
                    dependencies={['newPassword']}
                    rules={[
                      { required: true, message: '请再次输入新密码' },
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          if (!value || getFieldValue('newPassword') === value) return Promise.resolve()
                          return Promise.reject(new Error('两次输入的密码不一致'))
                        },
                      }),
                    ]}
                  >
                    <Input.Password placeholder="再次输入新密码" autoComplete="off" />
                  </Form.Item>
                </Form>
                <div className="tab-footer">
                  <Button type="primary" size="small" loading={loading} onClick={() => void savePassword()}>保存密码</Button>
                  <Button size="small" disabled={loading} onClick={() => onOpenChange(false)}>取消</Button>
                </div>
              </>
            ),
          },
        ]}
      />
    </Modal>
  )
}
