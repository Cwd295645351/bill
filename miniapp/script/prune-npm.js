/**
 * 构建 npm 之后：
 * 1. 按页面 usingComponents 闭包裁剪未使用的 Vant 组件；缺的从 node_modules 补回
 * 2. 删掉已移出 package.json 的残留包（如 jsrsasign）
 * 3. 微信构建 npm 吃不下 rsa-oaep-encryption 的 ESM，把 CJS dist 落到 miniprogram/utils
 *
 * 微信「工具 → 构建 npm」会重新铺满 miniprogram_npm，之后需要再跑一遍：pnpm prune-npm
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const mpDir = path.join(root, 'miniprogram')
const npmDir = path.join(mpDir, 'miniprogram_npm')
const vantDir = path.join(npmDir, '@vant', 'weapp')
const vantLib = path.join(root, 'node_modules', '@vant', 'weapp', 'lib')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

/** Vant 运行时目录，以及微信 lazyCodeLoading 仍会去读的组件 */
const VANT_ALWAYS = ['common', 'mixins', 'wxs', 'definitions', 'action-sheet']

function rm(target) {
  fs.rmSync(target, { recursive: true, force: true })
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function walkJson(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'miniprogram_npm' || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkJson(full, acc)
    else if (entry.name.endsWith('.json')) acc.push(full)
  }
  return acc
}

function collectVantKeep() {
  const keep = new Set(VANT_ALWAYS)
  const queue = [...keep]
  for (const file of walkJson(mpDir)) {
    const json = readJson(file)
    if (!json || !json.usingComponents) continue
    for (const spec of Object.values(json.usingComponents)) {
      const match = String(spec).match(/@vant\/weapp\/([^/]+)\//)
      if (match) queue.push(match[1])
    }
  }
  const seen = new Set()
  while (queue.length) {
    const name = queue.pop()
    if (seen.has(name)) continue
    seen.add(name)
    keep.add(name)
    const localJson = path.join(vantDir, name, 'index.json')
    const libJson = path.join(vantLib, name, 'index.json')
    const json = readJson(fs.existsSync(localJson) ? localJson : libJson)
    if (!json || !json.usingComponents) continue
    for (const spec of Object.values(json.usingComponents)) {
      const match = String(spec).match(/^\.\.\/([^/]+)\//)
      if (match) queue.push(match[1])
    }
  }
  return keep
}

function restoreVant(name) {
  const dest = path.join(vantDir, name)
  if (fs.existsSync(dest)) return false
  const src = path.join(vantLib, name)
  if (!fs.existsSync(src)) return false
  fs.cpSync(src, dest, { recursive: true })
  return true
}

/** 微信 lazyCodeLoading 会探测 index.wxs，部分 Vant 组件本身没有该文件 */
function ensureIndexWxs(name) {
  const dir = path.join(vantDir, name)
  const wxs = path.join(dir, 'index.wxs')
  if (fs.existsSync(dir) && !fs.existsSync(wxs)) {
    fs.writeFileSync(wxs, '/* WeChat lazyCodeLoading 会探测 index.wxs */\n')
  }
}

function vendorRsaOaep() {
  const src = path.join(root, 'node_modules', 'rsa-oaep-encryption', 'dist', 'main.cjs')
  if (!fs.existsSync(src)) {
    console.warn('未找到 rsa-oaep-encryption/dist/main.cjs，请先 pnpm install')
    return
  }
  const body = fs
    .readFileSync(src, 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\n\/\/# sourceMappingURL=.*$/, '')
  const wrapped = [
    '/** 由 script/prune-npm.js 从 rsa-oaep-encryption dist/main.cjs 生成，勿手改 */',
    'module.exports = (function () {',
    '  var exports = {}',
    '  var module = { exports: exports }',
    body,
    '  return module.exports',
    '})()',
    ''
  ].join('\n')
  fs.writeFileSync(path.join(mpDir, 'utils', 'rsa-oaep-encryption.js'), wrapped)
  console.log('已写入 miniprogram/utils/rsa-oaep-encryption.js')
}

if (!fs.existsSync(vantDir)) {
  console.warn('未找到 miniprogram_npm/@vant/weapp，请先在微信开发者工具里「构建 npm」')
} else {
  const keep = collectVantKeep()
  let restored = 0
  for (const name of keep) {
    if (restoreVant(name)) restored += 1
  }
  ensureIndexWxs('action-sheet')

  let removed = 0
  for (const name of fs.readdirSync(vantDir)) {
    const target = path.join(vantDir, name)
    if (!fs.statSync(target).isDirectory()) continue
    if (keep.has(name)) continue
    rm(target)
    removed += 1
  }
  console.log(`Vant 保留 ${keep.size} 个目录，补回 ${restored} 个，删除 ${removed} 个`)
}

const allowedNpm = new Set(Object.keys(pkg.dependencies || {}).map((name) => name.split('/')[0]))
if (fs.existsSync(npmDir)) {
  let leftover = 0
  for (const name of fs.readdirSync(npmDir)) {
    if (allowedNpm.has(name)) continue
    rm(path.join(npmDir, name))
    leftover += 1
    console.log(`已删除残留 npm 包 ${name}`)
  }
  if (leftover === 0) console.log('无残留 npm 包')
}

vendorRsaOaep()
