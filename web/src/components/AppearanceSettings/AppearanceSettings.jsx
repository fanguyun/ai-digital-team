import { useState } from 'react'

import { Button, Segmented } from 'antd'
import { Check, RotateCcw } from 'lucide-react'

import {
  DEFAULT_START_VIEW,
  START_VIEW_OPTIONS,
  loadDefaultStartView,
  resetDefaultStartView,
  saveDefaultStartView,
} from 'src/lib/defaultStartView'
import { useTheme } from 'src/theme'
import { DEFAULT_ACCENT, getAccentTokens } from 'src/themePresets'

const MODE_OPTIONS = [
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
  { label: '跟随系统', value: 'system' },
]

const AppearanceSettings = () => {
  const {
    theme,
    themePreference,
    setThemePreference,
    accent,
    setAccent,
    accentPresets,
    resetAppearance,
  } = useTheme()

  const [defaultStartView, setDefaultStartView] = useState(() =>
    loadDefaultStartView()
  )

  const isDefault =
    themePreference === 'light' &&
    accent === DEFAULT_ACCENT &&
    defaultStartView === DEFAULT_START_VIEW

  const handleStartViewChange = (nextView) => {
    setDefaultStartView(saveDefaultStartView(nextView))
  }

  const handleResetAll = () => {
    resetAppearance()
    setDefaultStartView(resetDefaultStartView())
  }

  const activeStartViewOption = START_VIEW_OPTIONS.find(
    (item) => item.value === defaultStartView
  )

  const handleAccentKeyDown = (event, index) => {
    const stepKeys = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    }
    const delta = stepKeys[event.key]
    if (!delta || !accentPresets.length) return
    event.preventDefault()
    const nextIndex =
      (index + delta + accentPresets.length) % accentPresets.length
    const nextPreset = accentPresets[nextIndex]
    setAccent(nextPreset.id)
    const buttons = event.currentTarget
      .closest('[role="radiogroup"]')
      ?.querySelectorAll('[role="radio"]')
    buttons?.[nextIndex]?.focus()
  }

  return (
    <div className="appearance-settings settings-panel-card">
      <div className="appearance-settings-head">
        <div>
          <h2>外观与主题</h2>
          <p>
            切换深浅外观模式与工作台强调色，改动立即生效并自动保存在当前浏览器。
          </p>
        </div>
        <Button
          icon={<RotateCcw size={14} aria-hidden="true" />}
          disabled={isDefault}
          onClick={handleResetAll}
        >
          恢复默认
        </Button>
      </div>

      <div className="appearance-settings-group">
        <span className="appearance-settings-label" id="appearance-mode-label">
          外观模式
        </span>
        <div>
          <Segmented
            aria-labelledby="appearance-mode-label"
            value={themePreference}
            options={MODE_OPTIONS}
            onChange={setThemePreference}
          />
        </div>
        <p className="appearance-settings-hint">
          当前生效：{theme === 'dark' ? '深色' : '浅色'}
          {themePreference === 'system' ? '（随系统设置自动切换）' : ''}
        </p>
      </div>

      <div className="appearance-settings-group">
        <span
          className="appearance-settings-label"
          id="appearance-start-view-label"
        >
          默认启动页
        </span>
        <div>
          <Segmented
            aria-labelledby="appearance-start-view-label"
            value={defaultStartView}
            options={START_VIEW_OPTIONS.map(({ value, label }) => ({
              value,
              label,
            }))}
            onChange={handleStartViewChange}
          />
        </div>
        <p className="appearance-settings-hint">
          打开应用时默认进入：{activeStartViewOption?.description || ''}
        </p>
      </div>

      <div className="appearance-settings-group">
        <span
          className="appearance-settings-label"
          id="appearance-accent-label"
        >
          主题色
        </span>
        <div
          className="accent-swatch-grid"
          role="radiogroup"
          aria-labelledby="appearance-accent-label"
        >
          {accentPresets.map((preset, index) => {
            const tokens = getAccentTokens(preset.id, theme)
            const selected = accent === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                className={`accent-swatch ${selected ? 'is-selected' : ''}`}
                style={{
                  '--swatch-color': tokens.accent,
                  '--swatch-soft': tokens.accentSoft,
                  '--swatch-line': tokens.accentLine,
                  '--swatch-on': tokens.onAccent,
                }}
                onClick={() => setAccent(preset.id)}
                onKeyDown={(event) => handleAccentKeyDown(event, index)}
              >
                <span className="accent-swatch-dot" aria-hidden="true">
                  {selected && <Check size={14} strokeWidth={2.5} />}
                </span>
                <span className="accent-swatch-copy">
                  <strong>{preset.label}</strong>
                  <small>{preset.description}</small>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="appearance-settings-group">
        <span className="appearance-settings-label">实时预览</span>
        <div className="appearance-preview">
          <Button type="primary">示例主按钮</Button>
          <span className="appearance-preview-badge">当前强调色标签</span>
          <span className="appearance-preview-focus">输入框聚焦效果</span>
        </div>
        <p className="appearance-settings-hint">
          说明：外观偏好仅保存在当前浏览器；语义状态色（正常 / 警告 /
          异常）保持固定，以便快速识别运行状态。
        </p>
      </div>
    </div>
  )
}

export default AppearanceSettings
