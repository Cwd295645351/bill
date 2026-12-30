import i18n from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Input, List, NavBar, Toast } from 'antd-mobile'
import { useJoinBillMutation } from '@/queries/bills'

/** 把后端原文映射成邀请码页面的提示，与 Vue mapJoinError 一致。 */
function mapJoinError(raw: string): string {
  const text = (raw || '').trim()
  if (!text) return i18n.t('bill:join.failed')
  if (text.includes('失效') || /expired/i.test(text)) return i18n.t('bill:join.expired')
  if (text.includes('密钥') || text.includes('不正确') || text.includes('无效') || text.includes('不存在') || /invalid|incorrect|not found/i.test(text)) {
    return i18n.t('bill:join.invalid')
  }
  return text
}

export default function JoinView() {
  const { t } = useTranslation('bill')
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
      Toast.show({ content: t('join.emptyCode') })
      return
    }
    // 电脑端 / 小程序分享码均为 128 位英文数字
    if (!/^[A-Za-z0-9]{128}$/.test(value)) {
      const mapped = t('join.invalid')
      setMessage(mapped)
      Toast.show({ content: mapped })
      return
    }
    setMessage('')
    try {
      const res = await joinMut.mutateAsync(value)
      if (res.retCode === 0) {
        setJoined(true)
        setMessage(t('join.joined'))
        Toast.show({ content: t('join.joined') })
        navigate('/bills', { replace: true })
        return
      }
      const mapped = mapJoinError(res.message || t('join.failed'))
      setMessage(mapped)
      Toast.show({ content: mapped })
    } catch (err: unknown) {
      const anyErr = err as { response?: { data?: { message?: string } }; message?: string }
      const rawMsg = anyErr?.response?.data?.message || anyErr?.message || t('join.failed')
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
      <NavBar onBack={goBack}>{t('join.title')}</NavBar>
      <div className="page-pad">
        <List>
          <List.Item prefix={t('join.codeLabel')}>
            <Input value={code} placeholder={t('join.codePlaceholder')} clearable maxLength={128} onChange={setCode} />
          </List.Item>
          {name ? (
            <List.Item prefix={t('join.billLabel')}>
              <Input value={name} readOnly />
            </List.Item>
          ) : null}
        </List>
        <div className="join-actions">
          <Button block shape="rounded" color="primary" loading={joinMut.isPending} onClick={() => void doJoin()}>
            {t('join.submit')}
          </Button>
        </div>
        {message ? <p className={`join-msg${joined ? ' ok' : ''}`}>{message}</p> : null}
        {joined ? (
          <Button block shape="rounded" fill="outline" color="primary" className="join-mt" onClick={() => navigate('/bills', { replace: true })}>
            {t('join.viewBills')}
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
