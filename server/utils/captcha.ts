import crypto from 'crypto'
import zlib from 'zlib'
import { v4 as uuidv4 } from 'uuid'
import { client, takeString } from './redis'

const CAPTCHA_PREFIX = 'bill:captcha:'
const CAPTCHA_TTL = 120
const WIDTH = 300
const HEIGHT = 150
const PUZZLE = 42
/** 允许的像素误差 */
const TOLERANCE = 6

const COLORS = [
  [91, 143, 249],
  [90, 216, 166],
  [93, 112, 146],
  [246, 189, 22],
  [232, 104, 74],
  [109, 200, 236],
  [146, 112, 202],
  [255, 157, 77]
] as const

type Rgb = readonly [number, number, number]

function pickColor(exclude?: Rgb): Rgb {
  let color = COLORS[crypto.randomInt(0, COLORS.length)]
  if (exclude && color[0] === exclude[0] && color[1] === exclude[1] && color[2] === exclude[2]) {
    color = COLORS[crypto.randomInt(0, COLORS.length)]
  }
  return color
}

function mix(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ]
}

function pngChunk(type: string, data: Buffer) {
  const typeBuf = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([typeBuf, data])) >>> 0, 0)
  return Buffer.concat([len, typeBuf, data, crc])
}

/** 把 RGBA 像素编码成 PNG，避免把缺口坐标写进 SVG 文本 */
function encodePng(width: number, height: number, rgba: Buffer) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const dest = y * (stride + 1)
    raw[dest] = 0
    rgba.copy(raw, dest + 1, y * stride, y * stride + stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function setPixel(rgba: Buffer, width: number, x: number, y: number, r: number, g: number, b: number, a = 255) {
  if (x < 0 || y < 0 || x >= width) return
  const i = (y * width + x) * 4
  if (i < 0 || i + 3 >= rgba.length) return
  rgba[i] = r
  rgba[i + 1] = g
  rgba[i + 2] = b
  rgba[i + 3] = a
}

function fillRect(
  rgba: Buffer,
  width: number,
  height: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255
) {
  const x1 = Math.min(width, x0 + w)
  const y1 = Math.min(height, y0 + h)
  for (let y = Math.max(0, y0); y < y1; y++) {
    for (let x = Math.max(0, x0); x < x1; x++) {
      setPixel(rgba, width, x, y, r, g, b, a)
    }
  }
}

function toDataUrl(png: Buffer) {
  return 'data:image/png;base64,' + png.toString('base64')
}

/** 在已有像素上压暗缺口，保留纹理并打散边缘，避免整块纯色矩形 */
function stampHole(rgba: Buffer, x: number, y: number) {
  const edgeNoise = crypto.randomBytes(PUZZLE * PUZZLE)
  for (let py = 0; py < PUZZLE; py++) {
    for (let px = 0; px < PUZZLE; px++) {
      const edge = px < 3 || py < 3 || px >= PUZZLE - 3 || py >= PUZZLE - 3
      if (edge && edgeNoise[py * PUZZLE + px] < 90) continue
      const gx = x + px
      const gy = y + py
      if (gx < 0 || gy < 0 || gx >= WIDTH || gy >= HEIGHT) continue
      const i = (gy * WIDTH + gx) * 4
      rgba[i] = Math.floor(rgba[i] * 0.38)
      rgba[i + 1] = Math.floor(rgba[i + 1] * 0.38)
      rgba[i + 2] = Math.floor(rgba[i + 2] * 0.38)
    }
  }
}

/** 背景为栅格 PNG：缺口只存在像素里，不再出现在可解析的 SVG 属性中 */
function buildBackgroundPng(x: number, y: number, c1: Rgb, c2: Rgb) {
  const rgba = Buffer.alloc(WIDTH * HEIGHT * 4)
  const noise = crypto.randomBytes(WIDTH * HEIGHT)
  for (let py = 0; py < HEIGHT; py++) {
    for (let px = 0; px < WIDTH; px++) {
      const t = (px / (WIDTH - 1) + py / (HEIGHT - 1)) / 2
      const [r, g, b] = mix(c1, c2, t)
      const n = noise[py * WIDTH + px] - 128
      setPixel(
        rgba,
        WIDTH,
        px,
        py,
        Math.max(0, Math.min(255, r + Math.trunc(n / 8))),
        Math.max(0, Math.min(255, g + Math.trunc(n / 8))),
        Math.max(0, Math.min(255, b + Math.trunc(n / 8)))
      )
    }
  }
  const speckles = crypto.randomBytes(120)
  for (let i = 0; i < 40; i++) {
    const sx = speckles[i * 3] % WIDTH
    const sy = speckles[i * 3 + 1] % HEIGHT
    const shade = 40 + (speckles[i * 3 + 2] % 80)
    fillRect(rgba, WIDTH, HEIGHT, sx, sy, 3 + (speckles[i * 3] % 5), 3 + (speckles[i * 3 + 1] % 5), shade, shade, shade)
  }
  stampHole(rgba, x, y)
  return encodePng(WIDTH, HEIGHT, rgba)
}

function buildPuzzlePng(c1: Rgb, c2: Rgb) {
  const rgba = Buffer.alloc(PUZZLE * PUZZLE * 4)
  for (let py = 0; py < PUZZLE; py++) {
    for (let px = 0; px < PUZZLE; px++) {
      const t = (px + py) / (PUZZLE * 2 - 2)
      const [r, g, b] = mix(c1, c2, t)
      setPixel(rgba, PUZZLE, px, py, r, g, b)
    }
  }
  for (let i = 0; i < PUZZLE; i++) {
    setPixel(rgba, PUZZLE, i, 0, 255, 255, 255)
    setPixel(rgba, PUZZLE, i, PUZZLE - 1, 255, 255, 255)
    setPixel(rgba, PUZZLE, 0, i, 255, 255, 255)
    setPixel(rgba, PUZZLE, PUZZLE - 1, i, 255, 255, 255)
  }
  return encodePng(PUZZLE, PUZZLE, rgba)
}

export type CaptchaChallenge = {
  captchaId: string
  backgroundImage: string
  puzzleImage: string
  y: number
  width: number
  height: number
  puzzleSize: number
  expiresIn: number
}

/** 生成滑块题并存 Redis（值为缺口横坐标） */
export async function createCaptcha(): Promise<CaptchaChallenge> {
  const maxX = WIDTH - PUZZLE - 12
  const x = crypto.randomInt(48, maxX + 1)
  const y = crypto.randomInt(12, HEIGHT - PUZZLE - 11)
  const c1 = pickColor()
  const c2 = pickColor(c1)
  const captchaId = uuidv4()
  await client.set(`${CAPTCHA_PREFIX}${captchaId}`, String(x), 'EX', CAPTCHA_TTL)
  return {
    captchaId,
    backgroundImage: toDataUrl(buildBackgroundPng(x, y, c1, c2)),
    puzzleImage: toDataUrl(buildPuzzlePng(c1, c2)),
    y,
    width: WIDTH,
    height: HEIGHT,
    puzzleSize: PUZZLE,
    expiresIn: CAPTCHA_TTL
  }
}

/**
 * 一次性校验滑块。成功或失败都会删除 key。
 * @returns 错误文案；null 表示通过
 */
export async function consumeCaptcha(
  captchaId: unknown,
  captchaX: unknown
): Promise<string | null> {
  if (captchaId == null || captchaId === '' || typeof captchaId !== 'string') {
    return '请完成滑块验证'
  }
  const xNum = typeof captchaX === 'number' ? captchaX : Number(captchaX)
  if (!Number.isFinite(xNum)) {
    return '请完成滑块验证'
  }
  const key = `${CAPTCHA_PREFIX}${captchaId}`
  const stored = await takeString(key)
  if (stored == null) {
    return '滑块验证失败或已过期'
  }
  const target = Number(stored)
  if (!Number.isFinite(target) || Math.abs(xNum - target) > TOLERANCE) {
    return '滑块验证失败或已过期'
  }
  return null
}
