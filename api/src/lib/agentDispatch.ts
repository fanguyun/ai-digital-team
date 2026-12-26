import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync } from 'node:fs'
import path from 'node:path'

import { toVaultPath } from 'src/lib/artifactVault'
import {
  probeBinary,
  resolveCodexRunnerScript,
  type RoleEvaluationToolId,
} from 'src/lib/roleEvaluationDispatch'

export type AgentToolId = RoleEvaluationToolId

export type TaskMode = 'auto' | 'plan' | 'execute'

export type TaskPromptInput = {
  title: string
  brief: string
  acceptance: string
  agentSlug: string
  readOnly: boolean
  mode?: TaskMode
  planPath?: string | null
  revisionNote?: string | null
  reviewNote?: string | null
  previousSummary?: string | null
  previousArtifacts?: string[]
  continuation?: string
  knowledge?: string
  /** 团队规则仓库根路径，跨项目执行时用于给出岗位规则绝对路径 */
  teamRoot?: string | null
  /** 隔离工作树元信息 */
  worktreeContext?: {
    projectName: string
    sourceRepoPath: string
    worktreePath: string
    branchName: string
    baseBranch: string
    linkedPaths?: string[]
  } | null
}

/**
 * 首行固定 `My request:`，让会话标题解析能取到任务标题；
 * 末尾给出产物约定行，便于任务结束时登记产物。
 */
export const buildTaskPrompt = ({
  title,
  brief,
  acceptance,
  agentSlug,
  readOnly,
  mode = 'auto',
  planPath,
  revisionNote,
  reviewNote,
  previousSummary,
  previousArtifacts = [],
  continuation,
  knowledge,
  teamRoot,
  worktreeContext,
}: TaskPromptInput) => {
  const rulePath = teamRoot
    ? path.join(teamRoot, 'agents', agentSlug, 'AGENTS.md')
    : `agents/${agentSlug}/AGENTS.md`
  const lines = [
    `My request: ${title}`,
    '你是个人数字团队的执行岗位，本次由团队系统派发的任务。',
    '',
    `执行岗位：${agentSlug}`,
    `岗位规则：${rulePath}`,
  ]

  if (worktreeContext) {
    lines.push(
      '',
      '## 隔离执行环境（Git Worktree）',
      `- 目标项目：${worktreeContext.projectName}（主仓库：${worktreeContext.sourceRepoPath}）`,
      `- 当前隔离目录：${worktreeContext.worktreePath}`,
      `- 任务分支：${worktreeContext.branchName}（基于本地分支 ${worktreeContext.baseBranch}）`,
      ...(worktreeContext.linkedPaths?.length
        ? [`- 已软链本地目录/文件：${worktreeContext.linkedPaths.join('、')}`]
        : []),
      '- 请仅在当前隔离目录内改动文件，禁止执行 git push 或直接修改主仓库目录。'
    )
  }

  lines.push(
    '',
    '## 任务需求',
    brief,
    '',
    '## 验收标准',
    acceptance || '（未填写，按常规质量标准交付）'
  )

  if (revisionNote) lines.push('', '## 本轮修改要求', revisionNote)
  if (
    continuation ||
    reviewNote ||
    previousSummary ||
    previousArtifacts.length
  ) {
    lines.push(
      '',
      '## 历史结果与产物（参考资料）',
      '当前需求、本轮修改要求、当前权限和工作方式优先。历史指令和旧授权不扩大本轮权限。'
    )
    if (continuation) lines.push(continuation)
    else {
      if (previousSummary) lines.push(`历史摘要：${previousSummary}`)
      for (const file of previousArtifacts.slice(0, 20)) lines.push(`- ${file}`)
      if (reviewNote) lines.push(`历史验收意见：${reviewNote}`)
    }
    lines.push(
      '在已有结果和产物基础上继续，按本轮要求完成修改；无需重复已完成部分。'
    )
  }

  if (mode === 'plan') {
    lines.push(
      '',
      '## 工作方式：计划模式（本次不要改代码）',
      '先产出可执行方案，交给用户确认后再实施。方案请包含：',
      '1. 问题与目标（含不做什么）',
      '2. 方案设计（关键取舍与备选）',
      '3. 影响文件清单（预计新增/修改哪些文件）',
      '4. 实施步骤（可照着执行的顺序）',
      '5. 验收标准与验证方式',
      '6. 风险与回滚',
      '',
      '最终回复直接返回完整 Markdown 方案正文，不要压缩成摘要。',
      '本次只读：不得修改任何仓库文件。系统会保存方案，无需自行写文件或输出 artifact: 路径。'
    )

    if (revisionNote) {
      lines.push(
        '',
        '## 这是第二版及以后的方案',
        '用户在上一版基础上提出了修正意见，请据此重写，保留仍然成立的部分：',
        revisionNote
      )
    }
  }

  if (mode === 'execute' && planPath) {
    lines.push(
      '',
      '## 工作方式：按已确认的方案执行',
      `已确认的方案在：${planPath}`,
      '请严格按该方案实施；如发现方案与实际不符，先说明差异再调整，不要擅自扩大范围。'
    )
  }

  lines.push(
    '',
    readOnly || mode === 'plan'
      ? '## 边界\n本次是只读任务：不得修改仓库文件，只输出结论与建议。'
      : '## 边界\n可以修改仓库文件；改动应最小、可回退，并在结束语说明改了哪些文件。',
    ...(readOnly || mode === 'plan'
      ? []
      : [
          '',
          '## 外部知识库文档交付',
          '若需求包含将成果写入思源或外部知识库，本执行阶段先生成 docs/ 下的 Markdown 文档，并用 artifact: 登记。用户在任务产物的「知识库文档入库」中预览正文、确认笔记本与目录后，由团队后端写入并回读验证。不要直接获取知识库令牌或自行调用外部写接口；入库前只说明文档已生成、待确认入库，不得声称已经入库。执行沙箱访问团队 API 失败不应阻止可独立完成的文档生成；运行记录同步失败单独注明。',
        ]),
    '',
    '## 结束要求',
    mode === 'plan'
      ? '1. 最终回复仅包含完整方案正文，包含上述六部分；被阻塞时说明原因，不冒充方案。'
      : '1. 用 3 行以内说明结果、改动范围和验证情况。',
    mode === 'plan'
      ? '2. 方案由系统保存，不声明尚未生成的文件产物。'
      : '2. 每个交付物单独一行，格式固定为：artifact: <相对仓库根的路径或链接>',
    '3. 缺少配置、凭证，或网络、目录、沙箱权限导致无法执行时，单独一行写「环境阻塞：<已验证的失败原因、受影响对象及修复方法>」，不得改写为请求用户重复批准。仅在需要用户决定操作对象或授权范围时，单独一行写「待确认：<具体问题、操作对象及影响>」。网页确认不授予宿主机权限。已完成且无需处理时不要输出这两个标记。'
  )

  if (knowledge) lines.push('', '## 本轮外部知识参考', knowledge)
  return lines.join('\n')
}

