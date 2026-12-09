/** 微信 jscode2session 响应里本服务会读取的字段 */
interface WxSession {
  errcode?: number
  errmsg?: string
  openid?: string
  unionid?: string
}

/**
 * 用小程序 wx.login 拿到的 code 换取 openid。
 * code 只能使用一次，session_key 不下发、不落库。
 * 日志只记 errcode / errmsg / 是否成功，不落 code、openid、secret。
 */
const code2session = async (code: string): Promise<[string | null, { openid: string; unionid: string } | null]> => {
  const appid = process.env.WX_APPID
  const secret = process.env.WX_SECRET
  if (!appid || !secret) {
    console.warn('[wx.code2session] 未配置 WX_APPID / WX_SECRET')
    return ['未配置微信小程序 WX_APPID / WX_SECRET', null]
  }
  if (!code) {
    console.warn('[wx.code2session] code 为空')
    return ['code不能为空', null]
  }

  const query = [
    `appid=${encodeURIComponent(appid)}`,
    `secret=${encodeURIComponent(secret)}`,
    `js_code=${encodeURIComponent(code)}`,
    'grant_type=authorization_code'
  ].join('&')
  // 请求微信时 URL 含 secret，仅用于 fetch，禁止把完整 URL 打进日志
  const url = `https://api.weixin.qq.com/sns/jscode2session?${query}`

  try {
    const resp = await fetch(url)
    const data = (await resp.json()) as WxSession
    if (!data || data.errcode) {
      console.warn('[wx.code2session] 微信换票失败', {
        httpStatus: resp.status,
        errcode: data?.errcode,
        errmsg: data?.errmsg || '微信登录失败',
        codeLen: code.length
      })
      return [data?.errmsg || '微信登录失败', null]
    }
    if (!data.openid) {
      console.warn('[wx.code2session] 微信未返回 openid', {
        httpStatus: resp.status,
        codeLen: code.length
      })
      return ['微信未返回 openid', null]
    }
    console.info('[wx.code2session] 换票成功', { codeLen: code.length })
    return [null, { openid: data.openid, unionid: data.unionid || '' }]
  } catch (err: unknown) {
    console.error('[wx.code2session] 请求微信接口异常', err instanceof Error ? err.message : err)
    return ['请求微信登录接口失败', null]
  }
}

export { code2session }
