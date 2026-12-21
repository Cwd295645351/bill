import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Input, List, NavBar, Toast } from 'antd-mobile'
import { useJoinBillMutation } from '@/queries/bills'

/** 把后端原文映射成邀请码页面的提示，与 Vue mapJoinError 一致。 */
function mapJoinError(raw: string): string {
  const text = (raw || '').trim()
  if (!text) return '加入失败'
  if (text.includes('失效')) return '邀请码已失效，请让对方重新分享'
  if (text.includes('密钥') || text.includes('不正确') || text.includes('无效') || text.includes('不存在')) {
    return '邀请码不正确'
  }
  return text
}

export default function JoinView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const joinMut = useJoinBillMutation()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [joined, setJoined] = useState(false)
  const autoTried = useRef(false)

  function goBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate('/mine', { replace: true })
  }

  async function doJoin(raw?: string) {
    const value = (raw ?? code).trim()
    if (!value) {
      Toast.show({ content: '邀请码不能为空' })
      return
    }
    // 电脑端 / 小程序分享码均为 128 位英文数字
    if (!/^[A-Za-z0-9]{128}$/.test(value)) {
      const mapped = mapJoinError('邀请码不正确')
      setMessage(mapped)
      Toast.show({ content: mapped })
      return
    }
    setMessage('')
    try {
      const res = await joinMut.mutateAsync(value)
      if (res.retCode === 0) {
        setJoined(true)
        setMessage('已加入账本')
        Toast.show({ content: '已加入账本' })
        navigate('/bills', { replace: true })
        return
      }
      const mapped = mapJoinError(res.message || '加入失败')
      setMessage(mapped)
      Toast.show({ content: mapped })
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string }
      const rawMsg = anyErr?.response?.data?.message || anyErr?.message || '加入失败'
      const mapped = mapJoinError(String(rawMsg))
      setMessage(mapped)
      Toast.show({ content: mapped })
    }
  }

  useEffect(() => {
    const qCode = searchParams.get('code')
    const qName = searchParams.get('name')
    let nextCode = ''
    if (qName) {
      try {
        setName(decodeURIComponent(qName))
      } catch {
        setName(qName)
      }
    }
    if (qCode) {
      try {
        nextCode = decodeURIComponent(qCode)
      } catch {
        nextCode = qCode
      }
      setCode(nextCode)
    }
    if (nextCode && !autoTried.current) {
      autoTried.current = true
      void doJoin(nextCode)
    }
    // 仅进页时按链接参数自动加入一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="page">
      <NavBar onBack={goBack}>加入账本</NavBar>
      <div className="page-pad">
        <List>
          <List.Item prefix="邀请码">
            <Input value={code} placeholder="请输入邀请码" clearable maxLength={128} onChange={setCode} />
          </List.Item>
          {name ? (
            <List.Item prefix="账本">
              <Input value={name} readOnly />
            </List.Item>
          ) : null}
        </List>
        <div className="join-actions">
          <Button block shape="rounded" color="primary" loading={joinMut.isPending} onClick={() => void doJoin()}>
            加入
          </Button>
        </div>
        {message ? <p className={`join-msg${joined ? ' ok' : ''}`}>{message}</p> : null}
        {joined ? (
          <Button block shape="rounded" fill="outline" color="primary" className="join-mt" onClick={() => navigate('/bills', { replace: true })}>
            查看账本
          </Button>
        ) : null}
      </div>
      <style>{`
        .join-actions { margin-top: 24px; }
        .join-msg { margin-top: 16px; text-align: center; color: #c2413a; font-size: 14px; }
        .join-msg.ok { color: #1f7a4d; }
        .join-mt { margin-top: 12px; }
      `}</style>
    </div>
  )
}
