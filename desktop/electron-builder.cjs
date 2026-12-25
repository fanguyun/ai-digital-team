'use strict'

const { copyFile } = require('node:fs/promises')
const path = require('node:path')

const { productName } = require('./package.json')

module.exports = {
  appId: 'com.fanguyun.personal-digital-team',
  productName,
  directories: { app: 'desktop', output: 'dist-desktop' },
  electronDist: 'node_modules/electron/dist',
  files: [
    '*.cjs',
    'FlockTemplate*.png',
    '!*.test.cjs',
    '!electron-builder.cjs',
    'package.json',
    '!node_modules{,/**/*}',
  ],
  npmRebuild: false,
  extraResources: [
    { from: process.execPath, to: 'pdt-runtime/bin/node' },
    { from: 'desktop/bin', to: 'pdt-runtime/bin', filter: ['flock-calendar'] },
    {
      from: '.',
      to: 'pdt-workspace',
      filter: [
        'AGENTS.md',
        'agents/manifest.json',
        'agents/*.md',
        'agents/*/AGENTS.md',
        'scripts/agent-manifest.mjs',
        'scripts/capability-health.mjs',
        'scripts/capability-schema.mjs',
        'scripts/codex-appserver-run.mjs',
        'scripts/runtime-telemetry.mjs',
        'scripts/task-runtime.mjs',
        'dsh/task-readonly.patch.yml',
      ],
    },
    {
      from: 'node_modules',
      to: 'pdt-runtime/node_modules',
      filter: [
        '**/*',
        '!{api,web,electron,electron-builder,app-builder-bin,@electron}{,/**/*}',
        '!**/.*',
        '!**/.*/**/*',
        '!**/*.sqlite',
        '!**/*.sqlite-wal',
        '!**/*.sqlite-shm',
        '!**/*.sqlite-journal',
      ],
    },
    {
      from: '.',
      to: 'pdt-runtime',
      filter: [
        'api/dist/**/*',
        'api/db/generated/**/*',
        'api/db/migrations-sqlite/**/*',
        'api/db/schema*.prisma',
        'api/db/sqlite-*.cjs',
        'api/package.json',
        'web/dist/**/*',
        'web/package.json',
        'desktop/serve.cjs',
        'scripts/codex-appserver-run.mjs',
        'scripts/runtime-telemetry.mjs',
        'scripts/sqlite-*.mjs',
        'cedar.toml',
        '!**/.env*',
        '!**/*.sqlite',
        '!**/*.sqlite-wal',
        '!**/*.sqlite-shm',
        '!**/*.sqlite-journal',
      ],
    },
  ],
  async afterPack({ appOutDir, packager }) {
    const resources = path.join(
      appOutDir,
      packager.appInfo.productFilename + '.app',
      'Contents',
      'Resources'
    )
    await copyFile(
      path.resolve(__dirname, '../package.json'),
      path.join(resources, 'pdt-runtime', 'package.json')
    )
  },
  mac: {
    icon: 'desktop/Flock.icns',
    category: 'public.app-category.productivity',
    target: ['dir'],
    identity: '-',
    entitlements: 'desktop/entitlements.mac.plist',
    entitlementsInherit: 'desktop/entitlements.mac.plist',
    extendInfo: {
      NSCalendarsUsageDescription:
        'Flock 需要读取和写入你的本地日历以展示日程、检测时间冲突并保存排期。',
      NSCalendarsFullAccessUsageDescription:
        'Flock 需要读取和写入你的本地日历以展示日程、检测时间冲突并保存排期。',
    },
  },
}
