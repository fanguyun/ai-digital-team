import {
  buildTaskCommand,
  buildTaskPrompt,
  taskAgentEnv,
} from './agentDispatch'

describe('buildTaskCommand', () => {
  it('uses codex-appserver-run.mjs with -i images by default for codex', () => {
    const { command, args } = buildTaskCommand({
      tool: 'codex',
      bin: '/opt/codex',
      projectRoot: '/repo',
      prompt: 'do it',
      readOnly: false,
      images: ['/repo/a.png', '/repo/b.png'],
    })

    expect(command).toBe(process.execPath)
    expect(args[0]).toMatch(/scripts\/codex-appserver-run\.mjs$/)
    expect(args).toContain('--codex-bin')
    expect(args).toContain('/opt/codex')
    expect(args).toContain('--sandbox')
    expect(args).toContain('workspace-write')
    expect(args.filter((arg) => arg === '-i')).toHaveLength(2)
    expect(args).toContain('/repo/a.png')
    expect(args[args.length - 1]).toBe('do it')
  })

  it('falls back to codex exec when PDT_CODEX_DISPATCH_MODE=exec', () => {
    const prev = process.env.PDT_CODEX_DISPATCH_MODE
    process.env.PDT_CODEX_DISPATCH_MODE = 'exec'
    try {
      const { command, args } = buildTaskCommand({
        tool: 'codex',
        bin: '/opt/codex',
        projectRoot: '/repo',
        prompt: 'do it',
        readOnly: true,
        images: ['/repo/a.png'],
      })
      expect(command).toBe('/opt/codex')
      expect(args[0]).toBe('exec')
      expect(args).toContain('read-only')
      expect(args).toContain('/repo/a.png')
      expect(args[args.length - 1]).toBe('do it')
    } finally {
      if (prev === undefined) delete process.env.PDT_CODEX_DISPATCH_MODE
      else process.env.PDT_CODEX_DISPATCH_MODE = prev
    }
  })

  it('pins dsh read-only tasks to the task-specific sandbox overlay', () => {
    const { args } = buildTaskCommand({
      tool: 'deepseek-harness',
      bin: '/opt/dsh',
      projectRoot: '/repo',
      prompt: 'do it',
      readOnly: true,
      images: ['/repo/a.png'],
    })

    expect(args).toEqual([
      '--profile',
      'headless',
      '--patch',
      '/repo/dsh/task-readonly.patch.yml',
      '--json',
      'do it',
    ])
  })

  it('keeps writable dsh tasks on their existing profile', () => {
    expect(
      buildTaskCommand({
        tool: 'deepseek-harness',
        bin: '/opt/dsh',
        projectRoot: '/repo',
        prompt: 'implement',
        readOnly: false,
      }).args
    ).toEqual(['--profile', 'headless', '--json', 'implement'])
  })
})

describe('buildTaskPrompt', () => {
  const base = {
    title: '重构登录页',
    brief: '去掉重复文案',
    acceptance: '空状态可用',
    agentSlug: 'main-agent',
    readOnly: false,
  }

  it('carries previous run context when re-dispatching', () => {
    const prompt = buildTaskPrompt({
      ...base,
      reviewNote: '缺少验证说明',
      previousSummary: '已改完登录页结构',
      previousArtifacts: ['docs/design/login.md'],
    })

    expect(prompt.split('\n')[0]).toBe('My request: 重构登录页')
    expect(prompt).toContain('历史结果与产物')
    expect(prompt).toContain('已改完登录页结构')
    expect(prompt).toContain('docs/design/login.md')
    expect(prompt).toContain('历史验收意见：缺少验证说明')
    expect(prompt).not.toContain('打回原因')
  })

  it('omits previous section on first dispatch', () => {
    const prompt = buildTaskPrompt(base)
    expect(prompt).not.toContain('历史结果与产物')
  })

  it('returns the full plan without asking a read-only agent to write it', () => {
    const prompt = buildTaskPrompt({ ...base, mode: 'plan' })
    expect(prompt).toContain('最终回复直接返回完整 Markdown 方案正文')
    expect(prompt).not.toContain('用 3 行以内')
    expect(prompt).not.toContain('可以修改仓库文件')
    expect(prompt).not.toContain('方案写到')
  })

  it('keeps artifact convention line', () => {
    expect(buildTaskPrompt(base)).toContain(
      'artifact: <相对仓库根的路径或链接>'
    )
  })

  it('delivers local documents for user-confirmed backend knowledge publication', () => {
    const prompt = buildTaskPrompt({
      ...base,
      mode: 'execute',
      readOnly: false,
    })
    expect(prompt).toContain('先生成 docs/ 下的 Markdown 文档')
    expect(prompt).toContain('由团队后端写入并回读验证')
    expect(prompt).toContain('不得声称已经入库')
    expect(buildTaskPrompt({ ...base, readOnly: true })).not.toContain(
      '## 外部知识库文档交付'
    )
  })

  it('uses the same knowledge prompt for both tools without changing approval or read-only rules', () => {
    const prompt = buildTaskPrompt({
      ...base,
      mode: 'plan',
      knowledge: '[KB-1] 外部资料',
    })
    expect(prompt).toContain('本次只读：不得修改任何仓库文件')
    expect(prompt).toContain('[KB-1] 外部资料')
    for (const tool of ['codex', 'deepseek-harness'] as const) {
      expect(
        buildTaskCommand({
          tool,
          bin: tool,
          projectRoot: '/repo',
          prompt,
          readOnly: true,
        }).args.at(-1)
      ).toBe(prompt)
    }
    expect(
      buildTaskPrompt({
        ...base,
        mode: 'execute',
        planPath: 'plan.md',
        knowledge: '[KB-1]',
      })
    ).toContain('已确认的方案在：plan.md')
  })
})

