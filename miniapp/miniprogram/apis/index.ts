import { getBaseURL } from '../config/env'
import { ensureLogin } from '../utils/auth'
import { request } from '../utils/request'
import { getUser, isExpired } from '../utils/storage'
import { showTip } from '../utils/tip'
import type { ApiBody } from '../utils/request'

const V = '/api/v1'

function authHeader() {
  const user = getUser()
  if (!user) return {}
  return {
    Authorization: `bearer ${user.accessToken}`
  }
}

export function getLoginConfig() {
  return request<{ publicKey: string }>({ url: `${V}/common/login_config`, auth: false, silent: true })
}

export function fetchCaptcha() {
  return request<{
    captchaId: string
    backgroundImage: string
    puzzleImage: string
    y: number
    width: number
    height: number
    puzzleSize: number
    expiresIn: number
  }>({ url: `${V}/common/captcha`, auth: false, silent: true })
}

export function wxBind(data: { bindTicket: string; username: string; password: string; captchaId: string; captchaX: number }) {
  return request({ url: `${V}/common/wxBind`, method: 'POST', data, auth: false, silent: true })
}

export function wxRegister(data: {
  bindTicket: string
  username: string
  password: string
  nickName?: string
  captchaId: string
  captchaX: number
}) {
  return request<{
    needBind?: boolean
    accessToken?: string
    refreshToken?: string
    expiresIn?: number
    userInfo?: Record<string, unknown>
    accountCreated?: boolean
    username?: string
  }>({ url: `${V}/common/wxRegister`, method: 'POST', data, auth: false, silent: true })
}

export function getBillList() {
  return request<any[]>({ url: `${V}/bill/list` })
}

export function createBill(name: string) {
  return request({ url: `${V}/bill`, method: 'POST', data: { name } })
}

export function editBill(id: string, name: string) {
  return request({ url: `${V}/bill`, method: 'PUT', data: { id, name } })
}

export function deleteBill(id: string) {
  return request({ url: `${V}/bill`, method: 'DELETE', data: { id } })
}

export function getBillDetail(id: string) {
  return request({ url: `${V}/bill`, data: { id } })
}

export function inviteBill(id: string) {
  return request<string>({ url: `${V}/bill/invite`, method: 'POST', data: { id }, silent: true })
}

export function joinBill(code: string) {
  return request({ url: `${V}/bill/join`, method: 'POST', data: { code }, silent: true })
}

export function getRecordList(data: any) {
  return request<{ total: number; datas: any[] }>({ url: `${V}/transaction/list`, method: 'POST', data })
}

export function addTransaction(data: any) {
  return request({ url: `${V}/transaction`, method: 'POST', data })
}

/** 读取客户端 IANA 时区，供一句话解析裁定日期 */
export function readClientTimeZone() {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return typeof timeZone === 'string' && timeZone ? timeZone : undefined
  } catch (e) {
    return undefined
  }
}

/** 一句话解析记账草稿。解析本身不写账 */
export function parseOne(data: { billId: string; text: string; timezone?: string }) {
  return request<{ items: any[] }>({
    url: `${V}/ai/parse-one`,
    method: 'POST',
    data,
    silent: true
  })
}

/** 把字符串写成 UTF-8 ArrayBuffer */
function encodeUtf8(text: string): ArrayBuffer {
  const bytes = [] as number[]
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i)
    if (code < 0x80) bytes.push(code)
    else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00)
        i += 1
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        )
        continue
      }
      bytes.push(0xef, 0xbf, 0xbd)
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    }
  }
  return new Uint8Array(bytes).buffer
}

function concatArrayBuffers(parts: ArrayBuffer[]): ArrayBuffer {
  let total = 0
  for (const p of parts) total += p.byteLength
  const out = new Uint8Array(total)
  let offset = 0
  for (const p of parts) {
    out.set(new Uint8Array(p), offset)
    offset += p.byteLength
  }
  return out.buffer
}

/**
 * 账单截图解析：一次请求提交 1～9 张图。
 * 因 wx.uploadFile 仅单文件，自建 multipart 后经 wx.request 提交。
 */
