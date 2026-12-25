import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd'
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
    document.documentElement.classList.toggle('dark', theme === 'dark')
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
        colorSuccess: isDark ? '#4ade80' : '#15803d',
        colorWarning: isDark ? '#fbbf24' : '#a16207',
        colorError: isDark ? '#f87171' : '#dc2626',
        colorInfo: isDark ? '#60a5fa' : '#1d4ed8',
        colorTextBase: isDark ? '#f0f0f0' : '#0a0a0a',
        colorText: isDark ? '#f0f0f0' : '#0a0a0a',
        colorTextSecondary: isDark ? '#acacac' : '#696969',
        colorTextTertiary: isDark ? '#808080' : '#8a8a8a',
        colorBgBase: isDark ? '#0a0a0a' : '#ffffff',
        colorBgLayout: isDark ? '#0a0a0a' : '#ffffff',
        colorBgContainer: isDark ? '#171717' : '#ffffff',
        colorBgElevated: isDark ? '#1e1e1e' : '#ffffff',
        colorFillAlter: isDark ? '#262626' : '#f5f5f5',
        colorBorder: isDark ? 'rgba(255, 255, 255, 0.09)' : '#e5e5e5',
        colorBorderSecondary: isDark ? 'rgba(255, 255, 255, 0.07)' : '#ececec',
        borderRadius: 8,
        borderRadiusLG: 10,
        borderRadiusSM: 6,
        controlHeight: 32,
        controlHeightSM: 24,
        controlHeightLG: 36,
        fontSize: 13,
        fontFamily: 'inherit',
        motionDurationMid: '0.16s',
        motionDurationFast: '0.12s',
      },
      components: {
        Button: {
          fontWeight: 500,
          defaultShadow: 'none',
          primaryShadow: 'none',
          dangerShadow: 'none',
          defaultBg: isDark ? '#1e1e1e' : '#ffffff',
          defaultBorderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#e5e5e5',
        },
        Card: {
          borderRadiusLG: 10,
          boxShadowTertiary: 'none',
          colorBgContainer: isDark ? '#171717' : '#ffffff',
          colorBorderSecondary: isDark
            ? 'rgba(255, 255, 255, 0.07)'
            : '#e5e5e5',
        },
        Drawer: {
          colorBgElevated: isDark ? '#171717' : '#ffffff',
        },
        Modal: {
          borderRadiusLG: 14,
          contentBg: isDark ? '#171717' : '#ffffff',
          headerBg: isDark ? '#171717' : '#ffffff',
          titleFontSize: 16,
        },
        Segmented: {
          trackBg: isDark ? '#1e1e1e' : '#f5f5f5',
          itemSelectedBg: isDark ? '#262626' : '#ffffff',
          itemSelectedColor: isDark ? '#f0f0f0' : '#0a0a0a',
          itemColor: isDark ? '#acacac' : '#696969',
        },
        Input: {
          colorBgContainer: isDark ? '#171717' : '#ffffff',
          activeShadow: 'none',
          activeBorderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : '#a3a3a3',
        },
        Select: {
          colorBgContainer: isDark ? '#171717' : '#ffffff',
          optionSelectedBg: accentTokens.accentSoft,
          activeOutlineColor: 'transparent',
          activeBorderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : '#a3a3a3',
        },
        DatePicker: {
          colorBgContainer: isDark ? '#171717' : '#ffffff',
          activeShadow: 'none',
          activeBorderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : '#a3a3a3',
        },
        Tabs: {
          inkBarColor: accentTokens.accent,
          itemSelectedColor: isDark ? '#f0f0f0' : '#0a0a0a',
          itemHoverColor: isDark ? '#f0f0f0' : '#0a0a0a',
        },
        Notification: {
          width: 320,
          paddingMD: 12,
          paddingContentHorizontalLG: 14,
          borderRadiusLG: 10,
          colorBgElevated: isDark ? '#1e1e1e' : '#ffffff',
          colorTextHeading: isDark ? '#f0f0f0' : '#0a0a0a',
          colorText: isDark ? '#acacac' : '#696969',
          colorIcon: isDark ? '#808080' : '#696969',
          colorIconHover: isDark ? '#f0f0f0' : '#0a0a0a',
        },
        Message: {
          contentBg: isDark ? '#1e1e1e' : '#ffffff',
          colorText: isDark ? '#f0f0f0' : '#0a0a0a',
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
        <AntdApp
          notification={{
            placement: 'bottomRight',
            bottom: 20,
            maxCount: 3,
            stack: { threshold: 2 },
          }}
          message={{ maxCount: 3 }}
        >
          {children}
        </AntdApp>
      </ConfigProvider>
    </ThemeContext.Provider>
  )
}
