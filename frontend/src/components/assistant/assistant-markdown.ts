/**
 * 助手 Markdown 安全渲染选项（对齐年报 markstream 约定）。
 */
import { defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { setCustomComponents } from 'markstream-vue'

export const ASSISTANT_CUSTOM_ID = 'pc-assistant'

export const ASSISTANT_RENDER_OPTIONS = {
  final: true,
  htmlPolicy: 'escape',
  typewriter: false
} as const

const AssistantImage = defineComponent({
  props: ['node'],
  inheritAttrs: false,
  setup() {
    return () => null
  }
})

const AssistantLink = defineComponent({
  props: ['node'],
  inheritAttrs: false,
  setup(props) {
    return () => h('span', String((props.node as { text?: string })?.text ?? ''))
  }
})

let registered = false

/** 注册助手专用安全覆盖组件 */
export const registerAssistantRender = (): void => {
  if (registered) return
  registered = true
  const mapping: Record<string, Component> = {
    image: AssistantImage,
    link: AssistantLink
  }
  setCustomComponents(ASSISTANT_CUSTOM_ID, mapping)
}
