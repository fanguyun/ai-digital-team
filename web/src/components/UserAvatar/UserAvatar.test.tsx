import { render } from '@testing-library/react'

import {
  MAX_NICKNAME_LENGTH,
  USER_PROFILE_EVENT,
  USER_PROFILE_STORAGE_KEY,
  loadUserProfile,
  resetUserProfile,
  resolveDisplayName,
  saveUserProfile,
} from 'src/lib/userProfile'

import UserAvatar, {
  DEFAULT_USER_AVATAR_ID,
  USER_AVATAR_PRESETS,
} from './UserAvatar'

describe('UserAvatar & userProfile', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('defines 11 unique avatar presets and renders svg for all cartoon presets', () => {
    expect(USER_AVATAR_PRESETS).toHaveLength(11)
    const ids = USER_AVATAR_PRESETS.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(11)
    expect(ids[0]).toBe(DEFAULT_USER_AVATAR_ID)

    for (const preset of USER_AVATAR_PRESETS) {
      if (preset.id === DEFAULT_USER_AVATAR_ID) continue
      const { container, unmount } = render(
        <UserAvatar avatarId={preset.id} name="fan" size={40} />
      )
      const svg = container.querySelector('svg')
      expect(svg).not.toBeNull()
      expect(svg).toHaveAttribute('viewBox', '0 0 64 64')
      expect(svg).toHaveAttribute('width', '40')
      unmount()
    }
  })

  it('renders uppercase initial for default and invalid avatar ids', () => {
    const { container: initialContainer } = render(
      <UserAvatar avatarId="initial" name="alice" size={32} />
    )
    expect(initialContainer).toHaveTextContent('A')

    const { container: fallbackContainer } = render(
      <UserAvatar avatarId="non-existent" name="fan" size={32} />
    )
    expect(fallbackContainer).toHaveTextContent('F')
  })

  it('persists, truncates, falls back and resets user profile with events', () => {
    const received = []
    const listener = (event) => received.push(event.detail)
    window.addEventListener(USER_PROFILE_EVENT, listener)

    try {
      expect(loadUserProfile()).toEqual({
        avatarId: DEFAULT_USER_AVATAR_ID,
        nickname: '',
      })
      expect(resolveDisplayName(loadUserProfile(), 'fan')).toBe('fan')

      const longName = '超级无敌长的测试昵称超过二十四个字符的尾巴被截断'
      const saved = saveUserProfile({ avatarId: 'shiba', nickname: longName })
      expect(saved.avatarId).toBe('shiba')
      expect(saved.nickname.length).toBe(MAX_NICKNAME_LENGTH)
      expect(
        JSON.parse(window.localStorage.getItem(USER_PROFILE_STORAGE_KEY))
      ).toEqual(saved)
      expect(loadUserProfile()).toEqual(saved)
      expect(resolveDisplayName(saved, 'fan')).toBe(saved.nickname)

      const reset = resetUserProfile()
      expect(reset).toEqual({
        avatarId: DEFAULT_USER_AVATAR_ID,
        nickname: '',
      })
      expect(window.localStorage.getItem(USER_PROFILE_STORAGE_KEY)).toBeNull()
      expect(received).toHaveLength(2)
      expect(received[0]).toEqual(saved)
      expect(received[1]).toEqual(reset)
    } finally {
      window.removeEventListener(USER_PROFILE_EVENT, listener)
    }
  })
})
