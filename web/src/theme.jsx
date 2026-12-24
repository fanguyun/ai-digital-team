import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { ConfigProvider, theme as antdTheme } from 'antd'
import zhCN from 'antd/locale/zh_CN'

import {
  ACCENT_PRESETS,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT,
  THEME_STORAGE_KEY,
  getAccentTokens,
  isValidAccent,
  normalizeThemePreference,
} from 'src/themePresets'

const ThemeContext = createContext({
  theme: 'light',
  themePreference: 'light',
  setThemePreference: () => {},
  toggleTheme: () => {},
  accent: DEFAULT_ACCENT,
  setAccent: () => {},
  accentPresets: ACCENT_PRESETS,
  resetAppearance: () => {},
})

export const useTheme = () => useContext(ThemeContext)

const getSystemTheme = () => {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

const readThemePreference = () => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved) return normalizeThemePreference(saved)
  } catch {
    // Ignore storage failures in private browsing.
  }
  if (
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme
  ) {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  }
  return 'light'
}

const readAccent = () => {
  try {
    const saved = localStorage.getItem(ACCENT_STORAGE_KEY)
    if (isValidAccent(saved)) return saved
  } catch {
    // Ignore storage failures in private browsing.
  }
  if (
    typeof document !== 'undefined' &&
    isValidAccent(document.documentElement.dataset.accent)
  ) {
    return document.documentElement.dataset.accent
  }
  return DEFAULT_ACCENT
}

const applyAccentCssVars = (tokens) => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--accent', tokens.accent)
  root.style.setProperty('--accent-hover', tokens.accentHover)
  root.style.setProperty('--accent-active', tokens.accentActive)
  root.style.setProperty('--accent-soft', tokens.accentSoft)
  root.style.setProperty('--accent-line', tokens.accentLine)
  root.style.setProperty('--focus-ring', tokens.focusRing)
  root.style.setProperty('--on-accent', tokens.onAccent)
  root.style.setProperty('--flow', tokens.accent)
}

