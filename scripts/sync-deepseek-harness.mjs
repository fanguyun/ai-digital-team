import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadAgentManifest, repoRoot } from './agent-manifest.mjs'

const codexSkillsRoot = join(
  repoRoot,
  'plugins',
  'personal-digital-team',
  'skills'
)
const harnessRoot = join(repoRoot, 'dsh')
const harnessSkillsRoot = join(harnessRoot, 'skills')
const harnessScriptsRoot = join(harnessRoot, 'scripts')
const harnessRulesPath = join(harnessRoot, 'RULES.md')
const taskRuntimeSourcePath = join(repoRoot, 'scripts', 'task-runtime.mjs')
const taskRuntimeTargetPath = join(harnessScriptsRoot, 'task-runtime.mjs')
const runtimeTelemetrySourcePath = join(
  repoRoot,
  'scripts',
  'runtime-telemetry.mjs'
)
const runtimeTelemetryTargetPath = join(
  harnessScriptsRoot,
  'runtime-telemetry.mjs'
)

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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

export function buildHarnessRules(manifest) {
  const totalCount = manifest.agents.length
  const rows = manifest.agents.map((agent) => {
    const scope = stripTrailingPeriod(agent.scope)
    const trigger = stripTrailingPeriod(agent.trigger)
    const guidance =
      trigger && trigger !== scope && !scope.includes(trigger)
        ? `${scope}（触发：${trigger}）`
        : scope || trigger
    return `| ${escapeTableCell(agent.name)}（${escapeTableCell(agent.en)}） | \`${agent.slug}\` / \`/${agent.slug}\` | ${escapeTableCell(guidance)} |`
  })

  return [
    '# 个人数字团队（DeepSeek Harness 入口规则）',
    '',
    '> 本文件由 `scripts/sync-deepseek-harness.mjs` 根据 `agents/manifest.json` 自动生成，并通过 `dsh/cordis.patch.yml` 注入系统提示词，请勿手工编辑。',
    '',
    '## 入口与路由规则',
    '',
    '- 收到实质性任务时，先对照下方岗位索引表判断当前主责岗位，并优先通过 `skill` 工具加载对应岗位的 `<slug>` Skill（或响应用户显式 `/<slug>` 命令）以遵循完整岗位规则与统一交付协议。',
    '- 涉及职责重叠、多岗位协作或暂无法判断主责时，加载 `main-agent` Skill 按团队路由矩阵拆解并整合结果。',
    '- 普通寒暄或极简通用问答可直接回复，不为形式分工强行套用专业岗位。',
    '- 若当前工作区本身就是 `ai-digital-team` 源码仓库，优先读取仓库根目录 `AGENTS.md` 与 `agents/<slug>/AGENTS.md` 源文档，避免重复规则冲突。',
    '- 每次实质性回复首行必须保留路由说明：`本次使用：<子 Agent 或未使用子 Agent>；Skill：<实际使用的 Skill 名称或未使用 Skill>；原因：<一句话>`。',
    '',
    '## 公共边界',
    '',
    '- 涉及文件新增/修改/删除、配置变更、外部发布、发送或付费操作前，先展示变更计划并等待用户明确确认。',
    '- 本能力包不复制外部专项 Skill；引用本机全局 Skill（`~/.dsh/skills/` 或 `.agents/skills/`）前先核验存在性，缺失时说明并确认后再安装。',
    '- 不编造未执行的测试、构建或外部系统写入结果；不将密钥、令牌或个人凭证写入规则或日志。',
    '',
    `## 岗位索引（共 ${totalCount} 个）`,
    '',
    '| 岗位 | Skill / 命令 | 负责范围与触发场景 |',
    '| --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
}

function listLinkedSkillNames(manifest) {
  const names = new Set(manifest.agents.map((agent) => agent.slug))
  for (const agent of manifest.agents) {
    for (const skill of agent.skills) names.add(skill)
  }
  return [...names]
    .filter((name) => /^[a-z0-9][a-z0-9-]*$/.test(name))
    .sort((left, right) => right.length - left.length)
}

function transformSkill(source, slug, invocableNames) {
  let result = source.replace(
    /^> 插件导出说明：.*$/m,
    `> DeepSeek Harness 导出说明：本技能由同一岗位源自动生成；可通过 \`/${slug}\` 显式调用。`
  )

  result = result
    .replace(
      /^\s+- 需要确认当前插件包含哪些岗位时，.*$/m,
      '   - 需要确认当前能力包包含哪些岗位时，以本 Skill 的岗位清单和路由矩阵为准。'
    )
    .replace(
      /^\s+- 用户报告插件安装异常、岗位缺失或元数据显示不全时，.*$/m,
      '   - 用户报告安装异常、岗位缺失或元数据显示不全时，使用 Harness 插件管理器和 `dsh --dump-config` 检查 bundle 是否启用。'
    )
    .replace(
      /^10\. 如需检查插件自身完整性，可只读执行 .*$/m,
      '10. 如需检查能力包完整性，使用 Harness 插件管理器查看已启用 bundle；在源仓库中运行 `yarn check-deepseek-harness`。'
    )
    .replaceAll('~/.codex/skills', '~/.dsh/skills')

  for (const name of invocableNames) {
    result = result.replace(
      new RegExp(`\\$${escapeRegExp(name)}\\b`, 'g'),
      `/${name}`
    )
  }
  return result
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

export function syncDeepSeekHarness({
  log = console.log,
  dryRun = false,
} = {}) {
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
  const manifest = loadAgentManifest()
  const slugs = manifest.agents.map((agent) => agent.slug)
  const invocableNames = listLinkedSkillNames(manifest)

  if (!dryRun) {
    mkdirSync(harnessSkillsRoot, { recursive: true })
    mkdirSync(harnessScriptsRoot, { recursive: true })
  }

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
    writeIfChanged(harnessRulesPath, buildHarnessRules(manifest), log, {
      dryRun,
    }) || changed

  for (const slug of slugs) {
    const sourcePath = join(codexSkillsRoot, slug, 'SKILL.md')
    if (!existsSync(sourcePath)) {
      throw new Error(
        `缺少 Codex 插件导出: ${sourcePath.replace(`${repoRoot}/`, '')}`
      )
    }
    const targetDir = join(harnessSkillsRoot, slug)
    if (!dryRun) mkdirSync(targetDir, { recursive: true })
    const content = transformSkill(
      readFileSync(sourcePath, 'utf8'),
      slug,
      invocableNames
    )
    changed =
      writeIfChanged(join(targetDir, 'SKILL.md'), content, log, { dryRun }) ||
      changed
  }

  const entries = existsSync(harnessSkillsRoot)
    ? readdirSync(harnessSkillsRoot, { withFileTypes: true })
    : []
  for (const entry of entries) {
    if (
      !entry.isDirectory() ||
      entry.name.startsWith('.') ||
      slugs.includes(entry.name)
    )
      continue
    const path = join(harnessSkillsRoot, entry.name)
    if (dryRun) {
      log(`would remove stale Harness skill ${entry.name}`)
    } else {
      rmSync(path, { recursive: true, force: true })
      log(`removed stale Harness skill ${entry.name}`)
    }
    changed = true
  }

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
    console.error(
      '用法: node scripts/sync-deepseek-harness.mjs [--dry-run|--check]'
    )
    process.exitCode = 2
  } else {
    try {
      const dryRun = args.has('--dry-run') || args.has('--check')
      const changed = syncDeepSeekHarness({ dryRun })
      if (args.has('--check') && changed) {
        console.error(
          'DeepSeek Harness 技能与源目录不同步，请先运行 pnpm sync-team。'
        )
        process.exitCode = 1
      }
    } catch (error) {
      console.error(`DeepSeek Harness 同步失败: ${error.message}`)
      process.exitCode = 1
    }
  }
}
