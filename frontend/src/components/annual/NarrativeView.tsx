import { MarkdownRender, NARRATIVE_CUSTOM_ID, NARRATIVE_RENDER_OPTIONS, normalizeNarrativeMarks } from './annual-markdown'

export function NarrativeView({ content }: { content: string }) {
  return (
    <div className="narrative">
      <MarkdownRender
        content={normalizeNarrativeMarks(content)}
        customId={NARRATIVE_CUSTOM_ID}
        {...NARRATIVE_RENDER_OPTIONS}
      />
    </div>
  )
}
