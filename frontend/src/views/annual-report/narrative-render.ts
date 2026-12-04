import { defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { setCustomComponents } from 'markstream-vue'

/**
 * 年度文字渲染的专属 custom-id。
 * 只在这一 id 下注册覆盖组件，不影响页面上其他 MarkdownRender 的渲染。
 */
export const NARRATIVE_CUSTOM_ID = 'annual-narrative'

/**
 * MarkdownRender 的固定参数。
 * final 表示整段已完整；escape 让 HTML 一律按文字显示；关闭打字机效果。
 */
export const NARRATIVE_RENDER_OPTIONS = {
  final: true,
  htmlPolicy: 'escape',
  typewriter: false
} as const

/**
 * 支出色与收入色标签的覆盖组件。
 * 输出带主题色类名的 span，文字取自节点的 content，不使用 v-html。
 * @param className 类名，颜色由年度文字区域的样式决定
 * @returns Vue 组件
 */
const createToneComponent = (className: string) =>
  defineComponent({
    props: ['node'],
    inheritAttrs: false,
    setup(props) {
      return () => h('span', { class: className }, String((props.node as { content?: string })?.content ?? ''))
    }
  })

/** 图片覆盖组件：不输出任何内容，避免向第三方地址发起请求 */
const NarrativeImage = defineComponent({
  props: ['node'],
  inheritAttrs: false,
  setup() {
    return () => null
  }
})

/** 链接覆盖组件：只输出链接文字，不可点击，不跳转 */
const NarrativeLink = defineComponent({
  props: ['node'],
  inheritAttrs: false,
  setup(props) {
    return () => h('span', String((props.node as { text?: string })?.text ?? ''))
  }
})

/** 注册只执行一次，避免重复注册覆盖组件 */
let registered = false

/**
 * 在年度文字的专属 custom-id 下注册覆盖组件。
 * 注册 expense、income 为颜色标签，image 输出空，link 只输出文字。
 */
export const registerNarrativeRender = (): void => {
  if (registered) return
  registered = true
  const mapping: Record<string, Component> = {
    expense: createToneComponent('narrative-expense'),
    income: createToneComponent('narrative-income'),
    image: NarrativeImage,
    link: NarrativeLink
  }
  setCustomComponents(NARRATIVE_CUSTOM_ID, mapping)
}

/**
 * 把成对的 <mark>…</mark> 换成 ==…==。
 * 两种高亮写法都走 markstream 内置的 HighlightNode，页面看到的效果一致。
 * @param text 年度文字原文
 * @returns 替换后的文字
 */
export const normalizeNarrativeMarks = (text: string): string => text.replace(/<mark>([^<\n]*?)<\/mark>/g, '==$1==')