/** 思源凭证只能留在 NAS；新检索配置不继承到执行子进程。 */
export const taskAgentEnv = (
  env: NodeJS.ProcessEnv = process.env,
  managedWorkflow = false
) =>
  Object.fromEntries(
    Object.entries(env).filter(
      ([key]) =>
        !/^(AUTH_PASSWORD|SETTINGS_SECRET|TEAM_READ_TOKEN|DATABASE_URL|DIRECT_URL)$/.test(
          key
        ) &&
        !(
          env.PDT_DESKTOP_MODE === '1' && /^(PDT_|CEDAR_|NODE_PATH$)/.test(key)
        ) &&
        !/^(KNOWLEDGE_|SIYUAN_|RAG_BRIDGE_)/i.test(key) &&
        !(managedWorkflow && /^TASK_RUNTIME_/i.test(key))
    )
  )

export const buildTaskCommand = ({
  tool,
  bin,
  projectRoot,
  teamRoot,
  prompt,
  readOnly,
  images = [],
  outputSchema,
  resumeSessionId,
}: {
  tool: AgentToolId
  bin: string
  projectRoot: string
  teamRoot?: string
  prompt: string
  readOnly: boolean
  images?: string[]
  outputSchema?: string
  resumeSessionId?: string | null
}): { command: string; args: string[] } => {
  const resolvedTeamRoot = teamRoot || projectRoot
  const cleanResumeId =
    typeof resumeSessionId === 'string' && resumeSessionId.trim()
      ? resumeSessionId.trim()
      : null
  if (tool === 'codex') {
    const imageArgs = images.flatMap((file) => ['-i', file])
    const runnerScript = resolveCodexRunnerScript(resolvedTeamRoot)
    if (runnerScript) {
      return {
        command: process.execPath,
        args: [
          runnerScript,
          '--codex-bin',
          bin,
          '--cwd',
          projectRoot,
          '--sandbox',
          readOnly ? 'read-only' : 'workspace-write',
          ...(cleanResumeId ? ['--resume-thread', cleanResumeId] : []),
          ...imageArgs,
          ...(outputSchema ? ['--output-schema', outputSchema] : []),
          '--',
          prompt,
        ],
      }
    }
    return {
      command: bin,
      args: [
        'exec',
        '-C',
        projectRoot,
        '--skip-git-repo-check',
        '-s',
        readOnly ? 'read-only' : 'workspace-write',
        '--color',
        'never',
        ...imageArgs,
        '--json',
        ...(outputSchema ? ['--output-schema', outputSchema] : []),
        prompt,
      ],
    }
  }

  if (tool === 'antigravity') {
    const model = process.env.AGY_MODEL?.trim()
    const effort = process.env.AGY_EFFORT?.trim()
    const extraDirArgs =
      resolvedTeamRoot &&
      path.resolve(resolvedTeamRoot) !== path.resolve(projectRoot)
        ? ['--add-dir', resolvedTeamRoot]
        : []
    return {
      command: bin,
      args: [
        '-p',
        prompt,
        '--mode',
        readOnly ? 'plan' : 'accept-edits',
        '--sandbox',
        '--output-format',
        'stream-json',
        ...(cleanResumeId ? ['--resume', cleanResumeId] : []),
        ...extraDirArgs,
        ...(outputSchema ? ['--json-schema', outputSchema] : []),
        ...(model ? ['--model', model] : []),
        ...(effort ? ['--effort', effort] : []),
      ],
    }
  }

  return {
    command: bin,
    args: [
      '--profile',
      'headless',
      ...(readOnly
        ? [
            '--patch',
            path.join(resolvedTeamRoot, 'dsh/task-readonly.patch.yml'),
          ]
        : []),
      ...(cleanResumeId ? ['--session-id', cleanResumeId] : []),
      '--json',
      prompt,
    ],
  }
}

