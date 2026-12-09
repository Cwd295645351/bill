/**
 * 账单截图解析编排：校验 → OCR 拼接 → 占次 → 文本结构化。
 * 占次时机与 parse-one 不同：须推迟到文本模型调用前（OCR 及此前失败不计次）。
 */
import fs from 'fs'
import type { UploadFile } from '../../types/domain'
import type { ParseDraftItem } from './types'
import type { AiErrorCategory } from '../../utils/ai'
import { messageFor } from '../../utils/ai'
import * as AI_CONFIG from '../../config/ai'
import { hasAccessKey } from '../../config/aliyun'
import { recognizeImageBuffer } from './ocr-aliyun'
import { parseBillListText, resolveParseTimeZone } from './parse-service'

const MAX_FILES = 9
const MAX_FILE_SIZE = 10485760
const ALLOWED_MIME: Record<string, boolean> = {
  'image/jpeg': true,
  'image/png': true,
  'image/webp': true
}

/** 根据文件头识别 jpeg/png/webp（与附图上传同类，不含 gif） */
const detectAllowedImageType = (buf: Buffer | null | undefined) => {
  if (!buf || buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png'
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp'
  }
  return null
}

export type ParseImageFile = UploadFile

type ParseImageSuccess = {
  ok: true
  items: ParseDraftItem[]
  usage: unknown
  errorCategory: 'none'
  /** 相对文本模型：已调用则为 true */
  upstreamRequested: true
  /** 是否已占用日额度（成功路径恒为 true） */
  quotaAcquired: true
}

type ParseImageFailure = {
  ok: false
  message: string
  usage: unknown
  errorCategory: AiErrorCategory | 'validation'
  upstreamRequested: boolean
  quotaAcquired: boolean
  /** validation 失败时可不写审计 */
  skipAudit?: boolean
}

export type ParseImageOutcome = ParseImageSuccess | ParseImageFailure

/** 将 multipart 的 file 字段规范成数组（1～9） */
const normalizeFileList = (fileField: UploadFile | UploadFile[] | undefined | null): UploadFile[] => {
  if (!fileField) return []
  return Array.isArray(fileField) ? fileField : [fileField]
}

/**
 * 读取并校验全部图片。失败时清理已读临时文件。
 * @returns 校验失败信息，或 Buffer 列表（调用方 OCR 后应尽快丢弃）
 */
const loadAndValidateImages = (
  files: UploadFile[]
): { ok: true; buffers: Buffer[] } | { ok: false; message: string } => {
  if (!files.length) {
    return { ok: false, message: '请选择 1～9 张图片' }
  }
  if (files.length > MAX_FILES) {
    return { ok: false, message: '请选择 1～9 张图片' }
  }

  const buffers: Buffer[] = []
  const temps: string[] = []
  try {
    for (const file of files) {
      if (!file || !file.filepath) {
        return { ok: false, message: '请选择 1～9 张图片' }
      }
      temps.push(file.filepath)
      let buf: Buffer
      try {
        buf = fs.readFileSync(file.filepath)
      } catch (e: unknown) {
        console.error('读取截图失败', e)
        return { ok: false, message: '图片读取失败，请重试' }
      }
      if (!buf.length) {
        return { ok: false, message: '请更换为 jpeg/png/webp 或缩小图片' }
      }
      if (buf.length > MAX_FILE_SIZE) {
        return { ok: false, message: '请更换为 jpeg/png/webp 或缩小图片' }
      }
      // 以文件头为准；HEIC 等魔数不符即拒
      const detected = detectAllowedImageType(buf)
      if (!detected || !ALLOWED_MIME[detected]) {
        return { ok: false, message: '请更换为 jpeg/png/webp 或缩小图片' }
      }
      buffers.push(buf)
    }
    return { ok: true, buffers }
  } finally {
    for (const p of temps) {
      try {
        fs.unlinkSync(p)
      } catch (_: unknown) {
        /* 临时文件清理失败可忽略 */
      }
    }
  }
}

/**
 * 按序 OCR 并拼接文本。任一张失败即整次失败。
 * 每张识别后丢弃对应 Buffer 引用以便 GC。
 */
