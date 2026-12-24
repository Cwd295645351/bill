import { normalizeSiteUrl } from './site-identity'

/** 读取环境变量，空字符串视为未配置 */
function readEnv(key: string): string {
  const value = process.env[key]
  if (value != null && String(value).trim() !== '') {
    return String(value).trim()
  }
  return ''
}

export interface SiteConfig {
  siteUrl: string
  icpNumber: string
  policeNumber: string
  contactEmail: string
}

/** 读取站点根 URL、备案号与联系邮箱。 */
export function getSiteConfig(): SiteConfig {
  return {
    siteUrl: normalizeSiteUrl(
      readEnv('NEXT_PUBLIC_SITE_URL') || 'http://localhost:3000',
    ),
    icpNumber: readEnv('NEXT_PUBLIC_ICP_NUMBER'),
    policeNumber: readEnv('NEXT_PUBLIC_POLICE_NUMBER'),
    contactEmail: readEnv('NEXT_PUBLIC_CONTACT_EMAIL'),
  }
}