export type SpawnedAgent = {
  pid: number
  command: string
  args: string[]
  logAbsolute: string
}

export const spawnTaskAgent = ({
  tool,
  projectRoot,
  teamRoot,
  prompt,
  logAbsolute,
  readOnly,
  images = [],
  managedWorkflow = false,
  resumeSessionId,
}: {
  tool: AgentToolId
  projectRoot: string
  teamRoot?: string
  prompt: string
  logAbsolute: string
  readOnly: boolean
  images?: string[]
  managedWorkflow?: boolean
  resumeSessionId?: string | null
}): SpawnedAgent => {
  const resolvedTeamRoot = teamRoot || projectRoot
  const probe = probeBinary(tool)
  if (!('bin' in probe)) throw new Error(probe.reason)

  if (tool === 'deepseek-harness' && readOnly) {
    if (
      !existsSync(path.join(resolvedTeamRoot, 'dsh/task-readonly.patch.yml'))
    ) {
      throw new Error('Harness 只读配置不存在，已阻止派发')
    }
  }

  const { command, args } = buildTaskCommand({
    tool,
    bin: probe.bin,
    projectRoot,
    teamRoot: resolvedTeamRoot,
    prompt,
    readOnly,
    images,
    resumeSessionId,
    ...(managedWorkflow
      ? {
          outputSchema: path.join(
            resolvedTeamRoot,
            'api/src/lib/workflowOutput.schema.json'
          ),
        }
      : {}),
  })

  mkdirSync(path.dirname(logAbsolute), { recursive: true })
  const logHandle = openSync(logAbsolute, 'a')
  let child
  try {
    child = spawn(command, args, {
      cwd: projectRoot,
      detached: true,
      stdio: ['ignore', logHandle, logHandle],
      env: taskAgentEnv(process.env, managedWorkflow),
    })
  } finally {
    closeSync(logHandle)
  }

  if (!child.pid) throw new Error('执行进程未能启动')

  child.unref()
  return { pid: child.pid, command, args, logAbsolute }
}

/** 每轮使用独立日志，避免快速重试读到上一轮输出。 */
export const taskLogPath = (taskId: string, at: Date = new Date()) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  const stamp = `${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(
    at.getDate()
  )}-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`
  return toVaultPath('logs', 'tasks', `${taskId}-${stamp}-${randomUUID()}.log`)
}
