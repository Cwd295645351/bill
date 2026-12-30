import { remark } from 'remark'
import remarkGfm from 'remark-gfm'
import remarkHtml from 'remark-html'
import { localizePath, type WebsiteLocale } from './i18n'

/** 将英文文章渲染后的站内相对链接自动补齐 /en 前缀与尾斜杠；外链、锚点、/pc/、/mobile/、/api/ 保持原样 */
function rewriteEnglishLinks(html: string): string {
  return html.replace(/href="([^"]+)"/g, (match, rawHref: string) => {
    if (!rawHref.startsWith('/') || rawHref.startsWith('//')) {
      return match
    }
    const localized = localizePath(rawHref, 'en-US')
    return `href="${localized}"`
  })
}

/** 用 remark + GFM 渲染帮助正文，保留标题层级与表格 */
export async function renderMarkdown(
  source: string,
  locale: WebsiteLocale = 'zh-CN',
): Promise<string> {
  const file = await remark().use(remarkGfm).use(remarkHtml, { sanitize: false }).process(source)
  const html = String(file)
  return locale === 'en-US' ? rewriteEnglishLinks(html) : html
}
