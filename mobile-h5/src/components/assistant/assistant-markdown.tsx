import i18n from '@/i18n'
/**
 * 移动端助手 Markdown 安全渲染（对齐电脑端 markstream 约定）。
 * 图片不输出，链接只出文字；HTML 一律按文字显示。
 */
import MarkdownRender, { setCustomComponents, type CustomComponentMap } from 'markstream-react'

const ASSISTANT_CUSTOM_ID = 'mobile-assistant'

const ASSISTANT_RENDER_OPTIONS = {
  final: true,
  htmlPolicy: 'escape' as const,
  typewriter: false,
}

function AssistantImage() {
  return null
}

function AssistantLink({ node }: { node?: { text?: string } }) {
  return <span>{String(node?.text ?? '')}</span>
}

/** 正文里的 mermaid 不作为图规格；图画不出时占位 */
function AssistantMermaid() {
  return <div className="assistant-chart-fallback">{i18n.t('assistant:chartUnavailable')}</div>
}

setCustomComponents(ASSISTANT_CUSTOM_ID, {
  image: AssistantImage,
  link: AssistantLink,
  mermaid: AssistantMermaid,
} as CustomComponentMap)

export function AssistantMarkdown({ content }: { content: string }) {
  return <MarkdownRender content={content} customId={ASSISTANT_CUSTOM_ID} {...ASSISTANT_RENDER_OPTIONS} />
}
