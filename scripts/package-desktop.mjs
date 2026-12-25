import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const DESKTOP_PKG_PATH = path.resolve('desktop/package.json')
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/

export const bumpPatchVersion = (version) => {
  const match = String(version || '')
    .trim()
    .match(SEMVER_RE)
  if (!match) throw new Error(`无效版本号：${version}（预期 X.Y.Z）`)
  const [, major, minor, patch] = match
  return `${major}.${minor}.${Number(patch) + 1}`
}

export const parsePackageArgs = (argv = []) => {
  let bump = 'patch'
  let explicitVersion = null
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--bump' && argv[i + 1]) {
      bump = argv[i + 1]
      i += 1
    } else if (arg.startsWith('--bump=')) {
      bump = arg.slice('--bump='.length)
    } else if (arg === '--version' && argv[i + 1]) {
      explicitVersion = argv[i + 1]
      i += 1
    } else if (arg.startsWith('--version=')) {
      explicitVersion = arg.slice('--version='.length)
    }
  }
  if (explicitVersion && !SEMVER_RE.test(explicitVersion)) {
    throw new Error(`--version 参数格式无效：${explicitVersion}（预期 X.Y.Z）`)
  }
  if (!['patch', 'none'].includes(bump)) {
    throw new Error(`不支持的 --bump 模式：${bump}（支持 patch 或 none）`)
  }
  return { bump, explicitVersion }
}

export const resolveDesktopOutputDir = (version) =>
  path.posix.join('dist-desktop', version)

const run = (command, args) => {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} 失败（退出码 ${result.status ?? 1}）`
    )
  }
}

const main = () => {
  const options = parsePackageArgs(process.argv.slice(2))
  const originalRaw = readFileSync(DESKTOP_PKG_PATH, 'utf8')
  const pkg = JSON.parse(originalRaw)
  const previousVersion = pkg.version
  const nextVersion =
    options.explicitVersion ||
    (options.bump === 'none'
      ? previousVersion
      : bumpPatchVersion(previousVersion))
  const outputDir = resolveDesktopOutputDir(nextVersion)
  const changed = nextVersion !== previousVersion

  console.log(
    `[desktop:package] 版本 ${previousVersion} -> ${nextVersion}，输出目录：${outputDir}`
  )

  if (changed) {
    pkg.version = nextVersion
    writeFileSync(DESKTOP_PKG_PATH, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8')
  }

  try {
    run('node', ['scripts/build-calendar-helper.mjs'])
    run('yarn', ['build'])
    run('./node_modules/.bin/electron-builder', [
      '--config',
      'desktop/electron-builder.cjs',
      '--publish',
      'never',
      `--config.directories.output=${outputDir}`,
    ])
    const appPath = path.resolve(
      outputDir,
      'mac-arm64',
      `${pkg.productName || 'Flock'}.app`
    )
    console.log(`[desktop:package] 打包完成：${appPath}`)
  } catch (error) {
    if (changed) {
      writeFileSync(DESKTOP_PKG_PATH, originalRaw, 'utf8')
      console.error(
        `[desktop:package] 已回滚 desktop/package.json 版本号至 ${previousVersion}`
      )
    }
    console.error(error.message)
    process.exit(1)
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main()
}
