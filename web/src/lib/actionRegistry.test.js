import {
  ACTION_REGISTRY_STORAGE_KEY,
  addCustomAction,
  getActionRegistry,
  getPinnedActions,
  removeCustomAction,
  resetActionRegistryPrefs,
  updateActionOverride,
} from './actionRegistry'

describe('actionRegistry', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('exposes built-in actions and supports alias/pin overrides with persistence', () => {
    const defaults = getActionRegistry()
    expect(defaults.map((item) => item.id)).toEqual([
      'fix',
      'review',
      'research',
      'write',
      'actions',
    ])
    expect(getPinnedActions().map((item) => item.id)).toEqual([
      'fix',
      'review',
      'research',
      'actions',
    ])

    updateActionOverride('review', { alias: '复核', pinned: false })
    expect(
      window.localStorage.getItem(ACTION_REGISTRY_STORAGE_KEY)
    ).toBeTruthy()
    const updated = getActionRegistry().find((item) => item.id === 'review')
    expect(updated.alias).toBe('复核')
    expect(updated.pinned).toBe(false)

    resetActionRegistryPrefs()
    const restored = getActionRegistry().find((item) => item.id === 'review')
    expect(restored.alias).toBe('审')
    expect(restored.pinned).toBe(true)
  })

  it('adds, updates, and removes custom actions', () => {
    addCustomAction({
      alias: '周报',
      label: '生成团队周报',
      agentSlug: 'project-manager-agent',
      readOnly: true,
      pinned: true,
    })
    const created = getActionRegistry().find((item) => item.alias === '周报')
    expect(created).toBeDefined()
    expect(created.builtin).toBe(false)
    expect(created.agentSlug).toBe('project-manager-agent')

    updateActionOverride(created.id, { alias: '日报' })
    expect(getActionRegistry().some((item) => item.alias === '日报')).toBe(true)

    removeCustomAction(created.id)
    expect(getActionRegistry().some((item) => item.id === created.id)).toBe(
      false
    )
  })
})
