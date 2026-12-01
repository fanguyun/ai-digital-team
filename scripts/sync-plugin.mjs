import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadAgentManifest } from './agent-manifest.mjs'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(scriptDir, '..')
const home = process.env.HOME || process.env.USERPROFILE || repoRoot
const agentsRoot = join(repoRoot, 'agents')
const pluginRoot = join(repoRoot, 'plugins', 'personal-digital-team')
const skillsRoot = join(pluginRoot, 'skills')
const pluginScriptsRoot = join(pluginRoot, 'scripts')
const pluginJsonPath = join(pluginRoot, '.codex-plugin', 'plugin.json')
const globalAgentsSnippetPath = join(pluginRoot, 'GLOBAL_AGENTS_SNIPPET.md')
const taskRuntimeSourcePath = join(repoRoot, 'scripts', 'task-runtime.mjs')
const taskRuntimeTargetPath = join(pluginScriptsRoot, 'task-runtime.mjs')
const runtimeTelemetrySourcePath = join(
  repoRoot,
  'scripts',
  'runtime-telemetry.mjs'
)
const runtimeTelemetryTargetPath = join(
  pluginScriptsRoot,
  'runtime-telemetry.mjs'
)
const routingMatrixPath = join(agentsRoot, 'ROUTING_MATRIX.md')
const deliveryProtocolPath = join(agentsRoot, 'DELIVERY_PROTOCOL.md')
const defaultValidatorPath = join(
  home,
  '.codex',
  'skills',
  '.system',
  'plugin-creator',
  'scripts',
  'validate_plugin.py'
)
const validatorPath = process.env.PLUGIN_VALIDATOR_PATH || defaultValidatorPath

function quote(value) {
  return JSON.stringify(value)
}

function extractTitle(markdown, fallback) {
  const match = markdown.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : fallback
}

function extractSummary(markdown, fallback) {
  const match = markdown.match(/^>\s*(.+)$/m)
  return match ? match[1].trim() : fallback
}

