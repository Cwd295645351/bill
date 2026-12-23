import { request } from './http'

export type CaptchaChallenge = {
  captchaId: string
  backgroundImage: string
  puzzleImage: string
  y: number
  width: number
  height: number
  puzzleSize: number
  expiresIn: number
}

export function fetchCaptcha() {
  return request<CaptchaChallenge>({ url: 'common/captcha', method: 'GET', silent: true })
}

export function getLoginConfig() {
  return request<{ publicKey: string }>({ url: 'common/login_config', method: 'GET', silent: true })
}

export function login(data: { username: string; password: string; captchaId: string; captchaX: number }) {
  return request<{
    accessToken: string
    refreshToken: string
    expiresIn: number
    userInfo: Record<string, unknown>
  }>({ url: 'common/login', method: 'POST', data, silent: true })
}

export function register(data: {
  username: string
  password: string
  nickName?: string
  captchaId: string
  captchaX: number
}) {
  return request({ url: 'common/register', method: 'POST', data, silent: true })
}

export function logout() {
  return request({ url: 'common/logout', method: 'POST', silent: true })
}

export function updateProfile(nickName: string) {
  return request({ url: 'common/profile', method: 'PUT', data: { nickName } })
}

export function changePassword(oldPassword: string, newPassword: string) {
  return request<{ requireRelogin: boolean }>({
    url: 'common/password',
    method: 'PUT',
    data: { oldPassword, newPassword },
  })
}

export function uploadAvatar(file: File) {
  const form = new FormData()
  form.append('file', file)
  return request({ url: 'common/avatar', method: 'POST', data: form })
}

export function joinBill(code: string) {
  return request({ url: 'bill/join', method: 'POST', data: { code } })
}

export function getBillInfo(id: string) {
  return request({ url: 'bill', method: 'GET', params: { id } })
}
