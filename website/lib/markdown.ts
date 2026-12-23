import { remark } from 'remark'
import remarkGfm from 'remark-gfm'
import remarkHtml from 'remark-html'

/** 用 remark + GFM 渲染帮助正文，保留标题层级与表格 */
export async function renderMarkdown(source: string): Promise<string> {
  const file = await remark().use(remarkGfm).use(remarkHtml, { sanitize: false }).process(source)
  return String(file)
}