export async function parseImage(data: {
  billId: string
  filePaths: string[]
  timezone?: string
}): Promise<ApiBody<{ items: any[] }>> {
  if (isExpired()) {
    const status = await ensureLogin()
    if (status !== 'ok') {
      showTip('登录已失效')
      return { retCode: 401, message: '登录已失效', data: null as any }
    }
  }
  const paths = (data.filePaths || []).filter(Boolean).slice(0, 9)
  if (!paths.length) {
    return { retCode: 1, message: '请选择 1～9 张图片', data: null as any }
  }

  const boundary = `----billParse${Date.now()}`
  const fs = wx.getFileSystemManager()
  const parts: ArrayBuffer[] = []
  const pushText = (text: string) => {
    parts.push(encodeUtf8(text))
  }

  const appendField = (name: string, value: string) => {
    pushText(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`)
  }
  appendField('billId', data.billId)
  if (data.timezone) appendField('timezone', data.timezone)

  for (let i = 0; i < paths.length; i += 1) {
    const filePath = paths[i]
    let fileBuf: ArrayBuffer
    try {
      fileBuf = fs.readFileSync(filePath) as ArrayBuffer
    } catch (e) {
      showTip('读取图片失败')
      return { retCode: -1, message: '读取图片失败', data: null as any }
    }
    const lower = filePath.toLowerCase()
    const contentType = lower.endsWith('.png')
      ? 'image/png'
      : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg'
    const filename = `shot-${i}${lower.endsWith('.png') ? '.png' : lower.endsWith('.webp') ? '.webp' : '.jpg'}`
    pushText(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`
    )
    parts.push(fileBuf)
    pushText('\r\n')
  }
  pushText(`--${boundary}--\r\n`)

  const body = concatArrayBuffers(parts)
  const url = `${getBaseURL()}${V}/ai/parse-image`
  return new Promise((resolve) => {
    wx.request({
      url,
      method: 'POST',
      header: {
        ...authHeader(),
        'Content-Type': `multipart/form-data; boundary=${boundary}`
      },
      data: body,
      timeout: 5 * 60 * 1000,
      success: (res) => {
        let bodyRes: ApiBody<{ items: any[] }>
        try {
          bodyRes = typeof res.data === 'string' ? JSON.parse(res.data) : (res.data as any)
        } catch (e) {
          bodyRes = { retCode: -1, message: '解析失败', data: null as any }
        }
        if (!bodyRes || bodyRes.retCode == null) {
          bodyRes = { retCode: -1, message: '解析失败', data: null as any }
        }
        if (bodyRes.retCode !== 0) showTip(bodyRes.message || '解析失败')
        resolve(bodyRes)
      },
      fail: () => {
        showTip('网络异常')
        resolve({ retCode: -1, message: '网络异常', data: null as any })
      }
    })
  })
}

/** 上传一张记账照片，返回未挂接的照片 id */
export async function uploadTransactionImage(billId: string, filePath: string): Promise<ApiBody<{ id: string }>> {
  if (isExpired()) {
    const status = await ensureLogin()
    if (status !== 'ok') {
      showTip('登录已失效')
      return { retCode: 401, message: '登录已失效', data: null as any }
    }
  }
  const url = `${getBaseURL()}${V}/transaction/image`
  return new Promise((resolve) => {
    wx.uploadFile({
      url,
      filePath,
      name: 'file',
      formData: { billId },
      header: authHeader(),
      success: (res) => {
        let body: ApiBody<{ id: string }>
        try {
          body = typeof res.data === 'string' ? JSON.parse(res.data) : (res.data as any)
        } catch (e) {
          body = { retCode: -1, message: '照片没有保存成功', data: null as any }
        }
        if (!body || body.retCode == null) {
          body = { retCode: -1, message: '照片没有保存成功', data: null as any }
        }
        if (body.retCode !== 0) showTip(body.message || '照片没有保存成功')
        resolve(body)
      },
      fail: () => {
        showTip('网络异常')
        resolve({ retCode: -1, message: '网络异常', data: null as any })
      }
    })
  })
}

export function editTransaction(data: any) {
  return request({ url: `${V}/transaction`, method: 'PUT', data })
}

export function deleteTransaction(id: string) {
  return request({ url: `${V}/transaction`, method: 'DELETE', data: { id } })
}

export function getBudget(billId: string, year: number) {
  return request({ url: `${V}/budget/list`, data: { billId, date: year }, silent: true })
}

export function budgetAdd(data: { billId: string; date: number; costTypeId: string; money: number }) {
  return request({ url: `${V}/budget`, method: 'POST', data, silent: true })
}

export function budgetEdit(data: { id: string; billId: string; date: number; money: number }) {
  return request({ url: `${V}/budget`, method: 'PUT', data, silent: true })
}

export function budgetDelete(params: { id: string; billId: string; date: number }) {
  return request({ url: `${V}/budget`, method: 'DELETE', data: params, silent: true })
}

export function getPlanList(billId: string) {
  return request<{ count: number; details: any[] }>({
    url: `${V}/plan/list`,
    data: { billId },
    silent: true
  })
}

export function planAdd(data: { billId: string; title: string; context: string; priority: number }) {
  return request({ url: `${V}/plan`, method: 'POST', data, silent: true })
}

export function planEdit(data: {
  id: string
  billId: string
  title: string
  context: string
  priority: number
}) {
  return request({ url: `${V}/plan`, method: 'PUT', data, silent: true })
}

export function planDelete(params: { id: string; billId: string }) {
  return request({ url: `${V}/plan`, method: 'DELETE', data: params, silent: true })
}

export function getMonthCost(billId: string) {
  return request<{ totalCost: number }>({ url: `${V}/transaction/currentMonthCost`, data: { billId }, silent: true })
}

export function getMobileOverview(billId: string, beginDate: string, endDate: string, cumulativeIncome?: boolean) {
  return request({
    url: `${V}/overview/mobile`,
    data: {
      billId,
      beginDate,
      endDate,
      ...(cumulativeIncome ? { cumulativeIncome: 'true' } : {})
    },
    silent: true
  })
}