function withoutTopHeading(markdown) {
  return markdown.trim().replace(/^#\s+.+\n+/, '')
}

function readSharedDocument(path, label) {
  if (!existsSync(path))
    throw new Error(`缺少${label}: ${path.replace(`${repoRoot}/`, '')}`)
  return transformBody(withoutTopHeading(readFileSync(path, 'utf8')))
}

function transformBody(body) {
  return body
    .replace(
      /`\.\.\/ROUTING_MATRIX\.md`/g,
      '本 Skill 后附的“团队路由矩阵（共享规则）”'
    )
    .replace(
      /`\.\.\/DELIVERY_PROTOCOL\.md`/g,
      '本 Skill 后附的“团队统一交付协议（共享规则）”'
    )
    .replace(
      /`agents\/DELIVERY_PROTOCOL\.md`/g,
      '“团队统一交付协议（共享规则）”'
    )
    .replace(/\.\.\/\.\.\/scripts\//g, '__PLUGIN_SCRIPTS__/')
    .replace(/\.\.\/([a-z0-9-]+)\/AGENTS\.md/g, (_, slug) => `$${slug}`)
    .replace(/\.\.\/([a-z0-9-]+)\//g, (_, slug) => `$${slug}`)
    .replace(
      /agents\/([a-z0-9-]+)\/\.agents\/skills\/([a-z0-9-]+)/g,
      (_, _agent, skill) => `$${skill}`
    )
    .replace(/\.agents\/skills\/([a-z0-9-]+)/g, (_, skill) => `$${skill}`)
    .replace(
      /(?<!\.)agents\/([a-z0-9-]+)\/AGENTS\.md/g,
      (_, slug) => `$${slug}`
    )
    .replace(/(?<!\.)agents\/([a-z0-9-]+)\//g, (_, slug) => `$${slug}`)
    .replace(/__PLUGIN_SCRIPTS__\//g, '../../scripts/')
}

function escapeTableCell(value) {
  return String(value ?? '')
    .replaceAll('|', '\\|')
    .replace(/\r?\n/g, ' ')
    .trim()
}

function stripTrailingPeriod(value) {
  return String(value ?? '')
    .trim()
    .replace(/[。.]$/, '')
}

export function buildSkillDescription(agent, fallbackSummary, totalCount) {
  const base = stripTrailingPeriod(fallbackSummary || agent?.role || '')
  if (agent?.slug === 'main-agent') {
    return `个人数字团队默认总入口与自动任务路由器：根据目标自动匹配 ${totalCount} 个数字员工岗位（代码、UI设计、产品、测试安全、AI应用、运维、研究、内容、销售、财务、投资、学习、健康、法务、日程等），协调跨岗位协作并按统一交付协议输出首行路由说明。未明确指定岗位时默认优先调用。`
  }

  const trigger = stripTrailingPeriod(agent?.trigger || agent?.scope || '')
  if (!trigger) return `${base}。`
  if (base.includes(trigger)) return `${base}。`
  return `${base}。适用场景：${trigger}。`
}

export function buildCodexGlobalAgentsSnippet(manifest) {
  const totalCount = manifest.agents.length
  const specialistCount = Math.max(0, totalCount - 1)
  const rows = manifest.agents.map((agent) => {
    const scope = stripTrailingPeriod(agent.scope)
    const trigger = stripTrailingPeriod(agent.trigger)
    const guidance =
      trigger && trigger !== scope && !scope.includes(trigger)
        ? `${scope}（触发：${trigger}）`
        : scope || trigger
    return `| ${escapeTableCell(agent.name)}（${escapeTableCell(agent.en)}） | \`$${agent.slug}\` | ${escapeTableCell(guidance)} |`
  })

  return [
    '## 个人数字团队默认入口（Codex 全局路由规则）',
    '',
    '> 本片段由 `scripts/sync-plugin.mjs` 根据 `agents/manifest.json` 自动生成，可直接复制到 `~/.codex/AGENTS.md`（替换旧版「个人数字团队默认入口」段落）。',
    '',
    '### 入口与路由规则',
    '',
    '- 后续工作线程默认以 `@个人数字团队`（`personal-digital-team` 插件）作为任务入口；简单寒暄或纯通用问答可直接回答，实质性任务按下方岗位索引表路由。',
    `- 为保持 Skill 列表精简，其余 ${specialistCount} 个专业岗位未开启隐式调用；收到明确属于单个岗位的任务时，先对照下表识别主责岗位并直接调用对应 \`$<slug>\` Skill，避免漏路由。`,
    '- 涉及职责重叠、多岗位协作或暂无法判断主责时，调用 `$main-agent` 按团队路由矩阵拆解并整合结果。',
    '- 若当前工作区本身就是 `ai-digital-team` 源码仓库，优先读取仓库根目录 `AGENTS.md` 与 `agents/<slug>/AGENTS.md` 源文档，避免重复规则冲突。',
    '- 每次实质性回复首行必须保留路由说明：`本次使用：<子 Agent 或未使用子 Agent>；Skill：<实际使用的 Skill 名称或未使用 Skill>；原因：<一句话>`。',
    '',
    '### 公共边界',
    '',
    '- 涉及文件新增/修改/删除、配置变更、外部发布、发送或付费操作前，先展示变更计划并等待用户明确确认。',
    '- 工程类任务默认遵循 `base-guidelines`，冲突时以更具体的岗位或仓库规则为准。',
    '- 目标项目缺少 `.agents/skills` 软链接或所需外部专项 Skill 时，先说明缺失项、拟执行的安装动作与影响范围，获得确认后再处理。',
    '',
    `### 岗位索引（共 ${totalCount} 个）`,
    '',
    '| 岗位 | 调用标识 | 负责范围与触发场景 |',
    '| --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
}

function writeIfChanged(path, content, log, { dryRun = false } = {}) {
  if (existsSync(path) && readFileSync(path, 'utf8') === content) return false
  if (dryRun) {
    log(`would sync ${path.replace(`${repoRoot}/`, '')}`)
    return true
  }
  writeFileSync(path, content, 'utf8')
  log(`synced ${path.replace(`${repoRoot}/`, '')}`)
  return true
}

function bumpPluginVersion(log, count, { dryRun = false } = {}) {
  if (!existsSync(pluginJsonPath)) {
    log(`skip version bump: ${pluginJsonPath} not found`)
    return
  }

  const manifest = JSON.parse(readFileSync(pluginJsonPath, 'utf8'))
  const oldVersion = manifest.version || '0.1.0'
  const baseVersion = oldVersion.split('+')[0]
  const stamp = Date.now().toString()
  const nextVersion = `${baseVersion}+codex.${stamp}`

  manifest.version = nextVersion
  manifest.description = `个人数字团队：默认入口、任务路由与 ${count} 个岗位 Agent 的插件化能力包。`
  manifest.interface = {
    ...(manifest.interface || {}),
    shortDescription: `一键调用 ${count} 个数字员工岗位。`,
    longDescription: `个人数字团队插件，把默认入口、任务路由和 ${count} 个岗位 Agent 打包为可在 Codex 中复用和调度的能力包。`,
  }
  if (dryRun) {
    log(`would bump version ${oldVersion} -> ${nextVersion}`)
    return
  }
  writeFileSync(
    pluginJsonPath,
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  )
  log(`version ${oldVersion} -> ${nextVersion}`)
}

function validatePlugin(log) {
  if (!existsSync(validatorPath)) {
    log(`skip validation: ${validatorPath} not found`)
    return
  }

  const result = spawnSync('python3', [validatorPath, pluginRoot], {
    encoding: 'utf8',
  })

  if (result.status !== 0) {
    const message = [result.stdout, result.stderr].filter(Boolean).join('\n')
    throw new Error(
      message || `plugin validation failed with status ${result.status}`
    )
  }

  const output = (result.stdout || '').trim()
  if (output) log(output)
}

export function syncPlugin({ log = console.log, dryRun = false } = {}) {
  if (!existsSync(taskRuntimeSourcePath)) {
    throw new Error(
      `缺少任务运行时 CLI: ${taskRuntimeSourcePath.replace(`${repoRoot}/`, '')}`
    )
  }
  if (!existsSync(runtimeTelemetrySourcePath)) {
    throw new Error(
      `缺少运行时遥测适配器: ${runtimeTelemetrySourcePath.replace(`${repoRoot}/`, '')}`
    )
  }
  if (!dryRun) {
    mkdirSync(skillsRoot, { recursive: true })
    mkdirSync(pluginScriptsRoot, { recursive: true })
  }

  const manifest = loadAgentManifest()
  const agents = manifest.agents
  const slugs = agents.map((agent) => agent.slug)
  const routingMatrix = readSharedDocument(routingMatrixPath, '路由矩阵')
  const deliveryProtocol = readSharedDocument(
    deliveryProtocolPath,
    '统一交付协议'
  )
  let changed = writeIfChanged(
    taskRuntimeTargetPath,
    readFileSync(taskRuntimeSourcePath, 'utf8'),
    log,
    { dryRun }
  )
  changed =
    writeIfChanged(
      runtimeTelemetryTargetPath,
      readFileSync(runtimeTelemetrySourcePath, 'utf8'),
      log,
      { dryRun }
    ) || changed

  changed =
    writeIfChanged(
      globalAgentsSnippetPath,
      buildCodexGlobalAgentsSnippet(manifest),
      log,
      { dryRun }
    ) || changed

  for (const agent of agents) {
    const { slug } = agent
    const sourcePath = join(agentsRoot, slug, 'AGENTS.md')
    if (!existsSync(sourcePath)) continue

    const source = readFileSync(sourcePath, 'utf8')
    const title = extractTitle(source, slug)
    const summary = extractSummary(source, title)
    const description = buildSkillDescription(agent, summary, agents.length)
    const body = transformBody(source.trim())

    const sharedSections = []
    if (slug === 'main-agent') {
      sharedSections.push('## 团队路由矩阵（共享规则）', '', routingMatrix, '')
    }
    sharedSections.push(
      '## 团队统一交付协议（共享规则）',
      '',
      deliveryProtocol,
      ''
    )

    const skillContent = [
      '---',
      `name: ${slug}`,
      `description: ${quote(description)}`,
      'disable-model-invocation: false',
      '---',
      '',
      `> 插件导出说明：本技能由仓库 \`agents/${slug}/AGENTS.md\` 导出，并由同步脚本生成。插件模式下请通过 \`$${slug}\` 调用其他岗位；原始 \`../\` 路径已转换为 skill 调用。`,
      '',
      body,
      '',
      ...sharedSections,
    ].join('\n')

    const skillDir = join(skillsRoot, slug)
    const agentsDir = join(skillDir, 'agents')
    if (!dryRun) mkdirSync(agentsDir, { recursive: true })
    const shortDescription =
      summary.length > 64 ? `${summary.slice(0, 63)}…` : summary

    changed =
      writeIfChanged(join(skillDir, 'SKILL.md'), skillContent, log, {
        dryRun,
      }) || changed

    const agentYaml = [
      'interface:',
      `  display_name: ${quote(title)}`,
      `  short_description: ${quote(shortDescription)}`,
      `  default_prompt: ${quote(`使用 $${slug} 处理对应职责，并在需要时与其他数字团队岗位协作。`)}`,
      'policy:',
      `  allow_implicit_invocation: ${slug === 'main-agent'}`,
      '',
    ].join('\n')

    changed =
      writeIfChanged(join(agentsDir, 'openai.yaml'), agentYaml, log, {
        dryRun,
      }) || changed
  }

  const pluginSkillEntries = existsSync(skillsRoot)
    ? readdirSync(skillsRoot, { withFileTypes: true })
    : []
  for (const entry of pluginSkillEntries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    if (slugs.includes(entry.name)) continue

    if (dryRun) {
      log(`would remove stale skill ${entry.name}`)
    } else {
      rmSync(join(skillsRoot, entry.name), { recursive: true, force: true })
      log(`removed stale skill ${entry.name}`)
    }
    changed = true
  }

  if (changed) bumpPluginVersion(log, slugs.length, { dryRun })
  validatePlugin(log)
  return changed
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
  const args = new Set(process.argv.slice(2))
  const supportedArgs = new Set(['--dry-run', '--check'])
  const unknownArgs = [...args].filter((arg) => !supportedArgs.has(arg))
  if (unknownArgs.length > 0) {
    console.error(`未知参数: ${unknownArgs.join(', ')}`)
    console.error('用法: node scripts/sync-plugin.mjs [--dry-run|--check]')
    process.exitCode = 2
  } else {
    const dryRun = args.has('--dry-run') || args.has('--check')
    const changed = syncPlugin({ dryRun })
    if (args.has('--check') && changed) {
      console.error('插件与源目录不同步，请先运行 pnpm sync-plugin。')
      process.exitCode = 1
    }
  }
}
