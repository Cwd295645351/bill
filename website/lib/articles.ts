import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { localizePath, type WebsiteLocale } from './i18n'

export type ArticleStatus = '草稿' | '已发布'

export interface HelpArticle {
  slug: string
  path: string
  title: string
  summary: string
  category: string
  publishedAt: string
  updatedAt?: string
  status: ArticleStatus
  author?: string
  body: string
}

const HELP_ROOT = path.join(process.cwd(), 'content', 'help')

function getHelpDir(locale: WebsiteLocale): string {
  return path.join(HELP_ROOT, locale === 'en-US' ? 'en' : 'zh')
}

function asDateString(value: unknown): string {
  if (value instanceof Date) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const raw = String(value || '').trim()
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : raw
}

function parseArticle(dir: string, fileName: string, locale: WebsiteLocale): HelpArticle | null {
  if (!fileName.endsWith('.md')) return null
  const slug = fileName.replace(/\.md$/, '')
  const raw = fs.readFileSync(path.join(dir, fileName), 'utf8')
  const { data, content } = matter(raw)
  const rawStatus = String(data.status || '').trim().toLowerCase()
  const status: ArticleStatus =
    rawStatus === '已发布' || rawStatus === 'published' ? '已发布' : '草稿'
  return {
    slug,
    path: localizePath(`/help/${slug}`, locale),
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    category: String(data.category || ''),
    publishedAt: asDateString(data.publishedAt),
    updatedAt: data.updatedAt ? asDateString(data.updatedAt) : undefined,
    status,
    author: data.author ? String(data.author) : undefined,
    body: content.trim(),
  }
}

function readAllArticles(locale: WebsiteLocale): HelpArticle[] {
  const dir = getHelpDir(locale)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .map((fileName) => parseArticle(dir, fileName, locale))
    .filter((item): item is HelpArticle => item != null)
}

export function getPublishedArticles(locale: WebsiteLocale = 'zh-CN'): HelpArticle[] {
  return readAllArticles(locale)
    .filter((item) => item.status === '已发布')
    .filter((item) => item.title && item.summary && item.body && item.publishedAt && item.category)
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0))
}

export function getPublishedArticle(
  slug: string,
  locale: WebsiteLocale = 'zh-CN',
): HelpArticle | undefined {
  return getPublishedArticles(locale).find((item) => item.slug === slug)
}

export function getRelatedArticles(
  slug: string,
  limit = 3,
  locale: WebsiteLocale = 'zh-CN',
): HelpArticle[] {
  return getPublishedArticles(locale)
    .filter((item) => item.slug !== slug)
    .slice(0, limit)
}
