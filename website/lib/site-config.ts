import { normalizeSiteUrl } from './site-identity'

/** 依次读取环境变量，空字符串视为未配置 */
function readEnv(...keys: string[]): string {
  for (const key of keys) {
    const value = process.env[key]
    if (value != null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

export interface SiteConfig {
  siteUrl: string
  icpNumber: string
  policeNumber: string
  contactEmail: string
}

/**
 * 读取站点根 URL、备案号与联系邮箱。
 * 兼容现网 `NUXT_PUBLIC_*` 与 Next 常用的 `NEXT_PUBLIC_*` 别名。
 */
export function getSiteConfig(): SiteConfig {
  return {
    siteUrl: normalizeSiteUrl(
      readEnv('NEXT_PUBLIC_SITE_URL', 'NUXT_PUBLIC_SITE_URL') || 'http://localhost:3000',
    ),
    icpNumber: readEnv('NEXT_PUBLIC_ICP_NUMBER', 'NUXT_PUBLIC_ICP_NUMBER'),
    policeNumber: readEnv('NEXT_PUBLIC_POLICE_NUMBER', 'NUXT_PUBLIC_POLICE_NUMBER'),
    contactEmail: readEnv('NEXT_PUBLIC_CONTACT_EMAIL', 'NUXT_PUBLIC_CONTACT_EMAIL'),
  }
}
