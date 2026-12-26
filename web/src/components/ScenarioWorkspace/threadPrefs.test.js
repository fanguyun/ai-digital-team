import {
  applyThreadPrefs,
  removeThreadPref,
  renameThread,
  togglePinThread,
} from './threadPrefs'

describe('threadPrefs', () => {
  it('pins threads to the top, renames them, and resets blank titles', () => {
    const items = [
      { threadKey: 'thread:a', title: '线程 A' },
      { threadKey: 'thread:b', title: '线程 B' },
      { threadKey: 'thread:c', title: '线程 C' },
    ]

    let prefs = {}
    prefs = togglePinThread(prefs, 'thread:c')
    prefs = renameThread(prefs, 'thread:b', '  自定义 B  ')

    const applied = applyThreadPrefs(items, prefs)
    expect(applied[0].threadKey).toBe('thread:c')
    expect(applied[0].pinned).toBe(true)
    expect(applied[1].threadKey).toBe('thread:a')
    expect(applied[2].title).toBe('自定义 B')

    prefs = renameThread(prefs, 'thread:b', '   ')
    expect(applyThreadPrefs(items, prefs)[2].title).toBe('线程 B')

    prefs = togglePinThread(prefs, 'thread:c')
    expect(applyThreadPrefs(items, prefs).map((t) => t.threadKey)).toEqual([
      'thread:a',
      'thread:b',
      'thread:c',
    ])

    prefs = removeThreadPref(prefs, 'thread:c')
    expect(prefs['thread:c']).toBeUndefined()
  })
})