export function getCategoryRecords(data: {
  billId: string
  beginDate: string
  endDate: string
  costTypeId: string
  memberId?: string
}) {
  return request({ url: `${V}/overview/records`, data, silent: true })
}

export function getBalance(billId: string, beginDate: number, endDate: number) {
  return request<{ totalCost: number; totalIncomes: number; investCost: number }>({
    url: `${V}/overview/balance`,
    data: { billId, beginDate, endDate },
    silent: true
  })
}


export function updateProfile(nickName: string) {
  return request({ url: `${V}/common/profile`, method: 'PUT', data: { nickName } })
}

export function changePassword(oldPassword: string, newPassword: string) {
  return request({ url: `${V}/common/password`, method: 'PUT', data: { oldPassword, newPassword } })
}

/** 上传头像，返回富化用户信息 */
export async function uploadAvatar(filePath: string): Promise<ApiBody<any>> {
  if (isExpired()) {
    const status = await ensureLogin()
    if (status !== 'ok') {
      showTip('登录已失效')
      return { retCode: 401, message: '登录已失效', data: null as any }
    }
  }
  const url = `${getBaseURL()}${V}/common/avatar`
  return new Promise((resolve) => {
    wx.uploadFile({
      url,
      filePath,
      name: 'file',
      header: authHeader(),
      success: (res) => {
        let body: ApiBody<any>
        try {
          body = typeof res.data === 'string' ? JSON.parse(res.data) : (res.data as any)
        } catch (e) {
          body = { retCode: -1, message: '头像没有保存成功', data: null as any }
        }
        if (!body || body.retCode == null) {
          body = { retCode: -1, message: '头像没有保存成功', data: null as any }
        }
        if (body.retCode !== 0) showTip(body.message || '头像没有保存成功')
        resolve(body)
      },
      fail: () => {
        showTip('网络异常')
        resolve({ retCode: -1, message: '网络异常', data: null as any })
      }
    })
  })
}

export function quitBill(billId: string, userId: string) {
  return request({ url: `${V}/bill/quit`, method: 'POST', data: { id: billId, userId } })
}

const A = `${V}/asset`

export function getAssetMembers(billId: string) {
  return request<any[]>({ url: `${A}/members`, data: { billId } })
}

export function getAssetListStats(billId: string, memberId?: string) {
  return request<any>({ url: `${A}/list-stats`, data: { billId, memberId: memberId || '' } })
}

export function getAssetOverview(billId: string, memberId?: string, asOf?: string) {
  return request<any>({ url: `${A}/overview`, data: { billId, memberId: memberId || '', asOf: asOf || '' } })
}

export function addAssetMember(billId: string, name: string) {
  return request({ url: `${A}/member`, method: 'POST', data: { billId, name } })
}

export function editAssetMember(id: string, name: string) {
  return request({ url: `${A}/member`, method: 'PUT', data: { id, name } })
}

export function hideAssetMember(id: string) {
  return request({ url: `${A}/member`, method: 'DELETE', data: { id } })
}

export function saveAsset(data: Record<string, unknown>, editing: boolean) {
  return request({ url: A, method: editing ? 'PUT' : 'POST', data })
}

export function deleteAsset(id: string) {
  return request({ url: A, method: 'DELETE', data: { id } })
}

export function getAssetRecords(assetId: string, page: number) {
  return request<any>({ url: `${A}/records`, data: { assetId, page, pageSize: 10 } })
}

export function saveAssetRecord(data: Record<string, unknown>, editing: boolean) {
  return request({ url: `${A}/record`, method: editing ? 'PUT' : 'POST', data })
}

export function deleteAssetRecord(id: string) {
  return request({ url: `${A}/record`, method: 'DELETE', data: { id } })
}

export function getAssetRate(billId: string) {
  return request<any>({ url: `${A}/exchange-rate`, data: { billId } })
}

export function saveAssetRate(billId: string, hkdRate: string, usdRate: string) {
  return request({ url: `${A}/exchange-rate`, method: 'PUT', data: { billId, hkdRate, usdRate } })
}

export function getFourMoney(billId: string, memberId?: string) {
  return request<any>({ url: `${A}/four-money`, data: { billId, memberId: memberId || '' } })
}

export function getMonthlyReport(billId: string, year: number, memberId?: string) {
  return request<any>({ url: `${A}/monthly-report`, data: { billId, year, memberId: memberId || '' } })
}

export function getAssetTrend(data: Record<string, unknown>) {
  return request<any>({ url: `${A}/trend`, data })
}

export function getAssetLedger(billId: string, year: number, memberId?: string) {
  return request<any>({ url: `${A}/ledger`, method: 'POST', data: { billId, year, memberId: memberId || undefined } })
}

export function getRetirePlan(data: Record<string, unknown>) {
  const query: Record<string, string | number> = {}
  Object.keys(data).forEach((key) => {
    const value = data[key]
    if (value === undefined || value === null || value === '') return
    query[key] = value as string | number
  })
  return request<any>({ url: `${A}/retire-plan`, data: query })
}

export function saveRetirePlan(data: Record<string, unknown>) {
  return request({ url: `${A}/retire-plan`, method: 'PUT', data })
}
