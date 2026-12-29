import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type LocalPluginAgent = 'codex' | 'dsh' | 'agy'

export type InstalledPlugin = {
  id: string
  name: string
  displayName: string
  agent: LocalPluginAgent
  enabled: boolean
  version: string
  source: string
  description: string
  tags: string[]
  path: string
  capabilities: string[]
  skillNames: string[]
  readme: string
  updatedAt: Date
}

export type PluginScanConfig = {
  codexConfigPath: string
  codexCacheRoot: string
  dshProfileRoot: string
  agyPluginsRoot: string
  agySyncStatePath: string
}

const MAX_README_LENGTH = 60 * 1024
const AGENT_ORDER: Record<LocalPluginAgent, number> = {
  codex: 0,
  dsh: 1,
  agy: 2,
}

export const defaultPluginScanConfig = (
  homeDir = os.homedir()
): PluginScanConfig => ({
  codexConfigPath:
    process.env.CODEX_CONFIG_PATH ||
    path.join(homeDir, '.codex', 'config.toml'),
  codexCacheRoot:
    process.env.CODEX_PLUGINS_CACHE_DIR ||
    path.join(homeDir, '.codex', 'plugins', 'cache'),
  dshProfileRoot:
    process.env.DSH_PROFILE_DIR ||
    path.join(homeDir, '.dsh', 'profiles', 'desktop'),
  agyPluginsRoot:
    process.env.ANTIGRAVITY_PLUGINS_DIR ||
    path.join(homeDir, '.gemini', 'config', 'plugins'),
  agySyncStatePath:
    process.env.ANTIGRAVITY_PLUGIN_SYNC_PATH ||
    path.join(homeDir, '.gemini', 'config', 'remote_plugin_sync_state.json'),
})

const exists = (target: string) => {
  try {
    return fs.existsSync(target)
  } catch {
    return false
  }
}

const isDirectory = (target: string) => {
  try {
    return fs.statSync(target).isDirectory()
  } catch {
    return false
  }
}

const readDirectory = (dir: string): fs.Dirent[] => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

const readText = (filePath: string): string => {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return ''
  }
}

const readJson = (filePath: string): Record<string, unknown> | null => {
  const raw = readText(filePath)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

const readMtime = (target: string): Date => {
  try {
    return fs.statSync(target).mtime
  } catch {
    return new Date(0)
  }
}

const toStringList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

const readReadme = (dir: string): string => {
  if (!isDirectory(dir)) return ''
  const match = readDirectory(dir).find(
    (entry) =>
      (entry.isFile() || entry.isSymbolicLink()) &&
      entry.name.toLowerCase() === 'readme.md'
  )
  if (!match) return ''
  const raw = readText(path.join(dir, match.name)).trim()
  if (raw.length <= MAX_README_LENGTH) return raw
  return `${raw.slice(0, MAX_README_LENGTH).trimEnd()}\n\n> 文档过长，已截断显示。`
}

const findManifest = (
  dir: string,
  candidates: string[]
): Record<string, unknown> | null => {
  for (const rel of candidates) {
    const candidate = path.join(dir, rel)
    if (exists(candidate)) {
      const parsed = readJson(candidate)
      if (parsed) return parsed
    }
  }
  return null
}

const hasMcpServerConfig = (manifest: Record<string, unknown> | null) => {
  const mcpServers = manifest?.mcpServers
  if (!mcpServers) return false
  if (typeof mcpServers === 'string') return mcpServers.trim().length > 0
  if (Array.isArray(mcpServers)) return mcpServers.length > 0
  if (typeof mcpServers === 'object') {
    return Object.keys(mcpServers as Record<string, unknown>).length > 0
  }
  return false
}

const detectCapabilities = (
  dir: string,
  manifest: Record<string, unknown> | null,
  options?: { isDshPackage?: boolean }
) => {
  const capabilities: string[] = []
  let skillNames: string[] = []

  if (!isDirectory(dir)) {
    if (hasMcpServerConfig(manifest)) capabilities.push('MCP')
    return { capabilities, skillNames }
  }

  const skillsDir = path.join(dir, 'skills')
  if (isDirectory(skillsDir)) {
    skillNames = readDirectory(skillsDir)
      .filter((entry) => !entry.name.startsWith('.'))
      .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))
    if (skillNames.length > 0) {
      capabilities.push(`Skills (${skillNames.length})`)
    }
  }

  const hasMcpFile =
    exists(path.join(dir, '.mcp.json')) ||
    exists(path.join(dir, 'mcp.json')) ||
    exists(path.join(dir, 'mcp_config.json'))
  if (hasMcpFile || hasMcpServerConfig(manifest)) {
    capabilities.push('MCP')
  }

  if (options?.isDshPackage) {
    const dshMeta = manifest?.dsh
    if (dshMeta && typeof dshMeta === 'object' && !Array.isArray(dshMeta)) {
      const record = dshMeta as Record<string, unknown>
      if (record.client) capabilities.push('UI')
      if (record.bundle) capabilities.push('Bundle')
    }
  } else {
    if (isDirectory(path.join(dir, 'agents'))) capabilities.push('Agents')
    if (isDirectory(path.join(dir, 'commands'))) capabilities.push('Commands')
    if (isDirectory(path.join(dir, 'hooks'))) capabilities.push('Hooks')
    if (isDirectory(path.join(dir, 'rules'))) capabilities.push('Rules')
  }

  return { capabilities, skillNames }
}

