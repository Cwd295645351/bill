import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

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

const HELP_DIR = path.join(process.cwd(), 'content', 'help')

/** YAML 日期可能被解析成 Date，统一成 YYYY-MM-DD（按本地日历日，避免时区把日期提前一天） */
function asDateString(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const raw = String(value || '').trim()
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : raw
}

function parseArticle(fileName: string): HelpArticle | null {
  if (!fileName.endsWith('.md')) return null
  const slug = fileName.replace(/\.md$/, '')
  const raw = fs.readFileSync(path.join(HELP_DIR, fileName), 'utf8')
  const { data, content } = matter(raw)
  const status = data.status === '已发布' ? '已发布' : '草稿'
  return {
    slug,
    path: `/help/${slug}`,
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

function readAllArticles(): HelpArticle[] {
  if (!fs.existsSync(HELP_DIR)) return []
  return fs
    .readdirSync(HELP_DIR)
    .map(parseArticle)
    .filter((item): item is HelpArticle => item != null)
}

export function getPublishedArticles(): HelpArticle[] {
  return readAllArticles()
    .filter((item) => item.status === '已发布')
    .filter((item) => item.title && item.summary && item.body && item.publishedAt && item.category)
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0))
}

export function getPublishedArticle(slug: string): HelpArticle | undefined {
  return getPublishedArticles().find((item) => item.slug === slug)
}

export function getRelatedArticles(slug: string, limit = 3): HelpArticle[] {
  return getPublishedArticles()
    .filter((item) => item.slug !== slug)
    .slice(0, limit)
}
