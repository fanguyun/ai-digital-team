import {
  draftWorkflowTemplateFromPrompt,
  validateWorkflowTemplateInput,
} from './workflowDefinition'

const validAgents = new Set([
  'main-agent',
  'product-solution-agent',
  'interaction-ui-designer-agent',
  'software-engineer-agent',
  'qa-security-engineer-agent',
])

const agentList = [
  { slug: 'main-agent', name: '数字总经理' },
  { slug: 'product-solution-agent', name: '产品与解决方案负责人' },
  { slug: 'interaction-ui-designer-agent', name: '交互 UI 设计师' },
  { slug: 'software-engineer-agent', name: '软件工程师' },
  { slug: 'qa-security-engineer-agent', name: '质量与安全工程师' },
]

describe('workflow template validation and drafting', () => {
  it('validates multi-step custom templates and blocks invalid keys, roles, or cycles', () => {
    const valid = validateWorkflowTemplateInput(
      {
        key: 'product-design-handoff',
        name: '产品设计接力',
        alias: '方案流',
        defaultTool: 'codex',
        enabled: true,
        steps: [
          {
            key: 'prd',
            name: '拆解 PRD',
            kind: 'AGENT',
            agentSlug: 'product-solution-agent',
            prompt: '输出结构化需求',
            inputFrom: [],
          },
          {
            key: 'gate',
            name: '人工确认',
            kind: 'HUMAN',
            agentSlug: 'user',
            inputFrom: ['prd'],
          },
          {
            key: 'tech',
            name: '技术方案',
            kind: 'AGENT',
            agentSlug: 'software-engineer-agent',
            inputFrom: ['prd'],
          },
        ],
      },
      validAgents
    )

    expect(valid.key).toBe('product-design-handoff')
    expect(valid.builtin).toBe(false)
    expect(valid.readOnly).toBe(true)
    expect(valid.steps).toHaveLength(3)

    expect(() =>
      validateWorkflowTemplateInput(
        {
          key: 'research-knowledge',
          name: '冲突',
          steps: [
            {
              key: 'a',
              name: '分析',
              kind: 'AGENT',
              agentSlug: 'main-agent',
            },
          ],
        },
        validAgents
      )
    ).toThrow(/内置模板保留/)

    expect(() =>
      validateWorkflowTemplateInput(
        {
          key: 'cycle-demo',
          name: '环路',
          steps: [
            {
              key: 'a',
              name: '第一步',
              kind: 'AGENT',
              agentSlug: 'main-agent',
              inputFrom: ['b'],
            },
            {
              key: 'b',
              name: '第二步',
              kind: 'AGENT',
              agentSlug: 'main-agent',
            },
          ],
        },
        validAgents
      )
    ).toThrow(/必须排在当前步骤之前/)

    expect(() =>
      validateWorkflowTemplateInput(
        {
          key: 'bad-role',
          name: '未知岗位',
          steps: [
            {
              key: 'a',
              name: '第一步',
              kind: 'AGENT',
              agentSlug: 'non-existent-agent',
            },
          ],
        },
        validAgents
      )
    ).toThrow(/不可用/)

    expect(() =>
      validateWorkflowTemplateInput(
        {
          key: 'human-only',
          name: '仅人工',
          steps: [{ key: 'g', name: '确认', kind: 'HUMAN', agentSlug: 'user' }],
        },
        validAgents
      )
    ).toThrow(/至少需要包含 1 个岗位执行步骤/)
  })

  it('drafts a valid multi-step template with a human gate from one sentence', () => {
    const draft = draftWorkflowTemplateFromPrompt(
      '产品拆需求 → 交互给页面结构 → 人工确认 → 研发列技术方案',
      agentList
    )
    expect(draft.steps.map((s) => s.kind)).toEqual([
      'AGENT',
      'AGENT',
      'HUMAN',
      'AGENT',
    ])
    expect(draft.steps[0].agentSlug).toBe('product-solution-agent')
    expect(draft.steps[1].agentSlug).toBe('interaction-ui-designer-agent')
    expect(draft.steps[2].agentSlug).toBe('user')
    expect(draft.steps[3].agentSlug).toBe('software-engineer-agent')

    const validated = validateWorkflowTemplateInput(
      draft as unknown as Record<string, unknown>,
      validAgents
    )
    expect(validated.steps).toHaveLength(4)
  })
})
