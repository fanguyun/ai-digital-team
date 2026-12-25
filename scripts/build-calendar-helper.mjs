#!/usr/bin/env node

import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'

const force = process.argv.includes('--force')
const sourcePath = path.resolve('scripts/macos/flock-calendar.swift')
const infoPlistPath = path.resolve('scripts/macos/flock-calendar-Info.plist')
const entitlementsPath = path.resolve('desktop/entitlements.mac.plist')
const outputDir = path.resolve('desktop/bin')
const outputPath = path.join(outputDir, 'flock-calendar')

if (process.platform !== 'darwin') {
  console.log('[calendar-helper] 非 macOS 平台，跳过编译 flock-calendar')
  process.exit(0)
}

if (!existsSync(sourcePath)) {
  throw new Error(`未找到 Swift 源码：${sourcePath}`)
}

if (!force && existsSync(outputPath)) {
  const binTime = statSync(outputPath).mtimeMs
  const latestInputTime = Math.max(
    statSync(sourcePath).mtimeMs,
    existsSync(infoPlistPath) ? statSync(infoPlistPath).mtimeMs : 0,
    existsSync(entitlementsPath) ? statSync(entitlementsPath).mtimeMs : 0
  )
  if (binTime >= latestInputTime) {
    console.log(
      '[calendar-helper] desktop/bin/flock-calendar 已是最新，跳过编译'
    )
    process.exit(0)
  }
}

mkdirSync(outputDir, { recursive: true })
execFileSync(
  'swiftc',
  [
    '-O',
    '-framework',
    'EventKit',
    '-framework',
    'Foundation',
    ...(existsSync(infoPlistPath)
      ? [
          '-Xlinker',
          '-sectcreate',
          '-Xlinker',
          '__TEXT',
          '-Xlinker',
          '__info_plist',
          '-Xlinker',
          infoPlistPath,
        ]
      : []),
    sourcePath,
    '-o',
    outputPath,
  ],
  { stdio: 'inherit' }
)
chmodSync(outputPath, 0o755)
if (existsSync(entitlementsPath)) {
  execFileSync(
    'codesign',
    ['--force', '--sign', '-', '--entitlements', entitlementsPath, outputPath],
    { stdio: 'inherit' }
  )
}
console.log(`[calendar-helper] 编译并签名完成：${outputPath}`)
