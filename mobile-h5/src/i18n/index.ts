import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import {
  applyDocumentLocale,
  getCurrentLocale,
  setCurrentLocale,
  subscribeLocale,
  type Locale,
} from './locale'

import zhCommon from './locales/zh-CN/common'
import zhAuth from './locales/zh-CN/auth'
import zhBill from './locales/zh-CN/bill'
import zhRecord from './locales/zh-CN/record'
import zhOverview from './locales/zh-CN/overview'
import zhBudget from './locales/zh-CN/budget'
import zhPlan from './locales/zh-CN/plan'
import zhAsset from './locales/zh-CN/asset'
import zhAssistant from './locales/zh-CN/assistant'
import zhMine from './locales/zh-CN/mine'

import enCommon from './locales/en-US/common'
import enAuth from './locales/en-US/auth'
import enBill from './locales/en-US/bill'
import enRecord from './locales/en-US/record'
import enOverview from './locales/en-US/overview'
import enBudget from './locales/en-US/budget'
import enPlan from './locales/en-US/plan'
import enAsset from './locales/en-US/asset'
import enAssistant from './locales/en-US/assistant'
import enMine from './locales/en-US/mine'

const resources = {
  'zh-CN': {
    common: zhCommon,
    auth: zhAuth,
    bill: zhBill,
    record: zhRecord,
    overview: zhOverview,
    budget: zhBudget,
    plan: zhPlan,
    asset: zhAsset,
    assistant: zhAssistant,
    mine: zhMine,
  },
  'en-US': {
    common: enCommon,
    auth: enAuth,
    bill: enBill,
    record: enRecord,
    overview: enOverview,
    budget: enBudget,
    plan: enPlan,
    asset: enAsset,
    assistant: enAssistant,
    mine: enMine,
  },
}

const initialLocale = getCurrentLocale()

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLocale,
  fallbackLng: 'zh-CN',
  defaultNS: 'common',
  ns: ['common', 'auth', 'bill', 'record', 'overview', 'budget', 'plan', 'asset', 'assistant', 'mine'],
  interpolation: {
    escapeValue: false,
  },
})

applyDocumentLocale(initialLocale)

subscribeLocale((next) => {
  if (i18n.language !== next) {
    void i18n.changeLanguage(next)
  }
})

export function changeLocale(next: Locale): void {
  setCurrentLocale(next, { persist: true })
  if (i18n.language !== next) {
    void i18n.changeLanguage(next)
  }
}

export { getCurrentLocale, subscribeLocale, type Locale } from './locale'
export { displayCatalogName, displayBelongName, displayCatalogText, displayCategoryName } from './preset-catalog'
export default i18n
