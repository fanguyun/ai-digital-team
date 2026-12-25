import { fireEvent, render, screen } from '@testing-library/react'

import { ThemeProvider } from 'src/theme'
import {
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT,
  THEME_STORAGE_KEY,
} from 'src/themePresets'

import AppearanceSettings from './AppearanceSettings'

describe('AppearanceSettings', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
  })

  it('switches theme mode and accent preset and persists them to localStorage', () => {
    render(
      <ThemeProvider>
        <AppearanceSettings />
      </ThemeProvider>
    )

    const defaultRadio = screen.getByRole('radio', { name: /极简单色/ })
    expect(defaultRadio).toBeChecked()
    expect(document.documentElement.dataset.accent).toBe(DEFAULT_ACCENT)

    fireEvent.click(screen.getByText('深色'))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    const blueRadio = screen.getByRole('radio', { name: /钴蓝/ })
    fireEvent.click(blueRadio)
    expect(blueRadio).toBeChecked()
    expect(defaultRadio).not.toBeChecked()
    expect(document.documentElement.dataset.accent).toBe('blue')
    expect(window.localStorage.getItem(ACCENT_STORAGE_KEY)).toBe('blue')

    const resetButton = screen.getByRole('button', { name: /恢复默认/ })
    expect(resetButton).toBeEnabled()
    fireEvent.click(resetButton)

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.accent).toBe(DEFAULT_ACCENT)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(window.localStorage.getItem(ACCENT_STORAGE_KEY)).toBe(DEFAULT_ACCENT)
  })
})
