/** 访问日志里抹掉签名和一次性凭证，避免日志文件变成取图入口 */

const SENSITIVE = /([?&](?:sig|refreshToken|accessToken|code|bindTicket|password)=)[^&\s]*/gi

export function redactSensitiveUrl(url: string): string {
  return String(url || '').replace(SENSITIVE, '$1***')
}
