import { buildL0ContextPrompt } from './l0ContextBuilder'

describe('l0ContextBuilder', () => {
  it('assembles a structured foreground context packet', () => {
    const output = buildL0ContextPrompt({
      parsed: {
        title: '排查登录超时',
        brief: '用户点击登录后 30s 超时',
        agentSlug: 'software-engineer-agent',
        agentName: '软件工程师',
        toolLabel: 'Codex',
        readOnly: false,
        acceptance: '附复现与回归测试',
      },
      project: { name: 'Flock 仓库', defaultBranch: 'main' },
      clipboardText: 'Error: timeout',
      attachedFiles: ['/tmp/login.log'],
    })

    expect(output).toContain('My request: 排查登录超时')
    expect(output).toContain('agents/software-engineer-agent/AGENTS.md')
    expect(output).toContain('Flock 仓库（默认分支：main）')
    expect(output).toContain('Error: timeout')
    expect(output).toContain('- /tmp/login.log')
    expect(output).toContain('附复现与回归测试')
  })
})
