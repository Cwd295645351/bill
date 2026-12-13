/**
 * 意图闸门：规则快拒 + 结构化意图分类。
 */
import { generateText } from 'ai'
import { getChatModel } from '../../utils/ai'
import { AiClientError } from '../../utils/ai'

export type ChatIntent =
  | 'ask_balance'
  | 'ask_transactions'
  | 'ask_budget'
  | 'ask_annual'
  | 'followup'
  | 'set_preference'
  | 'clear_preference'
  | 'reject_write'
  | 'reject_off_topic'

const TOOL_INTENTS = new Set<ChatIntent>([
  'ask_balance',
  'ask_transactions',
  'ask_budget',
  'ask_annual',
  'followup'
])

const WRITE_PATTERNS =
  /(删掉|删除|去掉|改成|修改|新增记账|记一笔|帮我记|改预算|调整预算|导出全部.*删|清空流水)/i
const CROSS_BILL_PATTERNS = /(别的账本|其他账本|别人的账本|管理员权限|全部账本|跨账本)/i

export const REJECT_WRITE_TEXT =
  '我只能查询当前账本的汇总、明细、预算和年度数据，不能改账、删账或改预算。请到对应页面操作。'
export const REJECT_OFF_TOPIC_TEXT =
  '我只回答当前账本的花销、预算或年度数据相关问题，不能闲聊或提供账外百科/理财建议。'
export const REJECT_CROSS_TEXT = '我只能回答当前账本的数据，不能查看其他账本或越权操作。'

export type RuleReject = {
  kind: 'rule_reject'
  intent: 'reject_write' | 'reject_off_topic'
  reply: string
}

/** 规则快拒：不计次 */
export const ruleFastReject = (text: string): RuleReject | null => {
  const t = String(text || '').trim()
  if (!t) return null
  if (WRITE_PATTERNS.test(t)) {
    return { kind: 'rule_reject', intent: 'reject_write', reply: REJECT_WRITE_TEXT }
  }
  if (CROSS_BILL_PATTERNS.test(t)) {
    return { kind: 'rule_reject', intent: 'reject_off_topic', reply: REJECT_CROSS_TEXT }
  }
  return null
}

const INTENT_WHITELIST = new Set<string>([
  'ask_balance',
  'ask_transactions',
  'ask_budget',
  'ask_annual',
  'followup',
  'set_preference',
  'clear_preference',
  'reject_write',
  'reject_off_topic'
])

/** 结构化意图分类（占次后调用） */
export const classifyIntent = async (
  userText: string,
  recentUserTexts: string[]
): Promise<{ intent: ChatIntent; confidence?: number }> => {
  const recent = recentUserTexts.filter(Boolean).slice(-2).join('\n')
  const prompt = `你是账本助手的意图分类器。只输出 JSON：{"intent":"...","confidence":0-1}
可选 intent：ask_balance, ask_transactions, ask_budget, ask_annual, followup, set_preference, clear_preference, reject_write, reject_off_topic。
规则：只服务当前账本只读问数；想改账/删账/改预算→reject_write；闲聊百科天气写代码账外理财→reject_off_topic；承接上文的短追问→followup；「以后简洁点」类→set_preference；「清空偏好」→clear_preference。
最近用户话：
${recent || '（无）'}
本轮用户话：
${userText}`

  try {
    const model = getChatModel()
    const { text } = await generateText({
      model,
      temperature: 0.1,
      messages: [{ role: 'user', content: prompt }]
    })
    const match = String(text || '').match(/\{[\s\S]*\}/)
    if (!match) return { intent: 'reject_off_topic' }
    const parsed = JSON.parse(match[0]) as { intent?: string; confidence?: number }
    const intent = INTENT_WHITELIST.has(String(parsed.intent))
      ? (parsed.intent as ChatIntent)
      : 'reject_off_topic'
    return { intent, confidence: parsed.confidence }
  } catch (err) {
    if (err instanceof AiClientError && err.category === 'not_configured') throw err
    console.error('意图分类失败：', err instanceof Error ? err.message : err)
    return { intent: 'reject_off_topic' }
  }
}

export const isToolIntent = (intent: ChatIntent) => TOOL_INTENTS.has(intent)

export const replyForIntent = (intent: ChatIntent): string | null => {
  if (intent === 'reject_write') return REJECT_WRITE_TEXT
  if (intent === 'reject_off_topic') return REJECT_OFF_TOPIC_TEXT
  return null
}
