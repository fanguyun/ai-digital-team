import {
  buildWorkflowPrompt,
  CODE_REVIEW_WORKFLOW,
  findWorkflowTemplate,
  RESEARCH_WORKFLOW,
  WORKFLOW_TEMPLATES,
  workflowInputsFor,
} from './workflowDefinition'

describe('code review workflow template', () => {
  it('registers both research and code-review templates with explicit inputs', () => {
    expect(WORKFLOW_TEMPLATES.map((item) => item.key)).toEqual([
      RESEARCH_WORKFLOW.key,
      CODE_REVIEW_WORKFLOW.key,
    ])
    expect(findWorkflowTemplate('code-review')).toBe(CODE_REVIEW_WORKFLOW)
    expect(findWorkflowTemplate('unknown')).toBeNull()
    expect(workflowInputsFor('collect')).toEqual([])
    expect(workflowInputsFor('review')).toEqual(['collect'])
  })

  it('builds read-only prompts for collect and review steps', () => {
    const prompt = buildWorkflowPrompt({
      input: {
        title: '登录模块审查',
        questions: '检查鉴权与超时',
        audience: '研发',
        scope: 'feature/login 相对 main',
        materials: '',
        sourceMode: 'knowledge',
      },
      step: CODE_REVIEW_WORKFLOW.steps[1],
      upstream: { collect: { files: ['auth.ts'] } },
    })

    expect(prompt).toContain('分级审查与建议')
    expect(prompt).toContain('禁止修改文件')
    expect(prompt).toContain('阻塞/高/中/低')
  })
})
