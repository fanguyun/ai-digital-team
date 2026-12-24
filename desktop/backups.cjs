'use strict'

const { execFile } = require('node:child_process')
const { existsSync, readFileSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const { promisify } = require('node:util')

const runFile = promisify(execFile)
const hour = 60 * 60 * 1000

const createBackups = ({ runtime, dialog, log, run = runFile }) => {
  const settings = path.join(runtime.dataRoot, 'backup.json')
  const saved = existsSync(settings)
    ? JSON.parse(readFileSync(settings, 'utf8'))
    : {}
  let directory = process.env.PDT_BACKUP_DIR || saved.directory
  let lastSuccess = saved.directory === directory ? saved.lastSuccess || 0 : 0
  let pending
  const save = () =>
    writeFileSync(settings, JSON.stringify({ directory, lastSuccess }), {
      mode: 0o600,
    })
  const select = () => {
    if (pending) return false
    const [folder] =
      dialog.showOpenDialogSync({
        title: '选择已挂载的 NAS 备份目录，启用每日快照',
        properties: ['openDirectory'],
      }) || []
    if (!folder) return false
    directory = folder
    lastSuccess = 0
    save()
    return true
  }
  const execute = async () => {
    const { stdout } = await run(
      runtime.node,
      [path.join(runtime.runtimeRoot, 'scripts', 'sqlite-backup.mjs')],
      {
        cwd: runtime.runtimeRoot,
        env: {
          PATH: process.env.PATH,
          PDT_DATA_DIR: runtime.dataRoot,
          PDT_BACKUP_DIR: directory,
          PDT_BACKUP_KEEP: process.env.PDT_BACKUP_KEEP || '5',
        },
        timeout: 15 * 60 * 1000,
      }
    )
    lastSuccess = Date.now()
    save()
    log('快照完成 ' + stdout.trim())
    return stdout.trim()
  }
  const start = () => {
    pending ??= execute().finally(() => {
      pending = undefined
    })
    return pending
  }
  const manual = async () => {
    if (!directory && !select()) return
    try {
      const snapshot = await start()
      await dialog.showMessageBox({ message: '备份完成', detail: snapshot })
    } catch (error) {
      dialog.showErrorBox('备份失败', error.message)
    }
  }
  const check = () => {
    if (!directory || Date.now() - lastSuccess < 24 * hour) return
    return start().catch((error) => log('定时备份失败 ' + error.message))
  }
  const timer = setInterval(check, hour)
  timer.unref()
  return {
    manual,
    check,
    configure: () => {
      if (select()) void manual()
    },
    stop: async () => {
      clearInterval(timer)
      await pending?.catch((error) => log('备份失败 ' + error.message))
    },
  }
}

module.exports = { createBackups }
