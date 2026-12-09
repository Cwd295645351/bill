/**
 * 阿里云通用文字识别（出站 HTTP，不经业务 OSS）。
 * 图片以二进制 body 直传；AccessKey 只从 config/aliyun 读取。
 */
import crypto from 'crypto'
import { v4 as uuidv4 } from 'uuid'
import {
  accessKeyId,
  accessKeySecret,
  hasAccessKey,
  ocrAction,
  ocrEndpoint
} from '../../config/aliyun'
import { DEFAULT_TIMEOUT_MS } from '../../utils/ai'

/** 单张 OCR 超时：与 AI 上游共用 DEFAULT_TIMEOUT_MS */
const OCR_TIMEOUT_MS = DEFAULT_TIMEOUT_MS

type OcrWord = {
  word: string
  /** 用于排序的纵坐标（取四点平均） */
  y: number
  x: number
}

type OcrSuccess = { ok: true; text: string }
type OcrFailure = {
  ok: false
  /** not_configured | timeout | upstream | empty */
  reason: 'not_configured' | 'timeout' | 'upstream' | 'empty'
  message: string
}
type OcrOutcome = OcrSuccess | OcrFailure

/** 阿里云 percentEncode */
const percentEncode = (value: string) =>
  encodeURIComponent(value).replace(/\+/g, '%20').replace(/\*/g, '%2A').replace(/%7E/g, '~')

/** 构造 RPC 签名查询串（不含 Signature）；HTTP 方法须与实际请求一致 */
const buildSignedQuery = (method: 'GET' | 'POST', params: Record<string, string>) => {
  const sortedKeys = Object.keys(params).sort()
  const canonical = sortedKeys.map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`).join('&')
  const stringToSign = `${method}&${percentEncode('/')}&${percentEncode(canonical)}`
  const hmac = crypto.createHmac('sha1', `${accessKeySecret}&`).update(stringToSign).digest('base64')
  return `${canonical}&Signature=${percentEncode(hmac)}`
}

/** ISO8601 UTC，如 2026-12-09T01:02:03Z */
const utcTimestamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')

/** 从 OCR Data 抽出按阅读顺序排列的换行文本 */
const wordsToReadingText = (dataRaw: unknown): string => {
  let data: Record<string, unknown>
  if (typeof dataRaw === 'string') {
    try {
      data = JSON.parse(dataRaw) as Record<string, unknown>
    } catch {
      return String(dataRaw || '').trim()
    }
  } else if (dataRaw && typeof dataRaw === 'object') {
    data = dataRaw as Record<string, unknown>
  } else {
    return ''
  }

  const wordsInfo = data.prism_wordsInfo
  if (Array.isArray(wordsInfo) && wordsInfo.length) {
    const words: OcrWord[] = []
    for (const item of wordsInfo) {
      if (!item || typeof item !== 'object') continue
      const row = item as { word?: unknown; pos?: Array<{ x?: number; y?: number }> }
      const word = String(row.word || '').trim()
      if (!word) continue
      const pos = Array.isArray(row.pos) ? row.pos : []
      let sumX = 0
      let sumY = 0
      let n = 0
      for (const p of pos) {
        if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
          sumX += Number(p.x)
          sumY += Number(p.y)
          n += 1
        }
      }
      words.push({ word, x: n ? sumX / n : 0, y: n ? sumY / n : 0 })
    }
    // 先上后下，同行近似按左到右
    words.sort((a, b) => (Math.abs(a.y - b.y) < 12 ? a.x - b.x : a.y - b.y))
    // 按行聚合：y 接近的拼同一行
    const lines: string[] = []
    let currentY = Number.NaN
    let current: string[] = []
    for (const w of words) {
      if (!current.length || Math.abs(w.y - currentY) < 12) {
        current.push(w.word)
        if (!current.length || Number.isNaN(currentY)) currentY = w.y
      } else {
        lines.push(current.join(' '))
        current = [w.word]
        currentY = w.y
      }
    }
    if (current.length) lines.push(current.join(' '))
    return lines.join('\n').trim()
  }

  const content = typeof data.content === 'string' ? data.content.trim() : ''
  return content
}

/**
 * 对单张图片做云端 OCR。调用方须串行调用并在成功后尽早释放 Buffer。
 */
const recognizeImageBuffer = async (buffer: Buffer): Promise<OcrOutcome> => {
  if (!hasAccessKey) {
    return { ok: false, reason: 'not_configured', message: '文字识别未配置，请联系管理员' }
  }
  if (!buffer || !buffer.length) {
    return { ok: false, reason: 'empty', message: '图片内容为空' }
  }

  const params: Record<string, string> = {
    AccessKeyId: accessKeyId,
    Action: ocrAction,
    Format: 'JSON',
    SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: uuidv4(),
    SignatureVersion: '1.0',
    Timestamp: utcTimestamp(),
    Version: '2021-07-07'
  }
  const query = buildSignedQuery('POST', params)
  const url = `${ocrEndpoint}/?${query}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OCR_TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(buffer),
      signal: controller.signal
    })
    const rawText = await response.text()
    let json: Record<string, unknown> = {}
    try {
      json = JSON.parse(rawText) as Record<string, unknown>
    } catch {
      return { ok: false, reason: 'upstream', message: '文字识别失败，请稍后重试' }
    }
    if (!response.ok || json.Code) {
      console.error('阿里云 OCR 失败', response.status, json.Code || json.Message)
      return { ok: false, reason: 'upstream', message: '文字识别失败，请稍后重试' }
    }
    const text = wordsToReadingText(json.Data)
    console.log('text', text)
    console.log('json', json)
    if (!text) {
      return { ok: false, reason: 'empty', message: '未能识别出可用文字，请换一张更清晰的列表截图' }
    }
    return { ok: true, text }
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'name' in err && (err as { name?: string }).name === 'AbortError') {
      return { ok: false, reason: 'timeout', message: '文字识别超时，请稍后重试' }
    }
    console.error('阿里云 OCR 请求异常', err instanceof Error ? err.message : err)
    return { ok: false, reason: 'upstream', message: '文字识别失败，请稍后重试' }
  } finally {
    clearTimeout(timer)
  }
}

export type { OcrOutcome }
export { recognizeImageBuffer, hasAccessKey as isOcrConfigured, OCR_TIMEOUT_MS }