export const ThemeProvider = ({ children }) => {
  const [themePreference, setThemePreferenceState] =
    useState(readThemePreference)
  const [systemTheme, setSystemTheme] = useState(getSystemTheme)
  const [accent, setAccentState] = useState(readAccent)

  const theme = themePreference === 'system' ? systemTheme : themePreference

  const setThemePreference = useCallback((nextPreference) => {
    setThemePreferenceState(normalizeThemePreference(nextPreference))
  }, [])

  const toggleTheme = useCallback(() => {
    setThemePreferenceState((current) => {
      const resolved = current === 'system' ? getSystemTheme() : current
      return resolved === 'dark' ? 'light' : 'dark'
    })
  }, [])

  const setAccent = useCallback((nextAccent) => {
    if (!isValidAccent(nextAccent)) return
    setAccentState(nextAccent)
  }, [])

  const resetAppearance = useCallback(() => {
    setThemePreferenceState('light')
    setAccentState(DEFAULT_ACCENT)
  }, [])

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return undefined
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }
    setSystemTheme(media.matches ? 'dark' : 'light')
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange)
      return () => media.removeEventListener('change', handleChange)
    }
    if (typeof media.addListener === 'function') {
      media.addListener(handleChange)
      return () => media.removeListener(handleChange)
    }
    return undefined
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePreference)
    } catch {
      // Ignore storage failures in private browsing.
    }
  }, [theme, themePreference])

  useEffect(() => {
    document.documentElement.dataset.accent = accent
    applyAccentCssVars(getAccentTokens(accent, theme))
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, accent)
    } catch {
      // Ignore storage failures in private browsing.
    }
  }, [accent, theme])

  const antdThemeConfig = useMemo(() => {
    const isDark = theme === 'dark'
    const accentTokens = getAccentTokens(accent, theme)
    return {
      algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      token: {
        colorPrimary: accentTokens.accent,
        colorPrimaryHover: accentTokens.accentHover,
        colorPrimaryActive: accentTokens.accentActive,
        colorTextLightSolid: accentTokens.onAccent,
        colorSuccess: isDark ? '#34c786' : '#157f59',
        colorWarning: isDark ? '#e3bd6b' : '#8f5d00',
        colorError: isDark ? '#e8776e' : '#b92d25',
        colorInfo: isDark ? '#78a5e8' : '#2f64b5',
        colorTextBase: isDark ? '#f3f3ee' : '#1c1c1a',
        colorText: isDark ? '#f3f3ee' : '#1c1c1a',
        colorTextSecondary: isDark ? '#b2b2aa' : '#575753',
        colorTextTertiary: isDark ? '#94948c' : '#6e6e68',
        colorBgBase: isDark ? '#10100e' : '#f8f8f5',
        colorBgLayout: isDark ? '#10100e' : '#f8f8f5',
        colorBgContainer: isDark ? '#191917' : '#ffffff',
        colorBgElevated: isDark ? '#21211e' : '#ffffff',
        colorFillAlter: isDark ? '#1f1f1c' : '#f4f4f0',
        colorBorder: isDark ? '#2e2e2a' : '#e0e0da',
        colorBorderSecondary: isDark ? '#252522' : '#ecece6',
        borderRadius: 8,
        borderRadiusLG: 12,
        borderRadiusSM: 6,
        controlHeight: 34,
        fontSize: 13,
        fontFamily: 'inherit',
        motionDurationMid: '0.18s',
        motionDurationFast: '0.12s',
      },
      components: {
        Button: {
          fontWeight: 500,
          defaultShadow: 'none',
          primaryShadow: 'none',
          dangerShadow: 'none',
          defaultBg: isDark ? '#1f1f1c' : '#ffffff',
          defaultBorderColor: isDark ? '#3a3a35' : '#d6d6cf',
        },
        Card: {
          borderRadiusLG: 12,
          colorBgContainer: isDark ? '#191917' : '#ffffff',
          colorBorderSecondary: isDark ? '#2e2e2a' : '#e0e0da',
        },
        Drawer: {
          colorBgElevated: isDark ? '#191917' : '#ffffff',
        },
        Modal: {
          contentBg: isDark ? '#1d1d1a' : '#ffffff',
          headerBg: isDark ? '#1d1d1a' : '#ffffff',
          titleFontSize: 16,
        },
        Segmented: {
          trackBg: isDark ? '#1f1f1c' : '#efefea',
          itemSelectedBg: isDark ? '#2c2c28' : '#ffffff',
          itemSelectedColor: isDark ? '#f3f3ee' : '#1c1c1a',
          itemColor: isDark ? '#b2b2aa' : '#575753',
        },
        Input: {
          colorBgContainer: isDark ? '#161614' : '#ffffff',
          activeShadow: accentTokens.activeShadow,
        },
        Select: {
          colorBgContainer: isDark ? '#161614' : '#ffffff',
          optionSelectedBg: accentTokens.accentSoft,
        },
        Tabs: {
          inkBarColor: accentTokens.accent,
          itemSelectedColor: isDark ? '#f3f3ee' : '#1c1c1a',
          itemHoverColor: isDark ? '#f3f3ee' : '#1c1c1a',
        },
      },
    }
  }, [accent, theme])

  const contextValue = useMemo(
    () => ({
      theme,
      themePreference,
      setThemePreference,
      toggleTheme,
      accent,
      setAccent,
      accentPresets: ACCENT_PRESETS,
      resetAppearance,
    }),
    [
      accent,
      resetAppearance,
      setAccent,
      setThemePreference,
      theme,
      themePreference,
      toggleTheme,
    ]
  )

  return (
    <ThemeContext.Provider value={contextValue}>
      <ConfigProvider locale={zhCN} theme={antdThemeConfig}>
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  )
}