const ocrAllInOrder = async (
  buffers: Buffer[]
): Promise<{ ok: true; text: string } | { ok: false; message: string }> => {
  const parts: string[] = []
  for (let i = 0; i < buffers.length; i += 1) {
    const buf = buffers[i]
    const outcome = await recognizeImageBuffer(buf)
    // 尽早丢弃大 Buffer
    buffers[i] = Buffer.alloc(0)
    if (!outcome.ok) {
      return { ok: false, message: outcome.message }
    }
    parts.push(outcome.text)
  }
  const text = parts.filter(Boolean).join('\n\n').trim()
  if (!text) {
    return { ok: false, message: '未能识别出可用文字，请换一张更清晰的列表截图' }
  }
  return { ok: true, text }
}

export type ParseImageContext = {
  files: UploadFile | UploadFile[] | undefined | null
  billId: string
  timezone: string | null | undefined
  costTypes: { id: string; name: string }[]
  incomeTypes: { id: string; name: string }[]
  /** 由路由在 OCR 成功后调用；返回是否占次成功及当前计数 */
  acquireQuota: () => Promise<{ ok: true; count: number } | { ok: false; message: string; category: AiErrorCategory }>
}

/**
 * 执行截图解析业务（不含成员校验与审计写入；由路由负责）。
 * 步骤 1/4/5/6/7/8 对应契约顺序中的文件、OCR 配置、AI 配置、OCR、占次、结构化。
 */
const runParseImage = async (ctx: ParseImageContext): Promise<ParseImageOutcome & { dailyCount?: number }> => {
  const fileList = normalizeFileList(ctx.files)
  const loaded = loadAndValidateImages(fileList)
  if (!loaded.ok) {
    return {
      ok: false,
      message: loaded.message,
      usage: null,
      errorCategory: 'validation',
      upstreamRequested: false,
      quotaAcquired: false,
      skipAudit: true
    }
  }

  const timeZone = resolveParseTimeZone(ctx.timezone)
  if (!timeZone.ok) {
    return {
      ok: false,
      message: '时区不正确',
      usage: null,
      errorCategory: 'validation',
      upstreamRequested: false,
      quotaAcquired: false,
      skipAudit: true
    }
  }

  if (!hasAccessKey) {
    return {
      ok: false,
      message: '文字识别未配置，请联系管理员',
      usage: null,
      errorCategory: 'not_configured',
      upstreamRequested: false,
      quotaAcquired: false
    }
  }

  if (!AI_CONFIG.apiKey) {
    return {
      ok: false,
      message: messageFor('not_configured'),
      usage: null,
      errorCategory: 'not_configured',
      upstreamRequested: false,
      quotaAcquired: false
    }
  }

  const ocr = await ocrAllInOrder(loaded.buffers)
  if (!ocr.ok) {
    return {
      ok: false,
      message: ocr.message,
      usage: null,
      errorCategory: 'upstream_invalid',
      upstreamRequested: false,
      quotaAcquired: false
    }
  }

  // 占次：仅在即将打文本模型前；与 parse-one「先占次」顺序不同
  const quota = await ctx.acquireQuota()
  if (!quota.ok) {
    return {
      ok: false,
      message: quota.message,
      usage: null,
      errorCategory: quota.category,
      upstreamRequested: false,
      quotaAcquired: false
    }
  }

  const structured = await parseBillListText(ocr.text, ctx.costTypes, ctx.incomeTypes, timeZone.timeZone)
  if (!structured.ok) {
    return {
      ok: false,
      message: structured.message,
      usage: structured.usage,
      errorCategory: structured.errorCategory,
      upstreamRequested: structured.upstreamRequested,
      quotaAcquired: true,
      dailyCount: quota.count
    }
  }

  return {
    ok: true,
    items: structured.data,
    usage: structured.usage,
    errorCategory: 'none',
    upstreamRequested: true,
    quotaAcquired: true,
    dailyCount: quota.count
  }
}

export { runParseImage, normalizeFileList, MAX_FILES, MAX_FILE_SIZE }
