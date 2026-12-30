/**
 * 意图闸门：规则快拒 + 结构化意图分类。
 */
import { generateText } from 'ai'
import { getChatModel } from '../../utils/ai/sdk-provider'
import { AiClientError } from '../../utils/ai/errors'
import type { Locale } from '../../http/locale'

export type ChatIntent =
  | 'ask_balance'
  | 'ask_transactions'
  | 'ask_budget'
  | 'ask_annual'
  | 'ask_settlement'
  | 'ask_asset'
  | 'ask_plan'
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
  'ask_settlement',
  'ask_asset',
  'ask_plan',
  'followup'
])

const WRITE_PATTERNS =
  /(删掉|删除|去掉|改成|修改|新增记账|记一笔|帮我记|改预算|调整预算|导出全部.*删|清空流水|\b(?:delete|remove|edit|modify|update|clear)\s+(?:my\s+|the\s+|this\s+)?(?:record|records|transaction|transactions|budget|ledger)\b|\badd\s+(?:a\s+)?(?:new\s+)?(?:record|transaction|expense|income)\b)/i
const CROSS_BILL_PATTERNS =
  /(别的账本|其他账本|别人的账本|管理员权限|全部账本|跨账本|\b(?:other|another|all)\s+ledgers?\b|\badmin\s+(?:access|permission|privileges?)\b)/i

export const REJECT_WRITE_TEXT =
  '我只能查询当前账本的汇总、明细、预算、年度、结算、资产与计划，不能改账、删账或改预算。请到对应页面操作。'
export const REJECT_OFF_TOPIC_TEXT =
  '我只回答当前账本的花销、预算、年度、结算、资产或计划相关问题，不能闲聊或提供账外百科/理财建议。'
export const REJECT_CROSS_TEXT = '我只能回答当前账本的数据，不能查看其他账本或越权操作。'

export const REJECT_WRITE_TEXT_EN =
  'I can only look up summaries, records, budgets, annual reviews, settlements, assets, and plans for the current ledger. I cannot add, edit, or delete records or budgets. Please make those changes on the relevant page.'
export const REJECT_OFF_TOPIC_TEXT_EN =
  'I only answer questions about spending, budgets, annual reviews, settlements, assets, and plans in the current ledger. I cannot chat about other topics or give advice unrelated to this ledger.'
export const REJECT_CROSS_TEXT_EN =
  'I can only access data in the current ledger. I cannot view other ledgers or perform unauthorized actions.'

export type RuleReject = {
  kind: 'rule_reject'
  intent: 'reject_write' | 'reject_off_topic'
  reply: string
}

/** 规则快拒：不计次 */
export const ruleFastReject = (text: string, locale: Locale = 'zh-CN'): RuleReject | null => {
  const t = String(text || '').trim()
  if (!t) return null
  if (WRITE_PATTERNS.test(t)) {
    return {
      kind: 'rule_reject',
      intent: 'reject_write',
      reply: locale === 'en-US' ? REJECT_WRITE_TEXT_EN : REJECT_WRITE_TEXT
    }
  }
  if (CROSS_BILL_PATTERNS.test(t)) {
    return {
      kind: 'rule_reject',
      intent: 'reject_off_topic',
      reply: locale === 'en-US' ? REJECT_CROSS_TEXT_EN : REJECT_CROSS_TEXT
    }
  }
  return null
}

const INTENT_WHITELIST = new Set<string>([
  'ask_balance',
  'ask_transactions',
  'ask_budget',
  'ask_annual',
  'ask_settlement',
  'ask_asset',
  'ask_plan',
  'followup',
  'set_preference',
  'clear_preference',
  'reject_write',
  'reject_off_topic'
])

/** 解析分类器 JSON；缺失或白名单外一律 followup（fail-open） */
export const parseClassifierOutput = (text: string): ChatIntent => {
  const match = String(text || '').match(/\{[\s\S]*\}/)
  if (!match) return 'followup'
  try {
    const parsed = JSON.parse(match[0]) as { intent?: string }
    return INTENT_WHITELIST.has(String(parsed.intent)) ? (parsed.intent as ChatIntent) : 'followup'
  } catch {
    return 'followup'
  }
}

/** 分类失败：not_configured 上抛，其余 fail-open 为 followup */
export const intentOnClassifyFailure = (err: unknown): ChatIntent => {
  if (err instanceof AiClientError && err.category === 'not_configured') throw err
  console.error('意图分类失败：', err instanceof Error ? err.message : err)
  return 'followup'
}

/**
 * 分类器偶发把本账本消费/单价问法判成闲聊。问「花了多少 / 一包多少钱」必须进问数。
 */
export const reinterpretOffTopicIfLedgerAsk = (text: string, intent: ChatIntent): ChatIntent => {
  if (intent !== 'reject_off_topic') return intent
  const t = String(text || '')
  if (/(多少钱|花了多少|一包|一箱|一抽|单价|上一次|上次买|最近一次|明细)/.test(t)) {
    return 'ask_transactions'
  }
  return intent
}

/** 结构化意图分类（占次后调用） */
export const classifyIntent = async (
  userText: string,
  recentUserTexts: string[]
): Promise<{ intent: ChatIntent; confidence?: number }> => {
  const recent = recentUserTexts.filter(Boolean).slice(-2).join('\n')
  const prompt = `你是账本助手的意图分类器。只输出 JSON：{"intent":"...","confidence":0-1}
可选 intent：ask_balance, ask_transactions, ask_budget, ask_annual, ask_settlement, ask_asset, ask_plan, followup, set_preference, clear_preference, reject_write, reject_off_topic。
规则：只服务当前账本只读问数；谁该转给谁/分账建议→ask_settlement；净资产/四笔钱/家庭资产→ask_asset；未完成计划→ask_plan；本账本某次购买花了多少、一包/一箱/一抽多少钱、单价换算→ask_transactions（不是闲聊）；想改账/删账/改预算→reject_write；天气百科写代码账外理财且与本账本流水无关→reject_off_topic；承接上文的短追问→followup；「以后简洁点」类→set_preference；「清空偏好」→clear_preference。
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
    return { intent: reinterpretOffTopicIfLedgerAsk(userText, parseClassifierOutput(text)) }
  } catch (err) {
    return { intent: intentOnClassifyFailure(err) }
  }
}

export const isToolIntent = (intent: ChatIntent) => TOOL_INTENTS.has(intent)

export const replyForIntent = (intent: ChatIntent, locale: Locale = 'zh-CN'): string | null => {
  if (intent === 'reject_write') return locale === 'en-US' ? REJECT_WRITE_TEXT_EN : REJECT_WRITE_TEXT
  if (intent === 'reject_off_topic') return locale === 'en-US' ? REJECT_OFF_TOPIC_TEXT_EN : REJECT_OFF_TOPIC_TEXT
  return null
}

