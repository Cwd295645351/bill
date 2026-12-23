'use client'

import { useEffect, useState } from 'react'
import { PC_LOGIN_PATH } from '@/lib/navigation'

const HINT_KEY = 'website-cta-login-attempt'

interface ConversionCtaProps {
  label?: string
  variant?: 'primary' | 'secondary' | 'ghost'
  /** 错误回流等场景：直接展示软提示 */
  softHint?: boolean
}

export function ConversionCta({
  label = '立即开始',
  variant = 'primary',
  softHint = false,
}: ConversionCtaProps) {
  const [returnedHint, setReturnedHint] = useState(false)
  const showHint = softHint || returnedHint

  function markAttempt() {
    try {
      sessionStorage.setItem(HINT_KEY, '1')
    } catch {
      // 忽略隐私模式等存储失败
    }
  }

  function maybeShowReturnedHint() {
    try {
      if (sessionStorage.getItem(HINT_KEY) === '1') {
        setReturnedHint(true)
        sessionStorage.removeItem(HINT_KEY)
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    maybeShowReturnedHint()
    window.addEventListener('pageshow', maybeShowReturnedHint)
    return () => window.removeEventListener('pageshow', maybeShowReturnedHint)
  }, [])

  return (
    <div className="cta-wrap">
      <a className={`cta cta--${variant}`} href={PC_LOGIN_PATH} rel="noopener" onClick={markAttempt}>
        {label}
      </a>
      {showHint ? (
        <p className="cta-hint" role="status">
          若暂时打不开登录页，可稍后重试，或先继续浏览官网。
          {returnedHint && !softHint ? (
            <button type="button" className="cta-hint__dismiss" onClick={() => setReturnedHint(false)}>
              知道了
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
