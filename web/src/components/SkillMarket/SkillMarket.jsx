import { useMemo, useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Drawer,
  Flex,
  Input,
  Segmented,
  Skeleton,
  Tabs,
  Tag,
  Typography,
} from 'antd'
import { Menu, RefreshCw } from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import McpManagerTab from 'src/components/SkillMarket/McpManagerTab'
import {
  CATEGORY_ALL,
  buildTabs,
  mapCategories,
} from 'src/components/SkillMarket/skillCategories'
import { mapSkillOwners } from 'src/components/SkillMarket/skillOwners'

const MARKET_QUERY = gql`
  query InstalledCapabilities {
    installedPlugins {
      id
      name
      displayName
      agent
      enabled
      version
      source
      description
      tags
      path
      capabilities
      skillNames
      readme
      updatedAt
    }
    installedSkills {
      id
      name
      description
      source
      tags
      path
      updatedAt
      updatable
      body
      codexEnabled
      dshEnabled
      agyEnabled
    }
    installedMcpServers {
      id
      name
      entryId
      agent
      source
      editable
      enabled
      transport
      command
      args
      cwd
      url
      timeoutMs
      env {
        key
        value
        secret
        maskedPreview
      }
      headers {
        key
        value
        secret
        maskedPreview
      }
      configPath
      updatedAt
    }
  }
`

const UPDATE_SKILL = gql`
  mutation UpdateInstalledSkill($id: ID!) {
    updateInstalledSkill(id: $id) {
      message
      skill {
        id
        name
        description
        source
        tags
        path
        updatedAt
        updatable
        body
        codexEnabled
        dshEnabled
        agyEnabled
      }
    }
  }
`

const PLATFORM_BADGES = [
  { key: 'codex', label: 'Codex', field: 'codexEnabled' },
  { key: 'dsh', label: 'DSH', field: 'dshEnabled' },
  { key: 'agy', label: 'AGY', field: 'agyEnabled' },
]

const AGENT_META = {
  codex: { label: 'Codex', tool: 'codex' },
  dsh: { label: 'DSH', tool: 'deepseek-harness' },
  agy: { label: 'AGY', tool: 'antigravity' },
}

