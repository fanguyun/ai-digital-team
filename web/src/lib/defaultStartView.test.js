import {
  DEFAULT_START_VIEW,
  DEFAULT_START_VIEW_STORAGE_KEY,
  isValidStartView,
  loadDefaultStartView,
  resetDefaultStartView,
  saveDefaultStartView,
} from './defaultStartView'

describe('defaultStartView', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('defaults to overview and persists valid selections', () => {
    expect(loadDefaultStartView()).toBe(DEFAULT_START_VIEW)
    expect(isValidStartView('today')).toBe(true)
    expect(isValidStartView('unknown')).toBe(false)

    expect(saveDefaultStartView('today')).toBe('today')
    expect(window.localStorage.getItem(DEFAULT_START_VIEW_STORAGE_KEY)).toBe(
      'today'
    )
    expect(loadDefaultStartView()).toBe('today')

    expect(saveDefaultStartView('invalid-view')).toBe(DEFAULT_START_VIEW)
    expect(loadDefaultStartView()).toBe(DEFAULT_START_VIEW)
  })

  it('falls back safely when storage has an invalid value and resets cleanly', () => {
    window.localStorage.setItem(DEFAULT_START_VIEW_STORAGE_KEY, 'broken')
    expect(loadDefaultStartView()).toBe(DEFAULT_START_VIEW)

    saveDefaultStartView('runbooks')
    expect(resetDefaultStartView()).toBe(DEFAULT_START_VIEW)
    expect(
      window.localStorage.getItem(DEFAULT_START_VIEW_STORAGE_KEY)
    ).toBeNull()
  })
})
