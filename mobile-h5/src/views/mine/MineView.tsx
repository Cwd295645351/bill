import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button, Dialog, Input, NavBar, Popup, Tabs, Toast } from 'antd-mobile'
import { changePassword, getLoginConfig, logout, updateProfile, uploadAvatar } from '@/api/common'
import { mineTabIcon } from '@/components/tab-icons'
import { queryClient } from '@/queries/client'
import { useSessionStore } from '@/stores/session'
import { useBillContextStore } from '@/stores/bill-context'
import { moneyText } from '@/utils/date'
import { encryptPassword } from '@/utils/rsa'

const NICK_REG = /^[\u4E00-\u9FA5A-Za-z0-9_]{1,20}$/
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

export default function MineView() {
  const navigate = useNavigate()
  const session = useSessionStore()
  const clearBillContext = useBillContextStore((s) => s.clearBillContext)
  const nickName = session.userInfo?.nickName || '未命名'
  const avatarUrl = session.userInfo?.avatarUrl || ''
  const incomes = moneyText(session.userInfo?.incomes)
  const expenses = moneyText(session.userInfo?.expenses)

  const [profileVisible, setProfileVisible] = useState(false)
  const [profileTab, setProfileTab] = useState('info')
  const [sheetAvatarPreview, setSheetAvatarPreview] = useState('')
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null)
  const [editNick, setEditNick] = useState('')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingInfo, setSavingInfo] = useState(false)
  const [savingPwd, setSavingPwd] = useState(false)
  const [publicKey, setPublicKey] = useState('')
  const fileInput = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    return () => {
      if (sheetAvatarPreview.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(sheetAvatarPreview)
        } catch {
          /* ignore */
        }
      }
    }
  }, [sheetAvatarPreview])

  function openProfile() {
    setProfileTab('info')
    setEditNick(session.userInfo?.nickName || '')
    setSheetAvatarPreview(session.userInfo?.avatarUrl || '')
    setPendingAvatarFile(null)
    setOldPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setProfileVisible(true)
  }

  function onPickAvatar() {
    fileInput.current?.click()
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const file = input.files && input.files[0]
    input.value = ''
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      Toast.show({ content: '单张照片不能超过 10MB' })
      return
    }
    if (file.type && !AVATAR_TYPES.includes(file.type)) {
      Toast.show({ content: '头像仅支持 jpeg/png/gif/webp' })
      return
    }
    if (sheetAvatarPreview && sheetAvatarPreview.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(sheetAvatarPreview)
      } catch {
        /* ignore */
      }
    }
    setPendingAvatarFile(file)
    setSheetAvatarPreview(URL.createObjectURL(file))
  }

  async function ensureKey() {
    if (publicKey) return publicKey
    const res = await getLoginConfig()
    if (res.retCode === 0 && res.data?.publicKey) {
      setPublicKey(res.data.publicKey)
      return res.data.publicKey
    }
    Toast.show({ content: res.message || '获取加密配置失败' })
    return ''
  }

  async function saveProfileInfo() {
    const nick = editNick.trim()
    if (!NICK_REG.test(nick)) {
      Toast.show({ content: '昵称格式不正确' })
      return
    }
    const nickChanged = nick !== (session.userInfo?.nickName || '')
    if (!pendingAvatarFile && !nickChanged) {
      Toast.show({ content: '没有需要保存的变更' })
      return
    }

    setSavingInfo(true)
    try {
      if (pendingAvatarFile) {
        const body = await uploadAvatar(pendingAvatarFile)
        if (body?.retCode !== 0 || !body.data) {
          Toast.show({ content: body?.message || '头像上传失败' })
          return
        }
        const data = body.data as { nickName?: string; avatarUrl?: string; incomes?: number; expenses?: number }
        session.patchUserInfo({
          nickName: data.nickName ?? session.userInfo?.nickName,
          avatarUrl: data.avatarUrl ?? session.userInfo?.avatarUrl,
          incomes: data.incomes != null ? Number(data.incomes) : session.userInfo?.incomes,
          expenses: data.expenses != null ? Number(data.expenses) : session.userInfo?.expenses,
        })
        setPendingAvatarFile(null)
        setSheetAvatarPreview(data.avatarUrl || sheetAvatarPreview)
      }

      if (nickChanged) {
        const res = await updateProfile(nick)
        if (res.retCode !== 0) {
          Toast.show({ content: res.message || '昵称更新失败' })
          return
        }
        const data = (res.data || {}) as { nickName?: string; avatarUrl?: string; incomes?: number; expenses?: number }
        session.patchUserInfo({
          nickName: data.nickName || nick,
          avatarUrl: data.avatarUrl != null ? data.avatarUrl : session.userInfo?.avatarUrl,
          incomes: data.incomes != null ? Number(data.incomes) : session.userInfo?.incomes,
          expenses: data.expenses != null ? Number(data.expenses) : session.userInfo?.expenses,
        })
      }

      Toast.show({ content: '个人资料已更新' })
    } catch {
      Toast.show({ content: '保存失败' })
    } finally {
      setSavingInfo(false)
    }
  }

  async function savePassword() {
    const oldPwd = oldPassword.trim()
    const newPwd = newPassword.trim()
    const confirmPwd = confirmPassword.trim()
    if (!oldPwd || !newPwd) {
      Toast.show({ content: '请填写旧密码和新密码' })
      return
    }
    if (newPwd !== confirmPwd) {
      Toast.show({ content: '两次新密码不一致' })
      return
    }
    if (newPwd.length < 8 || !/[a-z]/.test(newPwd) || !/[A-Z]/.test(newPwd) || !/\d/.test(newPwd)) {
      Toast.show({ content: '新密码至少8位且含大小写与数字' })
      return
    }

    setSavingPwd(true)
    try {
      const key = await ensureKey()
      if (!key) return
      const resPwd = await changePassword(encryptPassword(oldPwd, key), encryptPassword(newPwd, key))
      if (resPwd.retCode !== 0) {
        Toast.show({ content: resPwd.message || '修改密码失败' })
        return
      }
      setProfileVisible(false)
      Toast.show({ content: '密码已更新，请重新登录' })
      try {
        await logout()
      } catch {
        /* ignore */
      }
      session.clearSession()
      clearBillContext()
      queryClient.clear()
      navigate('/login', { replace: true })
    } finally {
      setSavingPwd(false)
    }
  }

  async function onLogout() {
    try {
      await Dialog.confirm({
        title: '退出登录',
        content: '退出后需要重新登录才能查看账本',
      })
    } catch {
      return
    }
    try {
      await logout()
    } catch {
      /* ignore */
    }
    session.clearSession()
    clearBillContext()
    queryClient.clear()
    Toast.show({ content: '已退出' })
    navigate('/login', { replace: true })
  }

  return (
    <div className="page mine-page">
      <NavBar back={null}>我的</NavBar>
      <section className="mine-hero">
        <button type="button" className="mine-avatar" onClick={onPickAvatar}>
          {avatarUrl ? <img src={avatarUrl} alt="" /> : mineTabIcon()}
        </button>
        <div className="mine-name">{nickName}</div>
        <div className="mine-sub">账号登录 · 与电脑端同一账号</div>
        <div className="mine-split">
          <div>
            <div className="k">总收入</div>
            <div className="v in">{incomes}</div>
          </div>
          <div>
            <div className="k">总支出</div>
            <div className="v out">{expenses}</div>
          </div>
        </div>
      </section>

      <div className="mine-actions">
        <button type="button" className="mine-row" onClick={openProfile}>
          <span className="mine-row__title">修改个人信息</span>
          <span className="mine-row__arrow" aria-hidden>
            ›
          </span>
        </button>
        <button type="button" className="mine-row" onClick={() => navigate('/join')}>
          <span className="mine-row__title">通过邀请码加入</span>
          <span className="mine-row__arrow" aria-hidden>
            ›
          </span>
        </button>
      </div>
      <div className="mine-actions">
        <button type="button" className="mine-row danger" onClick={() => void onLogout()}>
          <span className="mine-row__title">退出登录</span>
          <span className="mine-row__arrow" aria-hidden>
            ›
          </span>
        </button>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        className="mine-hidden-file"
        onChange={onFileChange}
      />

      <Popup
        visible={profileVisible}
        onMaskClick={() => setProfileVisible(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="mine-sheet">
          <Tabs activeKey={profileTab} onChange={setProfileTab}>
            <Tabs.Tab title="个人资料" key="info">
              <div className="mine-sheet-avatar" onClick={onPickAvatar}>
                {sheetAvatarPreview ? <img src={sheetAvatarPreview} alt="" /> : mineTabIcon()}
              </div>
              <div className="mine-sheet-avatar-tip">未上传时显示默认头像；点击可更换，点下方保存资料</div>
              <div className="mine-field">
                <span>昵称</span>
                <Input value={editNick} maxLength={20} placeholder="1～20 位中文、英文、数字或下划线" onChange={setEditNick} />
              </div>
              <div className="mine-sheet-actions">
                <Button size="small" onClick={() => setProfileVisible(false)}>
                  取消
                </Button>
                <Button size="small" color="primary" loading={savingInfo} onClick={() => void saveProfileInfo()}>
                  保存资料
                </Button>
              </div>
            </Tabs.Tab>
            <Tabs.Tab title="修改密码" key="password">
              <div className="mine-field">
                <span>旧密码</span>
                <Input type="password" value={oldPassword} placeholder="请输入当前密码" onChange={setOldPassword} />
              </div>
              <div className="mine-field">
                <span>新密码</span>
                <Input type="password" value={newPassword} placeholder="至少8位，含大小写与数字" onChange={setNewPassword} />
              </div>
              <div className="mine-field">
                <span>确认密码</span>
                <Input type="password" value={confirmPassword} placeholder="再次输入新密码" onChange={setConfirmPassword} />
              </div>
              <div className="mine-sheet-actions">
                <Button size="small" onClick={() => setProfileVisible(false)}>
                  取消
                </Button>
                <Button size="small" color="primary" loading={savingPwd} onClick={() => void savePassword()}>
                  保存密码
                </Button>
              </div>
            </Tabs.Tab>
          </Tabs>
        </div>
      </Popup>

      <style>{`
        .mine-page .adm-nav-bar {
          position: sticky;
          top: 0;
          z-index: 10;
          background: var(--ledger-surface);
          border-bottom: 1px solid var(--ledger-line);
        }
        .mine-hero {
          margin: 12px 16px 0;
          padding: 24px 16px 16px;
          color: #fff;
          background: linear-gradient(135deg, #1f6f5b, #3d8b74);
          border-radius: 12px;
          text-align: center;
        }
        .mine-avatar {
          width: 72px;
          height: 72px;
          margin: 0 auto;
          padding: 0;
          border: 2px solid rgba(255,255,255,.45);
          border-radius: 50%;
          background: rgba(255,255,255,.18);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .mine-avatar svg { width: 32px; height: 32px; }
        .mine-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .mine-name { margin-top: 12px; font-size: 18px; font-weight: 600; }
        .mine-sub { margin-top: 4px; font-size: 12px; color: rgba(255,255,255,.78); }
        .mine-split {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-top: 18px;
          padding-top: 14px;
          border-top: 1px solid rgba(255,255,255,.22);
          text-align: left;
        }
        .mine-split .k { font-size: 12px; color: rgba(255,255,255,.75); }
        .mine-split .v { margin-top: 4px; font-size: 20px; font-weight: 600; letter-spacing: 0.02em; }
        .mine-split .v.out { color: #ffd0c8; }
        .mine-actions {
          margin: 12px 16px 0;
          border-radius: 12px;
          overflow: hidden;
          background: var(--ledger-surface);
          box-shadow: 0 1px 4px rgba(31, 36, 48, 0.06);
        }
        .mine-row {
          display: flex;
          align-items: center;
          width: 100%;
          margin: 0;
          padding: 16px 14px;
          border: 0;
          border-bottom: 1px solid var(--ledger-line);
          background: transparent;
          text-align: left;
          color: inherit;
        }
        .mine-row:last-child { border-bottom: 0; }
        .mine-row__title { flex: 1; font-size: 15px; }
        .mine-row__arrow { color: #c8cdc6; font-size: 22px; line-height: 1; font-weight: 300; }
        .mine-row.danger .mine-row__title { color: #c2413a; }
        .mine-hidden-file { display: none; }
        .mine-sheet { padding: 8px 0 24px; }
        .mine-sheet-avatar {
          width: 72px;
          height: 72px;
          margin: 12px auto 4px;
          border-radius: 50%;
          background: #e7f3ef;
          color: #1f6f5b;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .mine-sheet-avatar svg { width: 32px; height: 32px; }
        .mine-sheet-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .mine-sheet-avatar-tip { text-align: center; color: #999; font-size: 12px; margin-bottom: 8px; padding: 0 16px; }
        .mine-field { display: flex; align-items: center; min-height: 48px; padding: 0 16px; gap: 12px; }
        .mine-field > span { width: 5.2em; flex: none; color: #323233; font-size: 15px; }
        .mine-sheet-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; padding: 0 16px 8px; }
      `}</style>
    </div>
  )
}
