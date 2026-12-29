import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { collectInstalledPlugins, type PluginScanConfig } from './localPlugins'

const writeFile = (filePath: string, content: string) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}

const makeTempDir = () =>
  fs.mkdtempSync(path.join(os.tmpdir(), 'local-plugins-test-'))

describe('collectInstalledPlugins', () => {
  const dirsToClean: string[] = []

  const makeConfig = (): { root: string; config: PluginScanConfig } => {
    const root = makeTempDir()
    dirsToClean.push(root)
    return {
      root,
      config: {
        codexConfigPath: path.join(root, '.codex', 'config.toml'),
        codexCacheRoot: path.join(root, '.codex', 'plugins', 'cache'),
        dshProfileRoot: path.join(root, '.dsh', 'profiles', 'desktop'),
        agyPluginsRoot: path.join(root, '.gemini', 'config', 'plugins'),
        agySyncStatePath: path.join(
          root,
          '.gemini',
          'config',
          'remote_plugin_sync_state.json'
        ),
      },
    }
  }

  afterEach(() => {
    while (dirsToClean.length > 0) {
      const target = dirsToClean.pop()
      if (target && fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true })
      }
    }
  })

  it('returns an empty list when all directories are missing', () => {
    const { config } = makeConfig()
    expect(collectInstalledPlugins(config)).toEqual([])
  })

  it('scans Codex cached plugins, disabled flags, and bundled fallbacks', () => {
    const { config } = makeConfig()
    writeFile(
      config.codexConfigPath,
      [
        '[plugins."figma@openai-api-curated"]',
        'enabled = true',
        '[plugins."old-plugin@openai-api-curated"]',
        'enabled = false',
        '[plugins."browser@openai-bundled"]',
        'enabled = true',
        '[other]',
        'enabled = false',
      ].join('\n')
    )

    const figmaDir = path.join(
      config.codexCacheRoot,
      'openai-api-curated',
      'figma',
      '1.2.3'
    )
    writeFile(
      path.join(figmaDir, '.codex-plugin', 'plugin.json'),
      JSON.stringify({
        name: 'figma',
        version: '1.2.3',
        description: 'Figma workflow plugin',
        keywords: ['design', 'ui'],
        interface: { displayName: 'Figma' },
      })
    )
    writeFile(path.join(figmaDir, '.mcp.json'), '{}')
    writeFile(path.join(figmaDir, 'README.md'), '# Figma Plugin\n\nUsage docs')
    fs.mkdirSync(path.join(figmaDir, 'skills', 'figma-inspect'), {
      recursive: true,
    })
    fs.mkdirSync(path.join(figmaDir, 'skills', '.hidden'), {
      recursive: true,
    })

    const result = collectInstalledPlugins(config)
    expect(result).toHaveLength(3)

    const figma = result.find((p) => p.id === 'codex:figma@openai-api-curated')
    expect(figma).toMatchObject({
      agent: 'codex',
      displayName: 'Figma',
      enabled: true,
      version: '1.2.3',
      source: 'openai-api-curated',
      description: 'Figma workflow plugin',
      tags: ['design', 'ui'],
      capabilities: ['Skills (1)', 'MCP'],
      skillNames: ['figma-inspect'],
      readme: '# Figma Plugin\n\nUsage docs',
    })

    const browser = result.find((p) => p.id === 'codex:browser@openai-bundled')
    expect(browser).toMatchObject({
      agent: 'codex',
      displayName: 'browser',
      enabled: true,
      source: 'openai-bundled',
      description: 'Codex 内置插件',
      path: config.codexConfigPath,
    })

    const oldPlugin = result.find(
      (p) => p.id === 'codex:old-plugin@openai-api-curated'
    )
    expect(oldPlugin?.enabled).toBe(false)
    // 已启用项应排在已停用项之前
    expect(result[result.length - 1].id).toBe(
      'codex:old-plugin@openai-api-curated'
    )
  })

  it('scans DSH npm, GitHub, and link dependencies with top-level disabled patch', () => {
    const { root, config } = makeConfig()
    const linkedDir = path.join(root, 'local-dsh-plugin')
    writeFile(
      path.join(linkedDir, 'package.json'),
      JSON.stringify({
        name: 'my-local-plugin',
        version: '0.5.0',
        description: 'Local linked DSH plugin',
        keywords: ['local'],
        dsh: { client: { platform: 'web' }, bundle: { patch: './cordis.yml' } },
      })
    )
    writeFile(path.join(linkedDir, 'README.md'), '# Local Plugin')

    writeFile(
      path.join(config.dshProfileRoot, 'package.json'),
      JSON.stringify({
        name: 'dsh-profile-desktop',
        dependencies: {
          'my-local-plugin': `link:${path.relative(config.dshProfileRoot, linkedDir)}`,
          'dsh-github-pkg': 'github:org/dsh-github-pkg#main',
          '@scope/npm-pkg': '1.0.0',
        },
      })
    )
    writeFile(
      path.join(
        config.dshProfileRoot,
        'node_modules',
        '@scope',
        'npm-pkg',
        'package.json'
      ),
      JSON.stringify({
        name: '@scope/npm-pkg',
        version: '1.0.0',
        description: 'Scoped npm package',
      })
    )
    writeFile(
      path.join(config.dshProfileRoot, 'cordis.patch.yml'),
      [
        '- id: github-disabled',
        '  name: "dsh-github-pkg"',
        '  disabled: true',
        '- id: nested-condition',
        '  name: "@scope/npm-pkg"',
        '  config:',
        '    sub:',
        "      disabled: !!js process.platform === 'win32'",
        '    disabled: true',
      ].join('\n')
    )

    const result = collectInstalledPlugins(config)
    const localPkg = result.find((p) => p.id === 'dsh:my-local-plugin')
    expect(localPkg).toMatchObject({
      agent: 'dsh',
      enabled: true,
      version: '0.5.0',
      source: '本地链接',
      capabilities: ['UI', 'Bundle'],
      readme: '# Local Plugin',
    })

    const npmPkg = result.find((p) => p.id === 'dsh:@scope/npm-pkg')
    expect(npmPkg).toMatchObject({
      agent: 'dsh',
      enabled: true,
      source: 'npm',
      version: '1.0.0',
    })

    const githubPkg = result.find((p) => p.id === 'dsh:dsh-github-pkg')
    expect(githubPkg).toMatchObject({
      agent: 'dsh',
      enabled: false,
      source: 'GitHub',
      version: 'github:org/dsh-github-pkg#main',
    })
  })

  it('scans AGY plugins with sync state marketplace metadata and capabilities', () => {
    const { config } = makeConfig()
    writeFile(
      config.agySyncStatePath,
      JSON.stringify({
        plugins: {
          context7: {
            marketplace: 'antigravity-plugins-partners',
            version: '1.0.1',
          },
        },
      })
    )

    const ctxDir = path.join(config.agyPluginsRoot, 'context7')
    writeFile(
      path.join(ctxDir, 'plugin.json'),
      JSON.stringify({
        name: 'context7',
        displayName: 'Context7',
        version: '1.0.1',
        description: 'Docs lookup',
        category: 'developer',
        keywords: ['docs'],
      })
    )
    writeFile(path.join(ctxDir, 'mcp_config.json'), '{}')
    fs.mkdirSync(path.join(ctxDir, 'rules'), { recursive: true })
    fs.mkdirSync(path.join(ctxDir, 'skills', 'context7-mcp'), {
      recursive: true,
    })

    const localDir = path.join(config.agyPluginsRoot, 'custom-local')
    writeFile(
      path.join(localDir, 'plugin.json'),
      JSON.stringify({
        name: 'custom-local',
        enabled: false,
        description: 'Disabled local plugin',
      })
    )

    const result = collectInstalledPlugins(config)
    const ctx = result.find((p) => p.id === 'agy:context7')
    expect(ctx).toMatchObject({
      agent: 'agy',
      displayName: 'Context7',
      enabled: true,
      version: '1.0.1',
      source: 'antigravity-plugins-partners',
      tags: ['developer', 'docs'],
      capabilities: ['Skills (1)', 'MCP', 'Rules'],
      skillNames: ['context7-mcp'],
    })

    const local = result.find((p) => p.id === 'agy:custom-local')
    expect(local).toMatchObject({
      agent: 'agy',
      enabled: false,
      source: '本地插件',
    })
  })
})
