/**
 * 年度文字 markstream 渲染：方向色标签、图片为空、链接不可点。
 */
import MarkdownRender, { setCustomComponents, type CustomComponentMap } from 'markstream-react'

export { MarkdownRender }

export const NARRATIVE_CUSTOM_ID = 'annual-narrative'

export const NARRATIVE_RENDER_OPTIONS = {
  final: true,
  htmlPolicy: 'escape' as const,
  typewriter: false,
  customHtmlTags: ['expense', 'income'] as const,
}

function ExpenseTone({ node }: { node?: { content?: string; text?: string } }) {
  return <span className="narrative-expense">{String(node?.content ?? node?.text ?? '')}</span>
}

function IncomeTone({ node }: { node?: { content?: string; text?: string } }) {
  return <span className="narrative-income">{String(node?.content ?? node?.text ?? '')}</span>
}

function NarrativeImage() {
  return null
}

function NarrativeLink({ node }: { node?: { text?: string } }) {
  return <span>{String(node?.text ?? '')}</span>
}

setCustomComponents(NARRATIVE_CUSTOM_ID, {
  expense: ExpenseTone,
  income: IncomeTone,
  image: NarrativeImage,
  link: NarrativeLink,
} as CustomComponentMap)

/** 把成对的 mark 标签换成 ==，走内置高亮 */
export function normalizeNarrativeMarks(text: string) {
  return text.replace(/<mark>([^<\n]*?)<\/mark>/g, '==$1==')
}
