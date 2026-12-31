import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  collectInstalledMcpServers,
  deleteLocalMcpServer,
  saveLocalMcpServer,
  toggleLocalMcpServer,
  type McpScanConfig,
} from './localMcpServers'

const createTempConfig = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pdt-mcp-test-'))
  const config: McpScanConfig = {
    codexConfigPath: path.join(root, '.codex', 'config.toml'),
    dshPatchPath: path.join(
      root,
      '.dsh',
      'profiles',
      'desktop',
      'cordis.patch.yml'
    ),
    agyMcpConfigPath: path.join(
      root,
      '.gemini',
      'antigravity',
      'mcp_config.json'
    ),
    agyAltMcpConfigPath: path.join(
      root,
      '.gemini',
      'config',
      'mcp_config.json'
    ),
    agyPluginsRoot: path.join(root, '.gemini', 'config', 'plugins'),
  }
  return {
    root,
    config,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  }
}

const writeFile = (filePath: string, content: string) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}

describe('localMcpServers', () => {
  it('reads, creates, edits (preserving secrets & comments), toggles, and deletes Codex TOML MCPs', () => {
    const { config, cleanup } = createTempConfig()
    try {
      writeFile(
        config.codexConfigPath,
        [
          '# 顶部注释',
          'model = "gpt-5"',
          '',
          '[mcp_servers.context7]',
          'url = "https://mcp.context7.com/mcp"',
          '',
          '[mcp_servers.context7.http_headers]',
          'CONTEXT7_API_KEY = "ctx7sk-secret-value-999"',
          '',
          '[mcp_servers.local-tools]',
          'command = "npx"',
          'args = [',
          '  "-y",',
          '  "@modelcontextprotocol/server-redis",',
          ']',
          'startup_timeout_sec = 45',
          '',
          '[features]',
          'sandbox = true',
          '',
        ].join('\n')
      )

      const initial = collectInstalledMcpServers(config)
      expect(initial).toHaveLength(2)
      const ctx = initial.find((s) => s.name === 'context7')!
      expect(ctx.transport).toBe('http')
      expect(ctx.headers[0]).toMatchObject({
        key: 'CONTEXT7_API_KEY',
        value: '',
        secret: true,
      })
      expect(ctx.headers[0].maskedPreview).toContain('•••')

      // Edit context7 keeping masked secret intact
      saveLocalMcpServer(
        {
          id: ctx.id,
          agent: 'codex',
          name: 'context7',
          enabled: true,
          transport: 'http',
          url: 'https://mcp.context7.com/mcp/v2',
          timeoutMs: 30000,
          headers: [
            {
              key: 'CONTEXT7_API_KEY',
              value: '',
              keepExistingSecret: true,
            },
          ],
        },
        config
      )

      const afterEdit = fs.readFileSync(config.codexConfigPath, 'utf8')
      expect(afterEdit).toContain('# 顶部注释')
      expect(afterEdit).toContain('model = "gpt-5"')
      expect(afterEdit).toContain('[features]\nsandbox = true')
      expect(afterEdit).toContain(
        'CONTEXT7_API_KEY = "ctx7sk-secret-value-999"'
      )
      expect(afterEdit).toContain('url = "https://mcp.context7.com/mcp/v2"')
      expect(fs.existsSync(`${config.codexConfigPath}.pdt.bak`)).toBe(true)

      // Toggle off & verify secret still kept
      const toggled = toggleLocalMcpServer(
        { id: ctx.id, enabled: false },
        config
      )
      expect(toggled.server.enabled).toBe(false)
      expect(fs.readFileSync(config.codexConfigPath, 'utf8')).toContain(
        'CONTEXT7_API_KEY = "ctx7sk-secret-value-999"'
      )

      // Create new stdio MCP
      const created = saveLocalMcpServer(
        {
          agent: 'codex',
          name: 'my-stdio',
          enabled: true,
          transport: 'stdio',
          command: 'node',
          args: ['server.js'],
          env: [{ key: 'DEBUG', value: '1' }],
        },
        config
      )
      expect(created.server.id).toBe('codex:my-stdio')

      // Delete created MCP
      deleteLocalMcpServer({ id: 'codex:my-stdio' }, config)
      const finalNames = collectInstalledMcpServers(config).map((s) => s.name)
      expect(finalNames).toEqual(['context7', 'local-tools'])
    } finally {
      cleanup()
    }
  })

  it('reads, creates, edits (preserving !!js & providers), toggles, and deletes DSH YAML MCPs', () => {
    const { config, cleanup } = createTempConfig()
    try {
      writeFile(
        config.dshPatchPath,
        [
          '# DSH patch header',
          '- id: llm-pi-ai',
          '  config:',
          '    dynamic: !!js "() => true"',
          '',
          '- insert:',
          '    - id: mcp-siyuan',
          "      name: '@deepseek-ai/dsh-mcp-client'",
          '      config:',
          '        serverName: siyuan',
          '        transport: stdio',
          '        command: uvx',
          "        args: [ '--from', 'siyuan-mcp-server==0.31.0', 'siyuan-mcp-server' ]",
          '        toolCallTimeoutMs: 120000',
          '        env:',
          "          SIYUAN_API_URL: 'http://100.97.159.72:6806'",
          "          SIYUAN_API_TOKEN: 'secret-token-abc123'",
          '',
          '- insert:',
          '    - id: preset-gm',
          "      name: '@deepseek-ai/dsh-agent-preset'",
          '      config:',
          '        id: gm',
          '- id: mcp-siyuan',
          '  disabled: true',
          '',
        ].join('\n')
      )

      const initial = collectInstalledMcpServers(config)
      expect(initial).toHaveLength(1)
      expect(initial[0]).toMatchObject({
        id: 'dsh:mcp-siyuan',
        name: 'siyuan',
        enabled: false,
        transport: 'stdio',
        command: 'uvx',
        args: ['--from', 'siyuan-mcp-server==0.31.0', 'siyuan-mcp-server'],
        timeoutMs: 120000,
      })
      const tokenEnv = initial[0].env.find((e) => e.key === 'SIYUAN_API_TOKEN')!
      expect(tokenEnv.secret).toBe(true)
      expect(tokenEnv.value).toBe('')

      // Toggle back on (should remove conflicting standalone disabled override)
      const toggled = toggleLocalMcpServer(
        { id: 'dsh:mcp-siyuan', enabled: true },
        config
      )
      expect(toggled.server.enabled).toBe(true)
      const afterToggle = fs.readFileSync(config.dshPatchPath, 'utf8')
      expect(afterToggle).toContain('dynamic: !!js "() => true"')
      expect(afterToggle).toContain('preset-gm')
      expect(afterToggle).toContain('secret-token-abc123')
      expect(fs.existsSync(`${config.dshPatchPath}.pdt.bak`)).toBe(true)

      // Create a streamable-http MCP
      const created = saveLocalMcpServer(
        {
          agent: 'dsh',
          name: 'docs',
          enabled: true,
          transport: 'streamable-http',
          url: 'https://example.com/mcp',
          headers: [{ key: 'API_KEY', value: 'my-key-999' }],
        },
        config
      )
      expect(created.server.id).toBe('dsh:mcp-docs')

      // Delete created MCP
      deleteLocalMcpServer({ id: 'dsh:mcp-docs' }, config)
      const finalItems = collectInstalledMcpServers(config)
      expect(finalItems.map((s) => s.id)).toEqual(['dsh:mcp-siyuan'])
      expect(fs.readFileSync(config.dshPatchPath, 'utf8')).toContain(
        'dynamic: !!js "() => true"'
      )
    } finally {
      cleanup()
    }
  })

  it('manages AGY user JSON MCPs, keeps plugin MCPs read-only, and validates inputs', () => {
    const { config, cleanup } = createTempConfig()
    try {
      writeFile(
        config.agyMcpConfigPath,
        JSON.stringify(
          {
            customRootKey: { keep: true },
            mcpServers: {
              github: {
                command: 'npx',
                args: ['-y', '@modelcontextprotocol/server-github'],
                env: { GITHUB_TOKEN: 'ghp_secretvalue123' },
              },
            },
          },
          null,
          2
        )
      )
      writeFile(
        path.join(config.agyPluginsRoot, 'context7', 'mcp_config.json'),
        JSON.stringify({
          mcpServers: {
            context7: {
              serverUrl: 'https://mcp.context7.com/mcp',
            },
          },
        })
      )

      const initial = collectInstalledMcpServers(config)
      expect(initial).toHaveLength(2)
      const userMcp = initial.find((s) => s.name === 'github')!
      const pluginMcp = initial.find((s) => s.name === 'context7')!
      expect(userMcp.editable).toBe(true)
      expect(pluginMcp.editable).toBe(false)

      // Reject mutations on read-only plugin MCP
      expect(() =>
        toggleLocalMcpServer({ id: pluginMcp.id, enabled: false }, config)
      ).toThrow(/只读/)
      expect(() => deleteLocalMcpServer({ id: pluginMcp.id }, config)).toThrow(
        /只读/
      )

      // Edit keeping secret & non-mcpServers root key
      saveLocalMcpServer(
        {
          id: userMcp.id,
          agent: 'agy',
          name: 'github',
          enabled: false,
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
          env: [{ key: 'GITHUB_TOKEN', value: '', keepExistingSecret: true }],
        },
        config
      )
      const rawJson = JSON.parse(
        fs.readFileSync(config.agyMcpConfigPath, 'utf8')
      )
      expect(rawJson.customRootKey).toEqual({ keep: true })
      expect(rawJson.mcpServers.github.disabled).toBe(true)
      expect(rawJson.mcpServers.github.env.GITHUB_TOKEN).toBe(
        'ghp_secretvalue123'
      )

      // Validation errors
      expect(() =>
        saveLocalMcpServer(
          {
            agent: 'agy',
            name: 'bad name!',
            transport: 'stdio',
            command: 'node',
          },
          config
        )
      ).toThrow(/服务名称/)
      expect(() =>
        saveLocalMcpServer(
          {
            agent: 'agy',
            name: 'bad-url',
            transport: 'sse',
            url: 'ftp://example.com',
          },
          config
        )
      ).toThrow(/http/)
      expect(() =>
        saveLocalMcpServer(
          {
            agent: 'agy',
            name: 'no-cmd',
            transport: 'stdio',
            command: '',
          },
          config
        )
      ).toThrow(/command/)
    } finally {
      cleanup()
    }
  })
})
