#!/usr/bin/env node
/**
 * 046-server-request-validation 接口基线录制与对照脚本（Node >= 24 原生 fetch，零外部依赖）。
 *
 * 用法：
 *   node specs/046-server-request-validation/baseline/record.mjs [options]
 *
 * 选项：
 *   --base-url <url>     后端地址（默认 http://127.0.0.1:3000）
 *   --cases <path>       用例清单路径（默认同目录 cases.json）
 *   --token <jwt>        登录态 JWT（也可通过环境变量 BASELINE_TOKEN 传入）
 *   --modules <a,b>      只执行指定模块（逗号分隔）
 *   --out <path>         写入录制结果 JSON
 *   --compare <path>     与历史基线 JSON 对照差异
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function parseArgs(argv) {
  const opts = {
    baseUrl: 'http://127.0.0.1:3000',
    casesPath: path.join(__dirname, 'cases.json'),
    token: process.env.BASELINE_TOKEN || '',
    modules: null,
    outPath: '',
    comparePath: '',
    recordOnly: false
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = argv[i + 1]
    if (arg === '--base-url' && next) { opts.baseUrl = next.replace(/\/+$/, ''); i++ }
    else if (arg === '--cases' && next) { opts.casesPath = next; i++ }
    else if (arg === '--token' && next) { opts.token = next; i++ }
    else if (arg === '--modules' && next) { opts.modules = new Set(next.split(',').map((s) => s.trim()).filter(Boolean)); i++ }
    else if (arg === '--out' && next) { opts.outPath = next; i++ }
    else if (arg === '--compare' && next) { opts.comparePath = next; i++ }
    else if (arg === '--record-only') { opts.recordOnly = true }
  }
  return opts
}

function summarizeData(data) {
  if (data === null) return 'null'
  if (data === undefined) return 'undefined'
  if (Array.isArray(data)) return `array(len=${data.length})`
  if (typeof data === 'object') {
    const keys = Object.keys(data).sort()
    return `object(${keys.slice(0, 8).join(',')}${keys.length > 8 ? ',...' : ''})`
  }
  return typeof data
}

const HAS_CJK = /[\u4e00-\u9fff]/

function checkExpectations(item, record) {
  const errs = []
  const exp = item.expect || {}
  if (exp.status !== undefined && record.status !== exp.status) {
    errs.push(`status expected ${exp.status}, got ${record.status}`)
  }
  if (exp.retCode !== undefined && record.retCode !== exp.retCode) {
    errs.push(`retCode expected ${exp.retCode}, got ${record.retCode}`)
  }
  if (exp.message !== undefined && record.message !== exp.message) {
    errs.push(`message expected "${exp.message}", got "${record.message}"`)
  }
  if (exp.messageNotContains && typeof record.message === 'string' && record.message.includes(exp.messageNotContains)) {
    errs.push(`message should not contain "${exp.messageNotContains}", got "${record.message}"`)
  }
  // 业务错误消息必须含中文且不暴露英文 Zod 报错（FR-002）
  if (record.status === 200 && record.retCode === 1) {
    if (typeof record.message !== 'string' || !HAS_CJK.test(record.message)) {
      errs.push(`error message must be Chinese, got "${record.message}"`)
    }
    if (/Invalid input|expected string|received undefined/i.test(String(record.message || ''))) {
      errs.push(`leaked raw Zod English message: "${record.message}"`)
    }
  }
  return errs
}

async function runCase(baseUrl, token, item) {
  const url = `${baseUrl}${item.path}`
  const headers = {}
  if (item.auth && token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const init = { method: item.method, headers }
  if (item.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(item.body)
  }

  const res = await fetch(url, init)
  const contentType = res.headers.get('content-type') || ''
  let retCode = null
  let message = null
  let dataSummary = null

  if (contentType.includes('application/json')) {
    const json = await res.json()
    retCode = json && typeof json === 'object' && 'retCode' in json ? json.retCode : null
    message = json && typeof json === 'object' && 'message' in json ? json.message : null
    dataSummary = json && typeof json === 'object' && 'data' in json ? summarizeData(json.data) : 'none'
  } else {
    const buf = await res.arrayBuffer()
    dataSummary = `binary(bytes=${buf.byteLength})`
  }

  const record = {
    id: item.id,
    module: item.module,
    category: item.category,
    method: item.method,
    path: item.path,
    status: res.status,
    contentType: contentType.split(';')[0].trim(),
    retCode,
    message,
    dataSummary
  }
  const errors = checkExpectations(item, record)
  return { ...record, passed: errors.length === 0, errors }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const allCases = JSON.parse(fs.readFileSync(opts.casesPath, 'utf8'))
  const selected = allCases.filter((c) => {
    if (opts.modules && !opts.modules.has(c.module)) return false
    if (c.auth && !opts.token) return false
    return true
  })

  const results = []
  for (const item of selected) {
    results.push(await runCase(opts.baseUrl, opts.token, item))
  }

  const summary = {
    recordedAt: new Date().toISOString(),
    baseUrl: opts.baseUrl,
    withAuth: Boolean(opts.token),
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    skippedAuthCases: allCases.filter((c) => (!opts.modules || opts.modules.has(c.module)) && c.auth && !opts.token).length,
    byModule: {}
  }

  for (const r of results) {
    if (!summary.byModule[r.module]) summary.byModule[r.module] = { total: 0, passed: 0, failed: 0 }
    summary.byModule[r.module].total++
    if (r.passed) summary.byModule[r.module].passed++
    else summary.byModule[r.module].failed++
  }

  const payload = { summary, results }
  if (opts.outPath) {
    fs.mkdirSync(path.dirname(path.resolve(opts.outPath)), { recursive: true })
    fs.writeFileSync(opts.outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8')
  }

  console.log(`Recorded ${summary.total} cases (${summary.passed} passed, ${summary.failed} failed, ${summary.skippedAuthCases} auth-skipped)`)
  for (const [mod, st] of Object.entries(summary.byModule)) {
    console.log(`  ${mod.padEnd(12)} ${st.passed}/${st.total} passed`)
  }

  const failed = results.filter((r) => !r.passed)
  if (failed.length > 0) {
    console.log('\nFailed cases:')
    for (const f of failed) {
      console.log(`  - [${f.id}] ${f.method} ${f.path} -> status=${f.status} retCode=${f.retCode} msg="${f.message}" (${f.errors.join('; ')})`)
    }
  }

  if (opts.comparePath) {
    const before = JSON.parse(fs.readFileSync(opts.comparePath, 'utf8'))
    const beforeMap = new Map((before.results || []).map((r) => [r.id, r]))
    const diffs = []
    for (const r of results) {
      const prev = beforeMap.get(r.id)
      if (!prev) continue
      const changed = []
      if (prev.status !== r.status) changed.push(`status: ${prev.status} -> ${r.status}`)
      if (prev.retCode !== r.retCode) changed.push(`retCode: ${prev.retCode} -> ${r.retCode}`)
      if (prev.message !== r.message) changed.push(`message: "${prev.message}" -> "${r.message}"`)
      if (prev.dataSummary !== r.dataSummary) changed.push(`data: ${prev.dataSummary} -> ${r.dataSummary}`)
      if (changed.length > 0) diffs.push({ id: r.id, changed })
    }
    console.log(`\nCompare vs ${opts.comparePath}: ${diffs.length} diff(s)`)
    for (const d of diffs) console.log(`  - [${d.id}] ${d.changed.join(', ')}`)
  }

  if (failed.length > 0 && !opts.recordOnly) process.exit(1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

