import { getAppEntryHref, localizePath, type WebsiteLocale } from './i18n'

/** 导航项与转化入口配置 */

export type NavPosition = '顶部' | '底部'

export interface NavigationItem {
  id: string
  label: string
  targetPath: string
  position: NavPosition
  order: number
  visible: boolean
  /** 外链（如业务系统登录、移动端入口） */
  external?: boolean
  /** 是否为主行动按钮 */
  primary?: boolean
}

export interface ConversionEntry {
  id: string
  label: string
  sourcePageType: string
  targetSystem: '现有业务系统'
  targetPath: '/pc/login' | '/mobile/'
}

/** 业务系统登录入口（统一） */
export const PC_LOGIN_PATH = '/pc/login' as const

/** 移动端 H5 入口（统一） */
export const MOBILE_ENTRY_PATH = '/mobile/' as const

const EN_NAV_LABELS: Record<string, string> = {
  'nav-home': 'Home',
  'nav-features': 'Features',
  'nav-scenarios': 'Scenarios',
  'nav-help': 'Help Center',
  'nav-about': 'About',
  'nav-mobile': 'Mobile Web',
  'nav-login': 'Log In',
  'nav-start': 'Get Started',
  'footer-privacy': 'Privacy Policy',
  'footer-terms': 'Terms of Service',
  'footer-help': 'Help Center',
  'footer-about': 'About',
  'footer-mobile': 'Mobile Web',
}

export const navigationItems: NavigationItem[] = [
  { id: 'nav-home', label: '首页', targetPath: '/', position: '顶部', order: 1, visible: true },
  { id: 'nav-features', label: '功能', targetPath: '/features', position: '顶部', order: 2, visible: true },
  { id: 'nav-scenarios', label: '场景', targetPath: '/scenarios', position: '顶部', order: 3, visible: true },
  { id: 'nav-help', label: '帮助中心', targetPath: '/help', position: '顶部', order: 4, visible: true },
  { id: 'nav-about', label: '关于', targetPath: '/about', position: '顶部', order: 5, visible: true },
  {
    id: 'nav-mobile',
    label: '手机版',
    targetPath: MOBILE_ENTRY_PATH,
    position: '顶部',
    order: 6,
    visible: true,
    external: true,
  },
  {
    id: 'nav-login',
    label: '登录',
    targetPath: PC_LOGIN_PATH,
    position: '顶部',
    order: 7,
    visible: true,
    external: true,
  },
  {
    id: 'nav-start',
    label: '立即开始',
    targetPath: PC_LOGIN_PATH,
    position: '顶部',
    order: 8,
    visible: true,
    external: true,
    primary: true,
  },
  {
    id: 'footer-privacy',
    label: '隐私政策',
    targetPath: '/privacy',
    position: '底部',
    order: 1,
    visible: true,
  },
  {
    id: 'footer-terms',
    label: '用户协议',
    targetPath: '/terms',
    position: '底部',
    order: 2,
    visible: true,
  },
  {
    id: 'footer-help',
    label: '帮助中心',
    targetPath: '/help',
    position: '底部',
    order: 3,
    visible: true,
  },
  {
    id: 'footer-about',
    label: '关于',
    targetPath: '/about',
    position: '底部',
    order: 4,
    visible: true,
  },
  {
    id: 'footer-mobile',
    label: '手机版',
    targetPath: MOBILE_ENTRY_PATH,
    position: '底部',
    order: 5,
    visible: true,
    external: true,
  },
]

export const conversionEntries: ConversionEntry[] = [
  {
    id: 'cta-start',
    label: '立即开始',
    sourcePageType: '首页',
    targetSystem: '现有业务系统',
    targetPath: PC_LOGIN_PATH,
  },
  {
    id: 'cta-login',
    label: '登录',
    sourcePageType: '首页',
    targetSystem: '现有业务系统',
    targetPath: PC_LOGIN_PATH,
  },
  {
    id: 'cta-mobile',
    label: '手机版',
    sourcePageType: '首页',
    targetSystem: '现有业务系统',
    targetPath: MOBILE_ENTRY_PATH,
  },
  {
    id: 'cta-enter-product',
    label: '进入产品',
    sourcePageType: '文章',
    targetSystem: '现有业务系统',
    targetPath: PC_LOGIN_PATH,
  },
]

function localizeNavItem(item: NavigationItem, locale: WebsiteLocale): NavigationItem {
  if (locale === 'zh-CN') return item
  const targetPath =
    item.targetPath === PC_LOGIN_PATH || item.targetPath === MOBILE_ENTRY_PATH
      ? getAppEntryHref(item.targetPath, locale)
      : localizePath(item.targetPath, locale)
  return {
    ...item,
    label: EN_NAV_LABELS[item.id] ?? item.label,
    targetPath,
  }
}

export function getTopNavItems(locale: WebsiteLocale = 'zh-CN'): NavigationItem[] {
  return navigationItems
    .filter((item) => item.position === '顶部' && item.visible)
    .sort((a, b) => a.order - b.order)
    .map((item) => localizeNavItem(item, locale))
}

export function getFooterNavItems(locale: WebsiteLocale = 'zh-CN'): NavigationItem[] {
  return navigationItems
    .filter((item) => item.position === '底部' && item.visible)
    .sort((a, b) => a.order - b.order)
    .map((item) => localizeNavItem(item, locale))
}

export function getConversionEntry(id: string): ConversionEntry | undefined {
  return conversionEntries.find((entry) => entry.id === id)
}