const stripQuotes = (value: string) =>
  value.trim().replace(/^(['"])(.*)\1$/, '$2')

const parseCodexPluginEntries = (toml: string) => {
  const entries: Array<{ id: string; enabled: boolean }> = []
  let current: { id: string; enabled: boolean } | null = null

  const flush = () => {
    if (current) {
      entries.push(current)
      current = null
    }
  }

  for (const rawLine of toml.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const sectionMatch =
      /^\[plugins\.(?:"([^"]+)"|'([^']+)'|([^\]\s]+))\]$/.exec(line)
    if (sectionMatch) {
      flush()
      const pluginId = (
        sectionMatch[1] ||
        sectionMatch[2] ||
        sectionMatch[3] ||
        ''
      ).trim()
      if (pluginId) {
        current = { id: pluginId, enabled: true }
      }
      continue
    }

    if (line.startsWith('[')) {
      flush()
      continue
    }

    if (current) {
      const enabledMatch = /^enabled\s*=\s*(true|false)\b/.exec(line)
      if (enabledMatch) {
        current.enabled = enabledMatch[1] === 'true'
      }
    }
  }
  flush()
  return entries
}

const findLatestVersionDir = (pluginRoot: string): string | null => {
  if (!isDirectory(pluginRoot)) return null
  const dirs = readDirectory(pluginRoot)
    .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
    .map((entry) => {
      const fullPath = path.join(pluginRoot, entry.name)
      return { fullPath, mtimeMs: readMtime(fullPath).getTime() }
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
  return dirs[0]?.fullPath || null
}

const collectCodexPlugins = (config: PluginScanConfig): InstalledPlugin[] => {
  const toml = readText(config.codexConfigPath)
  if (!toml) return []

  const configMtime = readMtime(config.codexConfigPath)
  const entries = parseCodexPluginEntries(toml)
  const seen = new Set<string>()
  const plugins: InstalledPlugin[] = []

  for (const entry of entries) {
    if (seen.has(entry.id)) continue
    seen.add(entry.id)

    const atIndex = entry.id.lastIndexOf('@')
    const name = atIndex > 0 ? entry.id.slice(0, atIndex) : entry.id
    const catalog = atIndex > 0 ? entry.id.slice(atIndex + 1) : 'codex'
    const versionDir = findLatestVersionDir(
      path.join(config.codexCacheRoot, catalog, name)
    )

    if (!versionDir) {
      plugins.push({
        id: `codex:${entry.id}`,
        name,
        displayName: name,
        agent: 'codex',
        enabled: entry.enabled,
        version: '',
        source: catalog,
        description: catalog === 'openai-bundled' ? 'Codex 内置插件' : '',
        tags: [],
        path: config.codexConfigPath,
        capabilities: [],
        skillNames: [],
        readme: '',
        updatedAt: configMtime,
      })
      continue
    }

    const manifest = findManifest(versionDir, [
      '.codex-plugin/plugin.json',
      '.claude-plugin/plugin.json',
      'plugin.json',
    ])
    const iface =
      manifest?.interface &&
      typeof manifest.interface === 'object' &&
      !Array.isArray(manifest.interface)
        ? (manifest.interface as Record<string, unknown>)
        : null
    const displayName =
      (typeof iface?.displayName === 'string' && iface.displayName.trim()) ||
      (typeof manifest?.displayName === 'string' &&
        manifest.displayName.trim()) ||
      (typeof manifest?.name === 'string' && manifest.name.trim()) ||
      name
    const version =
      typeof manifest?.version === 'string'
        ? manifest.version.trim()
        : path.basename(versionDir)
    const description =
      typeof manifest?.description === 'string'
        ? manifest.description.trim()
        : ''
    const tags = toStringList(manifest?.keywords)
    const { capabilities, skillNames } = detectCapabilities(
      versionDir,
      manifest
    )

    plugins.push({
      id: `codex:${entry.id}`,
      name,
      displayName,
      agent: 'codex',
      enabled: entry.enabled,
      version,
      source: catalog,
      description,
      tags,
      path: versionDir,
      capabilities,
      skillNames,
      readme: readReadme(versionDir),
      updatedAt: readMtime(versionDir),
    })
  }

  return plugins
}

/**
 * 仅识别 cordis.patch.yml 顶级列表项中的 name 与同级（2 空格缩进）disabled: true，
 * 忽略深层缩进及 !!js 条件表达式，避免误判插件启停状态。
 */
const parseDshDisabledPackages = (yamlText: string): Set<string> => {
  const disabled = new Set<string>()
  if (!yamlText) return disabled

  let currentName = ''
  let currentDisabled = false

  const flush = () => {
    if (currentName && currentDisabled) {
      disabled.add(currentName)
    }
    currentName = ''
    currentDisabled = false
  }

  for (const rawLine of yamlText.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    if (/^-\s+/.test(rawLine)) {
      flush()
      const inlineName = /^-\s+name:\s*(.+)$/.exec(rawLine)
      if (inlineName) {
        currentName = stripQuotes(inlineName[1].replace(/\s+#.*$/, ''))
      }
      const inlineDisabled = /^-\s+disabled:\s*(.+)$/.exec(rawLine)
      if (inlineDisabled) {
        const val = inlineDisabled[1].replace(/\s+#.*$/, '').trim()
        if (val === 'true') currentDisabled = true
      }
      continue
    }

    const nameMatch = /^ {2}name:\s*(.+)$/.exec(rawLine)
    if (nameMatch) {
      currentName = stripQuotes(nameMatch[1].replace(/\s+#.*$/, ''))
      continue
    }

    const disabledMatch = /^ {2}disabled:\s*(.+)$/.exec(rawLine)
    if (disabledMatch) {
      const val = disabledMatch[1].replace(/\s+#.*$/, '').trim()
      if (val === 'true') {
        currentDisabled = true
      } else if (val === 'false') {
        currentDisabled = false
      }
    }
  }
  flush()
  return disabled
}

const resolveDshProfileRoot = (configuredRoot: string): string | null => {
  if (exists(path.join(configuredRoot, 'package.json'))) return configuredRoot
  const webFallback = path.join(path.dirname(configuredRoot), 'web')
  if (exists(path.join(webFallback, 'package.json'))) return webFallback
  return null
}

const classifyDshSource = (spec: string) => {
  if (spec.startsWith('link:')) return '本地链接'
  if (spec.startsWith('github:')) return 'GitHub'
  return 'npm'
}

const collectDshPlugins = (config: PluginScanConfig): InstalledPlugin[] => {
  const profileRoot = resolveDshProfileRoot(config.dshProfileRoot)
  if (!profileRoot) return []

  const profilePkgPath = path.join(profileRoot, 'package.json')
  const profilePkg = readJson(profilePkgPath)
  const deps =
    profilePkg?.dependencies &&
    typeof profilePkg.dependencies === 'object' &&
    !Array.isArray(profilePkg.dependencies)
      ? (profilePkg.dependencies as Record<string, unknown>)
      : null
  if (!deps) return []

  const disabledSet = parseDshDisabledPackages(
    readText(path.join(profileRoot, 'cordis.patch.yml'))
  )
  const fallbackMtime = readMtime(profilePkgPath)
  const plugins: InstalledPlugin[] = []

  for (const [pkgName, rawSpec] of Object.entries(deps)) {
    const spec = typeof rawSpec === 'string' ? rawSpec.trim() : ''
    const source = classifyDshSource(spec)
    const pluginDir = spec.startsWith('link:')
      ? path.resolve(profileRoot, spec.slice(5))
      : path.join(profileRoot, 'node_modules', pkgName)

    const pkgMeta = isDirectory(pluginDir)
      ? readJson(path.join(pluginDir, 'package.json'))
      : null
    const displayName =
      (typeof pkgMeta?.displayName === 'string' &&
        pkgMeta.displayName.trim()) ||
      pkgName
    const version =
      (typeof pkgMeta?.version === 'string' && pkgMeta.version.trim()) || spec
    const description =
      typeof pkgMeta?.description === 'string' ? pkgMeta.description.trim() : ''
    const tags = toStringList(pkgMeta?.keywords)
    const { capabilities, skillNames } = detectCapabilities(
      pluginDir,
      pkgMeta,
      { isDshPackage: true }
    )

    plugins.push({
      id: `dsh:${pkgName}`,
      name: pkgName,
      displayName,
      agent: 'dsh',
      enabled: !disabledSet.has(pkgName),
      version,
      source,
      description,
      tags,
      path: isDirectory(pluginDir) ? pluginDir : profilePkgPath,
      capabilities,
      skillNames,
      readme: readReadme(pluginDir),
      updatedAt: isDirectory(pluginDir) ? readMtime(pluginDir) : fallbackMtime,
    })
  }

  return plugins
}

const collectAgySyncMeta = (syncStatePath: string) => {
  const parsed = readJson(syncStatePath)
  const plugins = parsed?.plugins
  if (!plugins || typeof plugins !== 'object' || Array.isArray(plugins)) {
    return {} as Record<string, { marketplace?: string; version?: string }>
  }
  const map: Record<string, { marketplace?: string; version?: string }> = {}
  for (const [key, value] of Object.entries(
    plugins as Record<string, unknown>
  )) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const record = value as Record<string, unknown>
    map[key] = {
      marketplace:
        typeof record.marketplace === 'string'
          ? record.marketplace.trim()
          : undefined,
      version:
        typeof record.version === 'string' ? record.version.trim() : undefined,
    }
  }
  return map
}

const collectAgyPlugins = (config: PluginScanConfig): InstalledPlugin[] => {
  if (!isDirectory(config.agyPluginsRoot)) return []

  const syncMetaMap = collectAgySyncMeta(config.agySyncStatePath)
  const plugins: InstalledPlugin[] = []

  for (const entry of readDirectory(config.agyPluginsRoot)) {
    if (entry.name.startsWith('.')) continue
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue

    const pluginDir = path.join(config.agyPluginsRoot, entry.name)
    if (!isDirectory(pluginDir)) continue

    const manifest = findManifest(pluginDir, [
      'plugin.json',
      '.claude-plugin/plugin.json',
      '.antigravity-plugin/plugin.json',
      'manifest.json',
    ])
    if (!manifest) continue

    const syncMeta = syncMetaMap[entry.name]
    const name =
      (typeof manifest.name === 'string' && manifest.name.trim()) || entry.name
    const displayName =
      (typeof manifest.displayName === 'string' &&
        manifest.displayName.trim()) ||
      name
    const version =
      (typeof manifest.version === 'string' && manifest.version.trim()) ||
      syncMeta?.version ||
      ''
    const description =
      typeof manifest.description === 'string'
        ? manifest.description.trim()
        : ''
    const tags = [
      ...(typeof manifest.category === 'string' && manifest.category.trim()
        ? [manifest.category.trim()]
        : []),
      ...toStringList(manifest.keywords),
    ]
    const { capabilities, skillNames } = detectCapabilities(pluginDir, manifest)

    plugins.push({
      id: `agy:${entry.name}`,
      name,
      displayName,
      agent: 'agy',
      enabled: manifest.enabled !== false,
      version,
      source: syncMeta?.marketplace || '本地插件',
      description,
      tags: Array.from(new Set(tags)),
      path: pluginDir,
      capabilities,
      skillNames,
      readme: readReadme(pluginDir),
      updatedAt: readMtime(pluginDir),
    })
  }

  return plugins
}

export const collectInstalledPlugins = (
  config: PluginScanConfig = defaultPluginScanConfig()
): InstalledPlugin[] => {
  const all = [
    ...collectCodexPlugins(config),
    ...collectDshPlugins(config),
    ...collectAgyPlugins(config),
  ]

  return all.sort(
    (left, right) =>
      Number(right.enabled) - Number(left.enabled) ||
      AGENT_ORDER[left.agent] - AGENT_ORDER[right.agent] ||
      left.displayName.localeCompare(right.displayName, 'zh-CN')
  )
}