const formatVersion = (version) => {
  const trimmed = String(version || '').trim()
  if (!trimmed) return ''
  if (trimmed.includes(':')) return trimmed
  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`
}

const PlatformBadge = ({ label, enabled }) => (
  <Tag
    title={enabled ? `已启用 ${label}` : `未启用 ${label}`}
    aria-label={enabled ? `已启用 ${label}` : `未启用 ${label}`}
    style={{
      margin: 0,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      borderStyle: enabled ? 'solid' : 'dashed',
      borderColor: enabled ? 'var(--border-strong)' : 'var(--border)',
      background: enabled ? 'var(--secondary)' : 'transparent',
      color: enabled ? 'var(--text)' : 'var(--muted-light)',
    }}
  >
    <span
      aria-hidden="true"
      style={{ color: enabled ? 'var(--text)' : 'var(--muted-light)' }}
    >
      {enabled ? '●' : '○'}
    </span>
    {label}
  </Tag>
)

const PlatformStatus = ({ skill }) => (
  <Flex gap={6} wrap>
    {PLATFORM_BADGES.map((badge) => (
      <PlatformBadge
        key={badge.key}
        label={badge.label}
        enabled={Boolean(skill[badge.field])}
      />
    ))}
  </Flex>
)

const PluginStatusTag = ({ enabled }) => (
  <Tag
    style={{
      margin: 0,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      borderStyle: enabled ? 'solid' : 'dashed',
      borderColor: enabled ? 'var(--border-strong)' : 'var(--border)',
      background: enabled ? 'var(--secondary)' : 'transparent',
      color: enabled ? 'var(--text)' : 'var(--muted-light)',
    }}
  >
    <span
      aria-hidden="true"
      style={{ color: enabled ? 'var(--text)' : 'var(--muted-light)' }}
    >
      {enabled ? '●' : '○'}
    </span>
    {enabled ? '已启用' : '已停用'}
  </Tag>
)

const PluginAgentTag = ({ agent }) => {
  const meta = AGENT_META[agent] || { label: agent, tool: agent }
  return (
    <Tag
      style={{
        margin: 0,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        borderColor: 'var(--border)',
        background: 'transparent',
        color: 'var(--text)',
      }}
    >
      <AgentToolIcon tool={meta.tool} size={12} />
      <span>{meta.label}</span>
    </Tag>
  )
}

const AgentTag = ({ agent }) => (
  <Tag
    title={`${agent.name}（${agent.group}）· ${agent.role}`}
    style={{
      margin: 0,
      color: agent.color,
      borderColor: agent.color,
      background: 'transparent',
    }}
  >
    {agent.name}
  </Tag>
)

const SkillMarket = ({ activeTab, onTabChange, onOpenSidebar }) => {
  const { data, loading, error, refetch } = useQuery(MARKET_QUERY, {
    fetchPolicy: 'cache-and-network',
  })
  const [updateSkill] = useMutation(UPDATE_SKILL)
  const [internalTab, setInternalTab] = useState('plugins')
  const [agentFilter, setAgentFilter] = useState('all')
  const [pluginQuery, setPluginQuery] = useState('')
  const [selectedPluginId, setSelectedPluginId] = useState(null)
  const [category, setCategory] = useState(CATEGORY_ALL)
  const [skillQuery, setSkillQuery] = useState('')
  const [selectedSkillId, setSelectedSkillId] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [notice, setNotice] = useState(null)

  const currentTab =
    activeTab === 'plugins' || activeTab === 'skills' || activeTab === 'mcp'
      ? activeTab
      : internalTab
  const handleTabChange = (nextTab) => {
    setInternalTab(nextTab)
    onTabChange?.(nextTab)
  }

  const plugins = useMemo(
    () => data?.installedPlugins || [],
    [data?.installedPlugins]
  )
  const skills = useMemo(
    () => data?.installedSkills || [],
    [data?.installedSkills]
  )
  const mcpServers = useMemo(
    () => data?.installedMcpServers || [],
    [data?.installedMcpServers]
  )

  const pluginCounts = useMemo(() => {
    const counts = { all: plugins.length, codex: 0, dsh: 0, agy: 0 }
    for (const plugin of plugins) {
      if (plugin.agent === 'codex') counts.codex += 1
      else if (plugin.agent === 'dsh') counts.dsh += 1
      else if (plugin.agent === 'agy') counts.agy += 1
    }
    return counts
  }, [plugins])

  const visiblePlugins = useMemo(() => {
    const keyword = pluginQuery.trim().toLowerCase()
    return plugins.filter((plugin) => {
      if (agentFilter !== 'all' && plugin.agent !== agentFilter) return false
      if (!keyword) return true
      const searchable = [
        plugin.displayName,
        plugin.name,
        plugin.description,
        plugin.source,
        plugin.version,
        AGENT_META[plugin.agent]?.label || plugin.agent,
        ...(plugin.capabilities || []),
        ...(plugin.tags || []),
        ...(plugin.skillNames || []),
      ]
        .join(' ')
        .toLowerCase()
      return searchable.includes(keyword)
    })
  }, [agentFilter, pluginQuery, plugins])

  const selectedPlugin =
    plugins.find((plugin) => plugin.id === selectedPluginId) || null

  const categoryMap = useMemo(() => mapCategories(skills), [skills])
  const ownerMap = useMemo(() => mapSkillOwners(skills), [skills])
  const categoryTabs = useMemo(
    () => buildTabs(skills, categoryMap),
    [skills, categoryMap]
  )
  const visibleSkills = useMemo(() => {
    const keyword = skillQuery.trim().toLowerCase()
    return skills.filter((skill) => {
      const searchable = [
        skill.name,
        skill.description,
        skill.source,
        ...skill.tags,
      ]
        .join(' ')
        .toLowerCase()
      return (
        (category === CATEGORY_ALL || categoryMap.get(skill.id) === category) &&
        (!keyword || searchable.includes(keyword))
      )
    })
  }, [category, categoryMap, skillQuery, skills])

  const selectedSkill =
    skills.find((skill) => skill.id === selectedSkillId) || null

  const runRefresh = async () => {
    setRefreshing(true)
    setNotice(null)
    try {
      await refetch()
    } catch (refreshError) {
      setNotice({ type: 'error', message: refreshError.message })
    } finally {
      setRefreshing(false)
    }
  }

  const runUpdate = async (id) => {
    setUpdatingId(id)
    setNotice(null)
    try {
      const result = await updateSkill({ variables: { id } })
      setNotice({
        type: 'success',
        message: result.data.updateInstalledSkill.message,
      })
      await refetch()
    } catch (updateError) {
      setNotice({ type: 'error', message: updateError.message })
    } finally {
      setUpdatingId(null)
    }
  }

  const agentOptions = [
    { label: `全部 (${pluginCounts.all})`, value: 'all' },
    {
      label: (
        <span className="market-agent-opt">
          <AgentToolIcon tool="codex" size={13} />
          <span>Codex ({pluginCounts.codex})</span>
        </span>
      ),
      value: 'codex',
    },
    {
      label: (
        <span className="market-agent-opt">
          <AgentToolIcon tool="deepseek-harness" size={13} />
          <span>DSH ({pluginCounts.dsh})</span>
        </span>
      ),
      value: 'dsh',
    },
    {
      label: (
        <span className="market-agent-opt">
          <AgentToolIcon tool="antigravity" size={13} />
          <span>AGY ({pluginCounts.agy})</span>
        </span>
      ),
      value: 'agy',
    },
  ]

  return (
    <section className="workspace-view skill-market">
      <div className="page-intro">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="section-kicker">能力扩展</div>
          <h1>插件、Skill 与 MCP</h1>
          <p>
            管理各本地 Agent 的插件、岗位 Skill 与 MCP
            服务配置（修改前自动备份）。
          </p>
        </div>
      </div>

      <Tabs
        className="skill-market-tabs"
        activeKey={currentTab}
        items={[
          { key: 'plugins', label: `插件 (${plugins.length})` },
          { key: 'skills', label: `Skill (${skills.length})` },
          { key: 'mcp', label: `MCP (${mcpServers.length})` },
        ]}
        onChange={handleTabChange}
      />

      {notice && (
        <Alert
          style={{ marginTop: 16 }}
          type={notice.type}
          title={notice.message}
          showIcon
          closable
          onClose={() => setNotice(null)}
        />
      )}

      {currentTab === 'plugins' ? (
        <>
          <Flex
            gap={12}
            wrap
            align="center"
            className="market-filter-bar"
            style={{ margin: '18px 0' }}
          >
            <Segmented
              aria-label="按本地 Agent 筛选插件"
              value={agentFilter}
              options={agentOptions}
              onChange={(val) => setAgentFilter(String(val))}
            />
            <Input.Search
              aria-label="搜索插件"
              allowClear
              placeholder="搜索插件名称、简介、来源或能力"
              value={pluginQuery}
              style={{ width: 280 }}
              onChange={(event) => setPluginQuery(event.target.value)}
            />
            <Button
              icon={<RefreshCw size={16} />}
              loading={refreshing}
              style={{ marginLeft: 'auto' }}
              onClick={() => void runRefresh()}
            >
              刷新
            </Button>
          </Flex>

          {loading && !plugins.length && (
            <div className="skill-market-grid" aria-label="正在读取已安装插件">
              {[0, 1, 2].map((idx) => (
                <Card key={idx}>
                  <Skeleton active paragraph={{ rows: 2 }} />
                </Card>
              ))}
            </div>
          )}
          {error && !plugins.length && (
            <Alert type="error" showIcon title="暂时无法读取已安装插件。" />
          )}

          <div className="skill-market-grid">
            {visiblePlugins.map((plugin) => {
              const versionLabel = formatVersion(plugin.version)
              return (
                <Card
                  key={plugin.id}
                  hoverable
                  title={plugin.displayName || plugin.name}
                  extra={<PluginStatusTag enabled={Boolean(plugin.enabled)} />}
                  onClick={() => setSelectedPluginId(plugin.id)}
                >
                  <div className="meta-inline-strip">
                    <span className="meta-inline-item">
                      <AgentToolIcon
                        tool={AGENT_META[plugin.agent]?.tool || plugin.agent}
                        size={12}
                      />
                      <span>
                        {AGENT_META[plugin.agent]?.label || plugin.agent}
                      </span>
                    </span>
                    {versionLabel && (
                      <span className="meta-inline-item">{versionLabel}</span>
                    )}
                    {plugin.source && (
                      <span className="meta-inline-item">{plugin.source}</span>
                    )}
                  </div>
                  {(plugin.capabilities || []).length > 0 && (
                    <Flex
                      gap={6}
                      wrap
                      align="center"
                      style={{ marginBottom: 10 }}
                    >
                      {plugin.capabilities.map((cap) => (
                        <Tag key={cap} style={{ margin: 0 }}>
                          {cap}
                        </Tag>
                      ))}
                    </Flex>
                  )}
                  <Typography.Paragraph
                    type="secondary"
                    ellipsis={{ rows: 3 }}
                    style={{ marginBottom: 0 }}
                  >
                    {plugin.description || '暂无插件简介'}
                  </Typography.Paragraph>
                </Card>
              )
            })}
          </div>
          {!loading && !visiblePlugins.length && (
            <Typography.Text type="secondary">
              当前筛选条件下没有找到已安装插件。
            </Typography.Text>
          )}
        </>
      ) : currentTab === 'mcp' ? (
        <McpManagerTab
          servers={mcpServers}
          loading={loading}
          error={error}
          refreshing={refreshing}
          onRefresh={runRefresh}
          onNotice={setNotice}
        />
      ) : (
        <>
          <Tabs
            className="skill-market-tabs skill-market-subtabs"
            activeKey={category}
            items={categoryTabs.map((tab) => ({
              key: tab.key,
              label: tab.label,
            }))}
            onChange={setCategory}
          />

          <Flex gap={8} wrap style={{ margin: '18px 0' }}>
            <Input.Search
              aria-label="搜索技能"
              allowClear
              placeholder="搜索技能名称、简介或标签"
              value={skillQuery}
              style={{ width: 280 }}
              onChange={(event) => setSkillQuery(event.target.value)}
            />
            <Button
              icon={<RefreshCw size={16} />}
              loading={refreshing}
              style={{ marginLeft: 'auto' }}
              onClick={() => void runRefresh()}
            >
              刷新
            </Button>
          </Flex>

          {loading && !skills.length && (
            <div className="skill-market-grid" aria-label="正在读取已安装技能">
              {[0, 1, 2].map((idx) => (
                <Card key={idx}>
                  <Skeleton active paragraph={{ rows: 2 }} />
                </Card>
              ))}
            </div>
          )}
          {error && !skills.length && (
            <Alert type="error" showIcon title="暂时无法读取已安装技能。" />
          )}

          <div className="skill-market-grid">
            {visibleSkills.map((skill) => {
              const owners = ownerMap.get(skill.id) || []
              return (
                <Card
                  key={skill.id}
                  hoverable
                  title={skill.name}
                  extra={
                    skill.updatable ? (
                      <Button
                        type="text"
                        aria-label={`更新 ${skill.name}`}
                        icon={<RefreshCw size={16} />}
                        loading={updatingId === skill.id}
                        onClick={(event) => {
                          event.stopPropagation()
                          void runUpdate(skill.id)
                        }}
                      />
                    ) : null
                  }
                  onClick={() => setSelectedSkillId(skill.id)}
                >
                  <Flex
                    gap={6}
                    wrap
                    align="center"
                    style={{ marginBottom: 10 }}
                  >
                    <PlatformStatus skill={skill} />
                    {skill.tags.map((item) => (
                      <Tag key={item} style={{ margin: 0 }}>
                        {item}
                      </Tag>
                    ))}
                  </Flex>
                  {owners.length > 0 && (
                    <Flex
                      gap={6}
                      wrap
                      align="center"
                      style={{ marginBottom: 10 }}
                    >
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 12 }}
                      >
                        用于
                      </Typography.Text>
                      {owners.slice(0, 3).map((agent) => (
                        <AgentTag key={agent.slug} agent={agent} />
                      ))}
                      {owners.length > 3 && (
                        <Tag style={{ margin: 0 }}>+{owners.length - 3}</Tag>
                      )}
                    </Flex>
                  )}
                  <Typography.Paragraph type="secondary" ellipsis={{ rows: 3 }}>
                    {skill.description}
                  </Typography.Paragraph>
                </Card>
              )
            })}
          </div>
          {!loading && !visibleSkills.length && (
            <Typography.Text type="secondary">
              当前分类下没有符合筛选条件的技能。
            </Typography.Text>
          )}
        </>
      )}

      <Drawer
        title={
          selectedPlugin?.displayName || selectedPlugin?.name || '插件详情'
        }
        open={Boolean(selectedPlugin)}
        size="var(--drawer-width)"
        onClose={() => setSelectedPluginId(null)}
      >
        {selectedPlugin && (
          <>
            <Flex gap={6} wrap align="center" style={{ marginBottom: 16 }}>
              <PluginAgentTag agent={selectedPlugin.agent} />
              <PluginStatusTag enabled={Boolean(selectedPlugin.enabled)} />
              {formatVersion(selectedPlugin.version) && (
                <Tag style={{ margin: 0 }}>
                  {formatVersion(selectedPlugin.version)}
                </Tag>
              )}
              {selectedPlugin.source && (
                <Tag style={{ margin: 0 }}>{selectedPlugin.source}</Tag>
              )}
            </Flex>
            {(selectedPlugin.capabilities || []).length > 0 && (
              <Flex gap={6} wrap align="center" style={{ marginBottom: 12 }}>
                <Typography.Text type="secondary">能力</Typography.Text>
                {selectedPlugin.capabilities.map((cap) => (
                  <Tag key={cap} style={{ margin: 0 }}>
                    {cap}
                  </Tag>
                ))}
              </Flex>
            )}
            {(selectedPlugin.tags || []).length > 0 && (
              <Flex gap={6} wrap align="center" style={{ marginBottom: 12 }}>
                {selectedPlugin.tags.map((tag) => (
                  <Tag key={tag} style={{ margin: 0 }}>
                    {tag}
                  </Tag>
                ))}
              </Flex>
            )}
            <Typography.Paragraph>
              {selectedPlugin.description || '暂无插件简介'}
            </Typography.Paragraph>
            <Typography.Paragraph type="secondary" copyable>
              {selectedPlugin.path}
            </Typography.Paragraph>
            {(selectedPlugin.skillNames || []).length > 0 && (
              <Flex gap={6} wrap align="center" style={{ marginBottom: 16 }}>
                <Typography.Text type="secondary">包含的 Skill</Typography.Text>
                {selectedPlugin.skillNames.map((skillName) => (
                  <Tag key={skillName} style={{ margin: 0 }}>
                    {skillName}
                  </Tag>
                ))}
              </Flex>
            )}
            <div className="market-drawer-markdown">
              {selectedPlugin.readme ? (
                <MarkdownDocument
                  key={selectedPlugin.id}
                  content={selectedPlugin.readme}
                />
              ) : currentTab === 'mcp' ? (
                <McpManagerTab
                  servers={mcpServers}
                  loading={loading}
                  error={error}
                  refreshing={refreshing}
                  onRefresh={runRefresh}
                  onNotice={setNotice}
                />
              ) : (
                <Typography.Text type="secondary">
                  该插件未提供 README 说明文档。
                </Typography.Text>
              )}
            </div>
          </>
        )}
      </Drawer>

      <Drawer
        title={selectedSkill?.name || '技能详情'}
        open={Boolean(selectedSkill)}
        size="var(--drawer-width)"
        onClose={() => setSelectedSkillId(null)}
      >
        {selectedSkill && (
          <>
            <Flex gap={6} wrap align="center" style={{ marginBottom: 16 }}>
              <PlatformStatus skill={selectedSkill} />
              {selectedSkill.tags.map((item) => (
                <Tag key={item} style={{ margin: 0 }}>
                  {item}
                </Tag>
              ))}
            </Flex>
            {(ownerMap.get(selectedSkill.id) || []).length > 0 && (
              <Flex gap={6} wrap align="center" style={{ marginBottom: 16 }}>
                <Typography.Text type="secondary">用于</Typography.Text>
                {(ownerMap.get(selectedSkill.id) || []).map((agent) => (
                  <AgentTag key={agent.slug} agent={agent} />
                ))}
              </Flex>
            )}
            <Typography.Paragraph>
              {selectedSkill.description}
            </Typography.Paragraph>
            <Typography.Paragraph type="secondary" copyable>
              {selectedSkill.path}
            </Typography.Paragraph>
            <div className="market-drawer-markdown">
              <MarkdownDocument
                key={selectedSkill.id}
                content={selectedSkill.body || '这个技能没有更多说明。'}
              />
            </div>
          </>
        )}
      </Drawer>
    </section>
  )
}

export default SkillMarket
