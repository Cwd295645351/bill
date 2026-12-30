import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { localizePath, type WebsiteLocale } from '@/lib/i18n'

interface SiteLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string
  locale?: WebsiteLocale
  children?: ReactNode
  /** 兼容 next/link API；静态导出走整页跳转，预取无意义 */
  prefetch?: boolean | 'auto' | null
  replace?: boolean
  scroll?: boolean
}

/**
 * 与 next.config trailingSlash 对齐，避免站内链接多一次 301。
 * 外链、锚点、mailto 原样返回。
 */
export function toStaticHref(href: string): string {
  if (!href || href === '/') return '/'
  if (
    href.startsWith('#') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('http://') ||
    href.startsWith('https://') ||
    href.startsWith('//')
  ) {
    return href
  }

  const hashAt = href.indexOf('#')
  const queryAt = href.indexOf('?')
  const splitAt = [hashAt, queryAt].filter((index) => index >= 0).sort((a, b) => a - b)[0]
  const path = splitAt === undefined ? href : href.slice(0, splitAt)
  const suffix = splitAt === undefined ? '' : href.slice(splitAt)
  if (!path || path === '/') return `/${suffix.replace(/^\//, '')}`
  const withSlash = path.endsWith('/') ? path : `${path}/`
  return `${withSlash}${suffix}`
}

/**
 * 官网静态导出专用链接。
 * Next.js 16 的 Link 在 output: export 下会 preventDefault，
 * 预取又拿到 HTML 而非 RSC，点击后地址不变。营销站改走原生 <a> 整页跳转。
 */
export function SiteLink({
  href,
  locale,
  prefetch: _prefetch,
  replace: _replace,
  scroll: _scroll,
  children,
  ...rest
}: SiteLinkProps) {
  const resolved = locale ? localizePath(href, locale) : href
  return (
    <a href={toStaticHref(resolved)} {...rest}>
      {children}
    </a>
  )
}
