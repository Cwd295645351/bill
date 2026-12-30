import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/en'
import i18n from 'i18next'
import { useEffect, useState } from 'react'
import { initReactI18next } from 'react-i18next'
import { queryClient } from '@/queries/client'
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  type Locale,
  parseLocale,
  resolveInitialLocale,
  writeStoredLocale,
} from './locale'

import zhCommon from './locales/zh-CN/common'
import zhAuth from './locales/zh-CN/auth'
import zhBill from './locales/zh-CN/bill'
import zhRecord from './locales/zh-CN/record'
import zhOverview from './locales/zh-CN/overview'
import zhAnnual from './locales/zh-CN/annual'
import zhBudget from './locales/zh-CN/budget'
import zhPlan from './locales/zh-CN/plan'
import zhAsset from './locales/zh-CN/asset'
import zhAssistant from './locales/zh-CN/assistant'
import zhAdmin from './locales/zh-CN/admin'

import enCommon from './locales/en-US/common'
import enAuth from './locales/en-US/auth'
import enBill from './locales/en-US/bill'
import enRecord from './locales/en-US/record'
import enOverview from './locales/en-US/overview'
import enAnnual from './locales/en-US/annual'
import enBudget from './locales/en-US/budget'
import enPlan from './locales/en-US/plan'
import enAsset from './locales/en-US/asset'
import enAssistant from './locales/en-US/assistant'
import enAdmin from './locales/en-US/admin'

export const I18N_NAMESPACES = [
  'common',
  'auth',
  'bill',
  'record',
  'overview',
  'annual',
  'budget',
  'plan',
  'asset',
  'assistant',
  'admin',
] as const

const resources = {
  'zh-CN': {
    common: zhCommon,
    auth: zhAuth,
    bill: zhBill,
    record: zhRecord,
    overview: zhOverview,
    annual: zhAnnual,
    budget: zhBudget,
    plan: zhPlan,
    asset: zhAsset,
    assistant: zhAssistant,
    admin: zhAdmin,
  },
  'en-US': {
    common: enCommon,
    auth: enAuth,
    bill: enBill,
    record: enRecord,
    overview: enOverview,
    annual: enAnnual,
    budget: enBudget,
    plan: enPlan,
    asset: enAsset,
    assistant: enAssistant,
    admin: enAdmin,
  },
}

function applyDomAndDayjs(locale: Locale) {
  dayjs.locale(locale === 'en-US' ? 'en' : 'zh-cn')
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
    document.title = locale === 'en-US' ? 'PayNote' : '记亿由薪'
  }
}

const initialLocale = resolveInitialLocale()

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLocale,
  fallbackLng: DEFAULT_LOCALE,
  defaultNS: 'common',
  ns: [...I18N_NAMESPACES],
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})

applyDomAndDayjs(initialLocale)

export function getLocale(): Locale {
  return parseLocale(i18n.language) ?? DEFAULT_LOCALE
}

export function setLocale(next: Locale, options?: { persist?: boolean; refreshQueries?: boolean }) {
  const persist = options?.persist ?? true
  const refreshQueries = options?.refreshQueries ?? true
  if (persist) writeStoredLocale(next)
  applyDomAndDayjs(next)
  if (i18n.language !== next) {
    void i18n.changeLanguage(next)
    if (refreshQueries) {
      void queryClient.invalidateQueries()
    }
  }
}

export function toggleLocale() {
  setLocale(getLocale() === 'en-US' ? 'zh-CN' : 'en-US')
}

export function useLocale(): Locale {
  const [locale, setLoc] = useState<Locale>(() => getLocale())
  useEffect(() => {
    const handler = (lng: string) => {
      const parsed = parseLocale(lng) ?? DEFAULT_LOCALE
      setLoc(parsed)
    }
    i18n.on('languageChanged', handler)
    return () => {
      i18n.off('languageChanged', handler)
    }
  }, [])
  return locale
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== LOCALE_STORAGE_KEY) return
    const next = parseLocale(e.newValue)
    if (next && next !== getLocale()) {
      setLocale(next, { persist: false, refreshQueries: true })
    }
  })
}

export { type Locale, numberLocaleOf } from './locale'
export default i18n
