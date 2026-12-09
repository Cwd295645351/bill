import { getBaseURL } from '../config/env'
import { http } from './http'
import {
  clearBindTicket,
  clearManualLogout,
  getBindTicket,
  getManualLogout,
  getUser,
  isExpired,
  saveSession,
  setBindTicket
} from './storage'

export { getManualLogout } from './storage'

export type LoginStatus = 'ok' | 'bind' | 'fail'

export interface LoginOutcome {
  status: LoginStatus
  message?: string
}

const TABS = ['/pages/bills/index', '/pages/record-add/index', '/pages/mine/index']
const TAB_ROUTES = ['pages/bills/index', 'pages/record-add/index', 'pages/mine/index']

let pending: Promise<LoginOutcome> | null = null

/** 并发的 401 和启动登录合并成一次 wx.login */
export function ensureLogin(): Promise<LoginStatus> {
  return ensureLoginDetail().then((ret) => ret.status)
}

export function ensureLoginDetail(): Promise<LoginOutcome> {
  if (getManualLogout()) {
    return Promise.resolve({ status: 'fail', message: '已退出登录，请重新登录' })
  }
  if (pending) return pending
  pending = loginWithCode().finally(() => {
    pending = null
  })
  return pending
}

/**
 * 静默尝试登录，不跳转。
 * 首页游客浏览用：已绑定则 ok，未绑定只存 bindTicket，不打断浏览。
 */
export async function trySilentLogin(): Promise<LoginStatus> {
  if (getManualLogout()) return 'fail'
  if (getUser() && !isExpired()) return 'ok'
  const ret = await ensureLoginDetail()
  return ret.status
}

/**
 * 用户主动登录。会清掉主动退出标记；需绑定时跳转绑定页。
 * 若静默登录已拿到 bindTicket，直接进绑定，避免重复 wxLogin 失败。
 */
export async function startLogin(redirect?: string): Promise<LoginOutcome> {
  clearManualLogout()

  if (getUser() && !isExpired()) {
    return { status: 'ok' }
  }

  // 等静默登录结束，避免与首页 trySilentLogin 抢同一趟 / 复用失败结果时不重试
  if (pending) {
    const silent = await pending
    if (silent.status === 'ok') return silent
    if (silent.status === 'bind' || getBindTicket()) {
      goBind(redirect)
      return { status: 'bind' }
    }
  }

  if (getBindTicket()) {
    goBind(redirect)
    return { status: 'bind' }
  }

  const ret = await ensureLoginDetail()
  if (ret.status === 'bind') goBind(redirect)
  return ret
}

function loginWithCode(): Promise<LoginOutcome> {
  const baseURL = getBaseURL()
  if (!baseURL) {
    return Promise.resolve({
      status: 'fail',
      message: '未配置接口地址，请重新上传体验版'
    })
  }

  return new Promise((resolve) => {
    wx.login({
      success: (res) => {
        if (!res.code) {
          resolve({ status: 'fail', message: '微信未返回登录凭证' })
          return
        }
        http({ url: '/api/v1/common/wxLogin', method: 'POST', data: { code: res.code } })
          .then((resp) => {
            if (resp.statusCode < 200 || resp.statusCode >= 300) {
              resolve({
                status: 'fail',
                message: `登录接口异常(${resp.statusCode})`
              })
              return
            }
            const body = resp.data || {}
            if (body.retCode !== 0 || !body.data) {
              resolve({
                status: 'fail',
                message: body.message || '登录失败'
              })
              return
            }
            if (body.data.needBind) {
              if (!body.data.bindTicket) {
                resolve({ status: 'fail', message: '未返回绑定凭证' })
                return
              }
              setBindTicket(body.data.bindTicket)
              resolve({ status: 'bind' })
              return
            }
            saveSession(body.data)
            clearBindTicket()
            resolve({ status: 'ok' })
          })
          .catch((err: any) => {
            const msg =
              (err && (err.errMsg || err.message)) ||
              '网络异常，请检查合法域名与服务器'
            resolve({ status: 'fail', message: String(msg) })
          })
      },
      fail: (err) => {
        resolve({
          status: 'fail',
          message: (err && err.errMsg) || 'wx.login 调用失败'
        })
      }
    })
  })
}

function currentPageUrl() {
  const pages = getCurrentPages()
  const cur = pages[pages.length - 1] as any
  if (!cur) return '/pages/bills/index'
  const opts = cur.options || {}
  const qs = Object.keys(opts)
    .map((key) => `${key}=${encodeURIComponent(opts[key] || '')}`)
    .join('&')
  return `/${cur.route}${qs ? '?' + qs : ''}`
}

function goBind(redirect?: string) {
  const pages = getCurrentPages()
  const cur = pages[pages.length - 1]
  if (cur && cur.route === 'pages/bind/index') return
  const target = encodeURIComponent(redirect || currentPageUrl())
  wx.reLaunch({ url: `/pages/bind/index?redirect=${target}` })
}

/** 绑定成功或重新进入后的跳转。tab 页不能带 query */
export function openAfterLogin(redirect?: string) {
  const url = redirect || '/pages/bills/index'
  const path = url.split('?')[0]
  if (TABS.indexOf(path) >= 0) {
    wx.switchTab({ url: path })
  } else {
    wx.reLaunch({ url })
  }
}

/**
 * 业务页进入时保证已登录。
 * 不强制跳到门禁页；未绑定去绑定页；失败时子包页回账本，避免白屏。
 */
export async function guardPage(): Promise<boolean> {
  if (getManualLogout()) {
    leaveToBrowseHome()
    return false
  }
  if (getUser() && !isExpired()) return true

  const ret = await ensureLoginDetail()
  if (ret.status === 'ok') return true
  if (ret.status === 'bind') {
    goBind()
    return false
  }
  leaveToBrowseHome()
  return false
}

/** tab 页自己展示游客态；子包页回账本，避免空白 */
function leaveToBrowseHome() {
  const pages = getCurrentPages()
  const cur = pages[pages.length - 1]
  if (cur && TAB_ROUTES.indexOf(cur.route) >= 0) return
  wx.switchTab({ url: '/pages/bills/index' })
}