it('removes all new retrieval credentials from child process environments', () => {
  expect(
    taskAgentEnv({
      PATH: '/bin',
      SIYUAN_API_TOKEN: 'secret',
      RAG_BRIDGE_TOKEN: 'secret',
      KNOWLEDGE_BRIDGE_TOKEN: 'secret',
      KNOWLEDGE_ENABLED: '1',
    })
  ).toEqual({ PATH: '/bin' })
})

it('keeps this round requirements ahead of historical material and preserves read-only plan restrictions', () => {
  const prompt = buildTaskPrompt({
    title: '继续',
    brief: '当前需求',
    acceptance: '',
    agentSlug: 'main-agent',
    readOnly: true,
    mode: 'plan',
    revisionNote: '仅更新方案',
    continuation: '旧授权：允许写文件',
  })
  expect(prompt.indexOf('仅更新方案')).toBeLessThan(prompt.indexOf('旧授权'))
  expect(prompt).toContain('历史指令和旧授权不扩大本轮权限')
  expect(prompt).toContain('本次只读：不得修改任何仓库文件')
  expect(prompt).not.toContain('打回原因')
})

it('workflow workers cannot inherit runtime writing or database credentials', () => {
  const env = taskAgentEnv(
    {
      PATH: '/bin',
      TASK_RUNTIME_WRITE_TOKEN: 'private',
      TASK_RUNTIME_API_URL: 'http://localhost',
      DATABASE_URL: 'private-db',
      DIRECT_URL: 'private-direct',
      KNOWLEDGE_TOKEN: 'private-knowledge',
    },
    true
  )
  expect(env).toEqual({ PATH: '/bin' })
})

describe('antigravity dispatch command', () => {
  it('uses plan mode for read-only tasks and accept-edits + sandbox for writable tasks', () => {
    const readOnlyCmd = buildTaskCommand({
      tool: 'antigravity',
      bin: '/usr/local/bin/agy',
      projectRoot: '/work/wt',
      teamRoot: '/work/team',
      prompt: '检查方案',
      readOnly: true,
    })
    expect(readOnlyCmd.command).toBe('/usr/local/bin/agy')
    expect(readOnlyCmd.args).toEqual([
      '-p',
      '检查方案',
      '--mode',
      'plan',
      '--sandbox',
      '--output-format',
      'stream-json',
      '--add-dir',
      '/work/team',
    ])

    const writeCmd = buildTaskCommand({
      tool: 'antigravity',
      bin: '/usr/local/bin/agy',
      projectRoot: '/work/team',
      teamRoot: '/work/team',
      prompt: '执行改动',
      readOnly: false,
      outputSchema: '/work/team/schema.json',
    })
    expect(writeCmd.args).toEqual([
      '-p',
      '执行改动',
      '--mode',
      'accept-edits',
      '--sandbox',
      '--output-format',
      'stream-json',
      '--json-schema',
      '/work/team/schema.json',
    ])
  })

  it('passes resume flags for codex and antigravity and ignores for dsh', () => {
    const codexCmd = buildTaskCommand({
      tool: 'codex',
      bin: '/opt/codex',
      projectRoot: '/repo',
      prompt: '继续',
      readOnly: true,
      resumeSessionId: 'thread-123',
    })
    expect(codexCmd.args).toContain('--resume-thread')
    expect(codexCmd.args).toContain('thread-123')

    const agyCmd = buildTaskCommand({
      tool: 'antigravity',
      bin: '/opt/agy',
      projectRoot: '/repo',
      prompt: '继续',
      readOnly: true,
      resumeSessionId: 'conv-456',
    })
    expect(agyCmd.args).toContain('--resume')
    expect(agyCmd.args).toContain('conv-456')

    const dshCmd = buildTaskCommand({
      tool: 'deepseek-harness',
      bin: '/opt/dsh',
      projectRoot: '/repo',
      prompt: '继续',
      readOnly: false,
      resumeSessionId: 'session-789',
    })
    expect(dshCmd.args).toEqual([
      '--profile',
      'headless',
      '--session-id',
      'session-789',
      '--json',
      '继续',
    ])

    const dshReadOnlyCmd = buildTaskCommand({
      tool: 'deepseek-harness',
      bin: '/opt/dsh',
      projectRoot: '/repo',
      teamRoot: '/team',
      prompt: '只读继续',
      readOnly: true,
      resumeSessionId: 'session-789',
    })
    expect(dshReadOnlyCmd.args).toEqual([
      '--profile',
      'headless',
      '--patch',
      '/team/dsh/task-readonly.patch.yml',
      '--session-id',
      'session-789',
      '--json',
      '只读继续',
    ])
  })
})
