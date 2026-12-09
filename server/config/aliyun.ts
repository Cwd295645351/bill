/**
 * 阿里云共享配置：对象存储上传与 OCR 共用 AccessKey。
 * 只读 ALIYUN_ACCESS_KEY_*；禁止回落 OSS_ACCESS_KEY_*。
 */

const accessKeyId = process.env.ALIYUN_ACCESS_KEY_ID || ''
const accessKeySecret = process.env.ALIYUN_ACCESS_KEY_SECRET || ''
const region = process.env.OSS_REGION || ''
const bucket = process.env.OSS_BUCKET || ''
const urlSecret = process.env.OSS_URL_SECRET || ''

/** OCR Action，默认通用文字识别；可改为 RecognizeBasic 等 */
const ocrAction = process.env.ALIYUN_OCR_ACTION || 'RecognizeGeneral'
/** OCR 接入点 */
const ocrEndpoint = (process.env.ALIYUN_OCR_ENDPOINT || 'https://ocr-api.cn-hangzhou.aliyuncs.com').replace(
  /\/+$/,
  ''
)

/** AccessKey 是否已配置（OCR / 上传共用） */
const hasAccessKey = Boolean(accessKeyId && accessKeySecret)

/** OSS 桶连接参数是否齐全（含 AccessKey） */
const getOssClientConfig = () => {
  if (!region || !bucket || !accessKeyId || !accessKeySecret) return null
  return { region, bucket, accessKeyId, accessKeySecret }
}

export {
  accessKeyId,
  accessKeySecret,
  region,
  bucket,
  urlSecret,
  ocrAction,
  ocrEndpoint,
  hasAccessKey,
  getOssClientConfig
}
