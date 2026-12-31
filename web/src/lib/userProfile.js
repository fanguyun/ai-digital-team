import { useCallback, useEffect, useState } from 'react'

import {
  DEFAULT_USER_AVATAR_ID,
  isValidUserAvatarId,
} from 'src/components/UserAvatar/UserAvatar'

export const USER_PROFILE_STORAGE_KEY = 'pdt.userProfile.v1'
export const USER_PROFILE_EVENT = 'pdt:user-profile-changed'
export const MAX_NICKNAME_LENGTH = 24

const DEFAULT_PROFILE = Object.freeze({
  avatarId: DEFAULT_USER_AVATAR_ID,
  nickname: '',
})

export const normalizeUserProfile = (raw) => {
  const avatarId = isValidUserAvatarId(raw?.avatarId)
    ? raw.avatarId
    : DEFAULT_USER_AVATAR_ID
  const nickname = String(raw?.nickname ?? '')
    .trim()
    .slice(0, MAX_NICKNAME_LENGTH)
  return { avatarId, nickname }
}

export const loadUserProfile = () => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_PROFILE }
  }
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PROFILE }
    return normalizeUserProfile(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_PROFILE }
  }
}

const dispatchProfileEvent = (profile) => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(USER_PROFILE_EVENT, { detail: profile }))
}

export const saveUserProfile = (next) => {
  const normalized = normalizeUserProfile(next)
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        USER_PROFILE_STORAGE_KEY,
        JSON.stringify(normalized)
      )
    } catch {
      // Ignore storage quota or private mode errors.
    }
  }
  dispatchProfileEvent(normalized)
  return normalized
}

export const resetUserProfile = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(USER_PROFILE_STORAGE_KEY)
    } catch {
      // Ignore storage errors.
    }
  }
  const normalized = { ...DEFAULT_PROFILE }
  dispatchProfileEvent(normalized)
  return normalized
}

export const resolveDisplayName = (profile, fallbackUsername = 'Fan') => {
  const trimmed = String(profile?.nickname ?? '').trim()
  return trimmed || fallbackUsername || 'Fan'
}

export const useUserProfile = (fallbackUsername = 'Fan') => {
  const [profile, setProfile] = useState(() => loadUserProfile())

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const handleCustom = (event) => {
      setProfile(normalizeUserProfile(event.detail || loadUserProfile()))
    }
    const handleStorage = (event) => {
      if (event.key === USER_PROFILE_STORAGE_KEY || event.key === null) {
        setProfile(loadUserProfile())
      }
    }
    window.addEventListener(USER_PROFILE_EVENT, handleCustom)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(USER_PROFILE_EVENT, handleCustom)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const updateProfile = useCallback((partial) => {
    const merged = normalizeUserProfile({
      ...loadUserProfile(),
      ...partial,
    })
    return saveUserProfile(merged)
  }, [])

  const resetProfile = useCallback(() => resetUserProfile(), [])

  const displayName = resolveDisplayName(profile, fallbackUsername)

  return { profile, displayName, updateProfile, resetProfile }
}
