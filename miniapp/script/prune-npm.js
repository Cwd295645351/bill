/**
 * 构建 npm 之后裁掉未使用的 Vant 组件，并把 jsrsasign 挪到加密分包。
 * 微信「工具 → 构建 npm」会重新铺满 miniprogram_npm，之后需要再跑一遍：pnpm prune-npm
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const npmDir = path.join(root, 'miniprogram', 'miniprogram_npm')
const vantDir = path.join(npmDir, '@vant', 'weapp')
const jsrSrc = path.join(npmDir, 'jsrsasign')
const jsrDest = path.join(root, 'miniprogram', 'packageCrypto', 'jsrsasign')

/** 页面用到的组件及其 usingComponents 闭包，外加 Vant 运行时目录 */
const VANT_KEEP = new Set([
  'common',
  'mixins',
  'wxs',
  'definitions',
  'button',
  'cell',
  'cell-group',
  'dialog',
  'empty',
  'field',
  'goods-action',
  'goods-action-button',
  'icon',
  'info',
  'loading',
  'overlay',
  'picker',
  'picker-column',
  'popup',
  'sticky',
  'swipe-cell',
  'tab',
  'tabs',
  'transition'
])

function rm(target) {
  fs.rmSync(target, { recursive: true, force: true })
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const name of fs.readdirSync(src)) {
    if (name.endsWith('.map')) continue
    const from = path.join(src, name)
    const to = path.join(dest, name)
    if (fs.statSync(from).isDirectory()) copyDir(from, to)
    else fs.copyFileSync(from, to)
  }
}

if (!fs.existsSync(vantDir)) {
  console.warn('未找到 miniprogram_npm/@vant/weapp，请先在微信开发者工具里「构建 npm」')
  process.exit(0)
}

let removed = 0
for (const name of fs.readdirSync(vantDir)) {
  const target = path.join(vantDir, name)
  if (!fs.statSync(target).isDirectory()) continue
  if (VANT_KEEP.has(name)) continue
  rm(target)
  removed += 1
}

if (fs.existsSync(jsrSrc)) {
  copyDir(jsrSrc, jsrDest)
  rm(jsrSrc)
  console.log('已将 jsrsasign 移到 packageCrypto/')
} else if (!fs.existsSync(path.join(jsrDest, 'index.js'))) {
  console.warn('未找到 jsrsasign，绑定页加密会失败。请构建 npm 后再跑 pnpm prune-npm')
}

console.log(`已删除 ${removed} 个未使用的 Vant 组件目录`)
