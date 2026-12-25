export const THEME_STORAGE_KEY = 'pdt-theme'
export const ACCENT_STORAGE_KEY = 'pdt-accent'
export const DEFAULT_ACCENT = 'slate'
export const THEME_PREFERENCES = ['light', 'dark', 'system']

export const ACCENT_PRESETS = [
  {
    id: 'slate',
    label: '极简单色',
    description: '默认黑白灰单色强调（DESIGN.md）',
    light: {
      accent: '#171717',
      accentHover: '#262626',
      accentActive: '#0a0a0a',
      accentSoft: '#f5f5f5',
      accentLine: '#d4d4d4',
      focusRing: 'rgba(37, 99, 235, 0.32)',
      activeShadow: '0 0 0 2px rgba(37, 99, 235, 0.22)',
      onAccent: '#fafafa',
    },
    dark: {
      accent: '#e5e5e5',
      accentHover: '#ffffff',
      accentActive: '#d4d4d4',
      accentSoft: '#262626',
      accentLine: '#404040',
      focusRing: 'rgba(96, 165, 250, 0.42)',
      activeShadow: '0 0 0 2px rgba(96, 165, 250, 0.28)',
      onAccent: '#171717',
    },
  },
  {
    id: 'emerald',
    label: '松石绿',
    description: '克制的深松石绿强调',
    light: {
      accent: '#157f59',
      accentHover: '#116949',
      accentActive: '#0e573d',
      accentSoft: '#edf7f2',
      accentLine: '#86cbb0',
      focusRing: 'rgba(21, 127, 89, 0.30)',
      activeShadow: '0 0 0 2px rgba(21, 127, 89, 0.16)',
      onAccent: '#ffffff',
    },
    dark: {
      accent: '#34c786',
      accentHover: '#47d898',
      accentActive: '#239a67',
      accentSoft: '#153327',
      accentLine: '#2d7c5b',
      focusRing: 'rgba(52, 199, 134, 0.38)',
      activeShadow: '0 0 0 2px rgba(52, 199, 134, 0.24)',
      onAccent: '#0b1812',
    },
  },
  {
    id: 'blue',
    label: '钴蓝',
    description: '清晰克制的工程蓝',
    light: {
      accent: '#1d63b8',
      accentHover: '#17529a',
      accentActive: '#12427d',
      accentSoft: '#eef5fd',
      accentLine: '#9bc0eb',
      focusRing: 'rgba(29, 99, 184, 0.30)',
      activeShadow: '0 0 0 2px rgba(29, 99, 184, 0.16)',
      onAccent: '#ffffff',
    },
    dark: {
      accent: '#5b9cf5',
      accentHover: '#77aef8',
      accentActive: '#3e84e6',
      accentSoft: '#152740',
      accentLine: '#2f5a91',
      focusRing: 'rgba(91, 156, 245, 0.38)',
      activeShadow: '0 0 0 2px rgba(91, 156, 245, 0.24)',
      onAccent: '#091526',
    },
  },
  {
    id: 'indigo',
    label: '靛紫',
    description: '沉稳专注的深靛紫',
    light: {
      accent: '#5b4cc4',
      accentHover: '#4a3ca8',
      accentActive: '#3c308c',
      accentSoft: '#f2f0fc',
      accentLine: '#b7aee8',
      focusRing: 'rgba(91, 76, 196, 0.30)',
      activeShadow: '0 0 0 2px rgba(91, 76, 196, 0.16)',
      onAccent: '#ffffff',
    },
    dark: {
      accent: '#9688f2',
      accentHover: '#aba0f6',
      accentActive: '#7c6de6',
      accentSoft: '#221d42',
      accentLine: '#4f4396',
      focusRing: 'rgba(150, 136, 242, 0.38)',
      activeShadow: '0 0 0 2px rgba(150, 136, 242, 0.24)',
      onAccent: '#130e2b',
    },
  },
  {
    id: 'amber',
    label: '琥珀',
    description: '温暖明亮的纸墨琥珀',
    light: {
      accent: '#a85507',
      accentHover: '#8c4605',
      accentActive: '#733804',
      accentSoft: '#fdf4e7',
      accentLine: '#e6be8a',
      focusRing: 'rgba(168, 85, 7, 0.30)',
      activeShadow: '0 0 0 2px rgba(168, 85, 7, 0.16)',
      onAccent: '#ffffff',
    },
    dark: {
      accent: '#e5a446',
      accentHover: '#edb563',
      accentActive: '#d18e2e',
      accentSoft: '#332411',
      accentLine: '#7d5622',
      focusRing: 'rgba(229, 164, 70, 0.38)',
      activeShadow: '0 0 0 2px rgba(229, 164, 70, 0.24)',
      onAccent: '#1f1405',
    },
  },
  {
    id: 'rose',
    label: '珊瑚红',
    description: '高辨识度的柔和绯红',
    light: {
      accent: '#bd3446',
      accentHover: '#9e2a39',
      accentActive: '#82212e',
      accentSoft: '#fdf0f2',
      accentLine: '#e5a6af',
      focusRing: 'rgba(189, 52, 70, 0.30)',
      activeShadow: '0 0 0 2px rgba(189, 52, 70, 0.16)',
      onAccent: '#ffffff',
    },
    dark: {
      accent: '#f07a88',
      accentHover: '#f595a0',
      accentActive: '#db5c6c',
      accentSoft: '#38191e',
      accentLine: '#853c46',
      focusRing: 'rgba(240, 122, 136, 0.38)',
      activeShadow: '0 0 0 2px rgba(240, 122, 136, 0.24)',
      onAccent: '#24090d',
    },
  },
]

const ACCENT_PRESET_MAP = Object.fromEntries(
  ACCENT_PRESETS.map((preset) => [preset.id, preset])
)

export const isValidAccent = (id) =>
  typeof id === 'string' &&
  Object.prototype.hasOwnProperty.call(ACCENT_PRESET_MAP, id)

export const getAccentPreset = (id) =>
  isValidAccent(id) ? ACCENT_PRESET_MAP[id] : ACCENT_PRESET_MAP[DEFAULT_ACCENT]

export const getAccentTokens = (id, resolvedTheme = 'light') => {
  const preset = getAccentPreset(id)
  return resolvedTheme === 'dark' ? preset.dark : preset.light
}

export const normalizeThemePreference = (value) =>
  THEME_PREFERENCES.includes(value) ? value : 'light'
