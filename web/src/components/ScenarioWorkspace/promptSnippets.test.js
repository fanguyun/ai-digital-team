import {
  DEFAULT_PROMPT_SNIPPETS,
  deletePromptSnippet,
  filterPromptSnippets,
  upsertPromptSnippet,
} from './promptSnippets'

describe('promptSnippets', () => {
  it('filters built-in snippets by slug, label, or prompt text', () => {
    expect(DEFAULT_PROMPT_SNIPPETS.length).toBeGreaterThanOrEqual(5)
    expect(
      filterPromptSnippets(DEFAULT_PROMPT_SNIPPETS, '审代码')
    ).toHaveLength(1)
    expect(
      filterPromptSnippets(DEFAULT_PROMPT_SNIPPETS, 'review')
    ).toHaveLength(1)
    expect(filterPromptSnippets(DEFAULT_PROMPT_SNIPPETS, '')).toHaveLength(
      DEFAULT_PROMPT_SNIPPETS.length
    )
  })

  it('adds, updates, and deletes custom snippets cleanly', () => {
    let list = [...DEFAULT_PROMPT_SNIPPETS]
    list = upsertPromptSnippet(list, {
      slug: '/perf check',
      label: '性能排查',
      prompt: '请检查渲染性能与重复请求。',
    })
    const created = list.find((item) => item.slug === 'perf-check')
    expect(created).toBeTruthy()

    list = upsertPromptSnippet(list, {
      id: created.id,
      slug: 'perf',
      label: '性能检查',
      prompt: '更新后的模板',
    })
    expect(list.find((item) => item.id === created.id)).toMatchObject({
      slug: 'perf',
      label: '性能检查',
      prompt: '更新后的模板',
    })

    list = deletePromptSnippet(list, created.id)
    expect(list.find((item) => item.id === created.id)).toBeUndefined()
  })
})
