import { createContext, useContext, useEffect, useMemo, useState } from 'react'

import { ConfigProvider, theme as antdTheme } from 'antd'
import zhCN from 'antd/locale/zh_CN'

const STORAGE_KEY = 'pdt-theme'

const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
})

export const useTheme = () => useContext(ThemeContext)

const readTheme = () => {
  if (
    typeof document !== 'undefined' &&
    document.documentElement.dataset.theme
  ) {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  }
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(readTheme)
  const toggleTheme = () =>
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Ignore storage failures in private browsing.
    }
  }, [theme])

  const antdThemeConfig = useMemo(() => {
    const isDark = theme === 'dark'
    return {
      algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      token: {
        colorPrimary: isDark ? '#2fb87d' : '#157f59',
        colorPrimaryHover: isDark ? '#3ecf90' : '#116949',
        colorPrimaryActive: isDark ? '#239a67' : '#0e573d',
        colorTextLightSolid: isDark ? '#0b1812' : '#ffffff',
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
          activeShadow: isDark
            ? '0 0 0 2px rgba(47, 184, 125, 0.24)'
            : '0 0 0 2px rgba(21, 127, 89, 0.16)',
        },
        Select: {
          colorBgContainer: isDark ? '#161614' : '#ffffff',
          optionSelectedBg: isDark ? '#173327' : '#edf7f2',
        },
        Tabs: {
          inkBarColor: isDark ? '#2fb87d' : '#157f59',
          itemSelectedColor: isDark ? '#f3f3ee' : '#1c1c1a',
          itemHoverColor: isDark ? '#f3f3ee' : '#1c1c1a',
        },
      },
    }
  }, [theme])

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <ConfigProvider locale={zhCN} theme={antdThemeConfig}>
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  )
}
