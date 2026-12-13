/**
 * 统一 AI SDK 底座：OpenAI 兼容 provider（现网硅基流动）。
 */
import { generateText, type LanguageModelUsage } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import * as AI_CONFIG from '../../config/ai'
import { AiClientError, DEFAULT_TIMEOUT_MS } from './errors'

/** 是否已配置 API Key */
export const isAiConfigured = () => Boolean(AI_CONFIG.apiKey)

/**
 * 返回可供 generateText / streamText 使用的聊天模型。
 * 调用前须先用 isAiConfigured / 业务层未配置检测；未配置时抛错。
 */
export const getChatModel = () => {
  if (!AI_CONFIG.apiKey) {
    throw new Error('AI_NOT_CONFIGURED')
  }
  const openai = createOpenAI({
    apiKey: AI_CONFIG.apiKey,
    baseURL: AI_CONFIG.baseURL,
    name: 'siliconflow'
  })
  return openai.chat(AI_CONFIG.model)
}

/**
 * 一次性文本生成：直接走 AI SDK 原生参数与返回，不做任何旧协议形状转换。
 * - system 提示通过 instructions 传入（AI SDK v7 不再接受 messages 顶层 system）
 * - 统一超时与错误归类；返回原生 text 与 usage
 */
export const generateTextOnce = async (opts: {
  instructions?: string
  prompt: string
  temperature?: number
  timeoutMs?: number
}): Promise<{ text: string; usage: LanguageModelUsage | null }> => {
  if (!AI_CONFIG.apiKey) throw new AiClientError('not_configured')

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const result = await generateText({
      model: getChatModel(),
      instructions: opts.instructions,
      prompt: opts.prompt,
      temperature: opts.temperature,
      abortSignal: controller.signal
    })
    if (result.text === undefined || result.text === null) {
      throw new AiClientError('upstream_invalid')
    }
    return { text: result.text, usage: result.usage ?? null }
  } catch (err: unknown) {
    if (err instanceof AiClientError) throw err
    if (err instanceof Error && (err.name === 'AbortError' || err.message.includes('aborted'))) {
      console.error(`AI 服务请求超时（${timeoutMs / 1000}s）`)
      throw new AiClientError('timeout')
    }
    console.error('AI 上游调用失败：', err instanceof Error ? err.message : err)
    throw new AiClientError('upstream_invalid')
  } finally {
    clearTimeout(timer)
  }
}
