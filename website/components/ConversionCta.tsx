'use client'

import { useEffect, useState } from 'react'
import { getAppEntryHref, type WebsiteLocale } from '@/lib/i18n'
import { MOBILE_ENTRY_PATH, PC_LOGIN_PATH } from '@/lib/navigation'

const HINT_KEY = 'website-cta-login-attempt'

interface ConversionCtaProps {
  href?: string
  label?: string
  variant?: 'primary' | 'secondary' | 'ghost'
  locale?: WebsiteLocale
  /** 错误回流等场景：直接展示软提示 */
  softHint?: boolean
}

export function ConversionCta({
  href,
  label,
  variant = 'primary',
  locale = 'zh-CN',
  softHint = false,
}: ConversionCtaProps) {
  const isEn = locale === 'en-US'
  const resolvedLabel = label ?? (isEn ? 'Get Started' : '立即开始')
  const rawHref = href ?? PC_LOGIN_PATH
  const resolvedHref =
    rawHref === PC_LOGIN_PATH || rawHref === MOBILE_ENTRY_PATH
      ? getAppEntryHref(rawHref, locale)
      : rawHref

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
      <a className={`cta cta--${variant}`} href={resolvedHref} rel="noopener" onClick={markAttempt}>
        {resolvedLabel}
      </a>
      {showHint ? (
        <p className="cta-hint" role="status">
          {isEn
            ? 'If the login page cannot be reached right now, try again shortly or continue browsing.'
            : '若暂时打不开登录页，可稍后重试，或先继续浏览官网。'}
          {returnedHint && !softHint ? (
            <button
              type="button"
              className="cta-hint__dismiss"
              onClick={() => setReturnedHint(false)}
            >
              {isEn ? 'Got it' : '知道了'}
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
