import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { ACCENT_PRESETS } from './themePresets'

const relativeLuminance = (hex) => {
  const clean = hex.replace('#', '')
  const channels = [0, 2, 4].map((offset) => {
    const srgb = parseInt(clean.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

const contrastRatio = (colorA, colorB) => {
  const l1 = relativeLuminance(colorA)
  const l2 = relativeLuminance(colorB)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

const webSrcDir = __dirname
const indexCssPath = path.join(webSrcDir, 'index.css')
const stylesDir = path.join(webSrcDir, 'styles')

describe('theme preset contrast and hover-surface guards', () => {
  it('ensures every accent preset passes WCAG AA (>= 4.5:1) in light and dark modes', () => {
    for (const preset of ACCENT_PRESETS) {
      for (const mode of ['light', 'dark']) {
        const tokens = preset[mode]
        const foreground = mode === 'light' ? '#0a0a0a' : '#f0f0f0'

        expect(
          contrastRatio(tokens.accent, tokens.onAccent)
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrastRatio(tokens.accentSoft, foreground)
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrastRatio(tokens.accentSoft, tokens.accent)
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps --hover-surface high-contrast and removes obsolete green --accent definition', () => {
    const css = readFileSync(indexCssPath, 'utf8')
    expect(css).not.toMatch(/--accent:\s*#32d74b/i)

    const lightMatch = css.match(/--hover-surface:\s*(#[0-9a-f]{6})/i)
    const darkBlock = css.slice(css.indexOf("[data-theme='dark']"))
    const darkMatch = darkBlock.match(/--hover-surface:\s*(#[0-9a-f]{6})/i)

    expect(lightMatch).toBeTruthy()
    expect(darkMatch).toBeTruthy()
    expect(contrastRatio(lightMatch[1], '#0a0a0a')).toBeGreaterThanOrEqual(10)
    expect(contrastRatio(darkMatch[1], '#f0f0f0')).toBeGreaterThanOrEqual(10)
  })

  it('forbids :hover rules from setting solid --accent/--primary/--inverse/--foreground backgrounds without explicit inverse text color', () => {
    const cssFiles = [indexCssPath]
    if (existsSync(stylesDir)) {
      for (const entry of readdirSync(stylesDir)) {
        if (entry.endsWith('.css')) {
          cssFiles.push(path.join(stylesDir, entry))
        }
      }
    }

    const violations = []
    const blockRe = /([^{}]*:hover[^{]*)\{([^}]*)\}/g
    const darkBgRe =
      /background(?:-color)?\s*:\s*var\(--(?:accent|primary|inverse|foreground)\s*\)/
    const inverseColorRe =
      /color\s*:\s*var\(--(?:on-accent|primary-foreground|on-inverse)\b/

    for (const filePath of cssFiles) {
      const content = readFileSync(filePath, 'utf8')
      let match
      while ((match = blockRe.exec(content)) !== null) {
        const selector = match[1].trim().replace(/\s+/g, ' ')
        const body = match[2]
        if (darkBgRe.test(body) && !inverseColorRe.test(body)) {
          const line = content.slice(0, match.index).split('\n').length
          violations.push(`${path.basename(filePath)}:${line} ${selector}`)
        }
      }
    }

    expect(violations).toEqual([])
  })
})
