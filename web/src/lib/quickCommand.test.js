import { nextLauncherEngine, parseQuickCommand } from './quickCommand'

const mockAgents = [
  { id: 'main', slug: 'main-agent', name: '数字总经理', en: 'Main Agent' },
  {
    id: 'swe',
    slug: 'software-engineer-agent',
    name: '软件工程师',
    en: 'Software Engineer Agent',
  },
  {
    id: 'qa',
    slug: 'qa-security-engineer-agent',
    name: '质量与安全工程师',
    en: 'QA & Security Engineer Agent',
  },
  {
    id: 'research',
    slug: 'research-knowledge-agent',
    name: '研究与知识管理',
    en: 'Research & Knowledge Agent',
  },
  {
    id: 'content',
    slug: 'content-brand-agent',
    name: '内容与品牌运营',
    en: 'Content & Brand Agent',
  },
  {
    id: 'legal',
    slug: 'legal-compliance-agent',
    name: '法务与合规顾问',
    en: 'Legal & Compliance Advisor',
  },
]

describe('quickCommand', () => {
  it('routes short prefix aliases deterministically', () => {
    const fix = parseQuickCommand('修 登录超时', { agents: mockAgents })
    expect(fix.kind).toBe('dispatch')
    expect(fix.agentSlug).toBe('software-engineer-agent')
    expect(fix.mode).toBe('plan')
    expect(fix.readOnly).toBe(false)
    expect(fix.title).toBe('登录超时')

    const review = parseQuickCommand('审', { agents: mockAgents })
    expect(review.agentSlug).toBe('qa-security-engineer-agent')
    expect(review.readOnly).toBe(true)

    const research = parseQuickCommand('研 竞品分析', { agents: mockAgents })
    expect(research.agentSlug).toBe('research-knowledge-agent')
    expect(research.readOnly).toBe(true)

    const write = parseQuickCommand('写 发版说明', { agents: mockAgents })
    expect(write.agentSlug).toBe('content-brand-agent')
    expect(write.readOnly).toBe(true)
  })

  it('respects explicit @engine and @agent mentions over defaults', () => {
    const result = parseQuickCommand('@antigravity @法务 看下这份合同', {
      agents: mockAgents,
      defaultTool: 'codex',
      overrideTool: 'deepseek-harness',
    })
    expect(result.tool).toBe('antigravity')
    expect(result.agentSlug).toBe('legal-compliance-agent')
    expect(result.title).toBe('看下这份合同')

    const dsh = parseQuickCommand('@dsh 审 登录表单', { agents: mockAgents })
    expect(dsh.tool).toBe('deepseek-harness')
    expect(dsh.agentSlug).toBe('qa-security-engineer-agent')
    expect(dsh.readOnly).toBe(true)
  })

  it('handles open-actions command, fallback routing, and engine cycling', () => {
    expect(parseQuickCommand('待确认', { agents: mockAgents }).kind).toBe(
      'open-actions'
    )

    const fallback = parseQuickCommand('整理本周工作重点', {
      agents: mockAgents,
      overrideTool: 'deepseek-harness',
    })
    expect(fallback.agentSlug).toBe('main-agent')
    expect(fallback.tool).toBe('deepseek-harness')
    expect(fallback.mode).toBe('plan')

    expect(nextLauncherEngine('codex')).toBe('deepseek-harness')
    expect(nextLauncherEngine('deepseek-harness')).toBe('antigravity')
    expect(nextLauncherEngine('antigravity')).toBe('codex')
  })

  it('routes custom aliases and longer aliases ahead of shorter prefixes', () => {
    const result = parseQuickCommand('周报 汇总本周交付', {
      agents: mockAgents,
      actions: [
        {
          id: 'fix',
          alias: '修',
          extraAliases: [],
          kind: 'dispatch',
          agentSlug: 'software-engineer-agent',
          mode: 'plan',
          readOnly: false,
          defaultTitle: '修复问题',
          acceptance: '自测通过',
        },
        {
          id: 'custom-weekly',
          alias: '周报',
          extraAliases: [],
          kind: 'dispatch',
          agentSlug: 'main-agent',
          mode: 'auto',
          readOnly: true,
          defaultTitle: '生成周报',
          acceptance: '事实准确',
        },
      ],
    })
    expect(result.actionId).toBe('custom-weekly')
    expect(result.agentSlug).toBe('main-agent')
    expect(result.readOnly).toBe(true)
    expect(result.title).toBe('汇总本周交付')
  })

  it('routes custom workflow aliases to kind=workflow', () => {
    const result = parseQuickCommand('方案流 登录改版', {
      agents: mockAgents,
      actions: [
        {
          id: 'workflow:product-flow',
          templateKey: 'product-flow',
          alias: '方案流',
          extraAliases: [],
          label: '产品方案接力',
          kind: 'workflow',
          defaultTool: 'deepseek-harness',
          stepCount: 4,
          defaultTitle: '产品方案接力',
        },
      ],
    })
    expect(result.kind).toBe('workflow')
    expect(result.templateKey).toBe('product-flow')
    expect(result.stepCount).toBe(4)
    expect(result.tool).toBe('deepseek-harness')
    expect(result.title).toBe('登录改版')
  })

  it('routes built-in ops runbook aliases and keeps image argument', () => {
    const deploy = parseQuickCommand('部署 registry.example.com/app:1.2.3', {
      agents: mockAgents,
    })
    expect(deploy.kind).toBe('runbook')
    expect(deploy.runbookKey).toBe('k8s-deploy-image')
    expect(deploy.rawArgs).toBe('registry.example.com/app:1.2.3')
    expect(deploy.readOnly).toBe(false)

    const logs = parseQuickCommand('日志', { agents: mockAgents })
    expect(logs.kind).toBe('runbook')
    expect(logs.runbookKey).toBe('k8s-log-analysis')
    expect(logs.readOnly).toBe(true)

    const health = parseQuickCommand('体检', { agents: mockAgents })
    expect(health.kind).toBe('runbook')
    expect(health.runbookKey).toBe('k8s-health-report')
    expect(health.readOnly).toBe(true)
  })
})
