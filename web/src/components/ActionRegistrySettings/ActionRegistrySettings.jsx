import { useEffect, useState } from 'react'

import { Button, Input, Select, Switch, Tag } from 'antd'
import { Plus, RotateCcw, Trash2 } from 'lucide-react'

import {
  ACTION_REGISTRY_EVENT,
  addCustomAction,
  getActionRegistry,
  removeCustomAction,
  resetActionRegistryPrefs,
  updateActionOverride,
} from 'src/lib/actionRegistry'

import agentManifest from '../../../../agents/manifest.json'

const agentOptions = (agentManifest.agents || []).map((agent) => ({
  label: agent.name,
  value: agent.slug,
}))

const agentNameFor = (slug) =>
  (agentManifest.agents || []).find((agent) => agent.slug === slug)?.name ||
  slug

const ActionRegistrySettings = () => {
  const [actions, setActions] = useState(() => getActionRegistry())
  const [alias, setAlias] = useState('')
  const [label, setLabel] = useState('')
  const [agentSlug, setAgentSlug] = useState('main-agent')
  const [readOnly, setReadOnly] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const sync = () => setActions(getActionRegistry())
    window.addEventListener(ACTION_REGISTRY_EVENT, sync)
    return () => window.removeEventListener(ACTION_REGISTRY_EVENT, sync)
  }, [])

  const handleAdd = (event) => {
    event.preventDefault()
    setError('')
    try {
      addCustomAction({
        alias,
        label: label || alias,
        agentSlug,
        readOnly,
        pinned: true,
      })
      setAlias('')
      setLabel('')
      setReadOnly(true)
    } catch (err) {
      setError(err?.message || '添加失败')
    }
  }

  return (
    <div
      className="appearance-settings ant-card ant-card-bordered"
      style={{ padding: 20 }}
    >
      <div className="appearance-settings-head">
        <div>
          <h2>快捷动作与别名</h2>
          <p>
            悬浮命令条（⌥Space）与命令面板（⌘K）共用这一份注册表，修改立即生效。
          </p>
        </div>
        <Button
          icon={<RotateCcw size={14} aria-hidden="true" />}
          onClick={() => resetActionRegistryPrefs()}
        >
          恢复默认
        </Button>
      </div>

      <div className="action-registry-list">
        {actions.map((action) => (
          <div key={action.id} className="action-registry-row">
            <Input
              aria-label={`${action.label}的短别名`}
              value={action.alias}
              maxLength={16}
              style={{ width: 96 }}
              onChange={(event) =>
                updateActionOverride(action.id, { alias: event.target.value })
              }
            />
            <div className="action-registry-info">
              <strong>{action.label}</strong>
              <small>
                {action.kind === 'open-actions'
                  ? '直达待处理收件箱'
                  : `${agentNameFor(action.agentSlug)} · ${action.readOnly ? '只读分析' : '方案确认'}`}
              </small>
            </div>
            <Tag color={action.builtin ? 'default' : 'blue'}>
              {action.builtin ? '内置' : '自定义'}
            </Tag>
            <div className="action-registry-pin">
              <span>置顶</span>
              <Switch
                size="small"
                checked={action.pinned}
                aria-label={`置顶 ${action.label}`}
                onChange={(checked) =>
                  updateActionOverride(action.id, { pinned: checked })
                }
              />
            </div>
            {!action.builtin && (
              <Button
                type="text"
                danger
                aria-label={`删除 ${action.label}`}
                icon={<Trash2 size={14} aria-hidden="true" />}
                onClick={() => removeCustomAction(action.id)}
              />
            )}
          </div>
        ))}
      </div>

      <form className="action-registry-form" onSubmit={handleAdd}>
        <span className="appearance-settings-label">新增自定义快捷动作</span>
        <div className="action-registry-form-row">
          <Input
            placeholder="短别名（如：周报）"
            aria-label="新快捷动作短别名"
            value={alias}
            maxLength={16}
            style={{ width: 140 }}
            onChange={(event) => setAlias(event.target.value)}
          />
          <Input
            placeholder="显示名称（可选）"
            aria-label="新快捷动作名称"
            value={label}
            maxLength={32}
            style={{ width: 170 }}
            onChange={(event) => setLabel(event.target.value)}
          />
          <Select
            aria-label="新快捷动作目标岗位"
            value={agentSlug}
            options={agentOptions}
            style={{ width: 170 }}
            onChange={setAgentSlug}
          />
          <Select
            aria-label="新快捷动作权限模式"
            value={readOnly ? 'readonly' : 'plan'}
            style={{ width: 130 }}
            onChange={(val) => setReadOnly(val === 'readonly')}
            options={[
              { value: 'readonly', label: '只读分析' },
              { value: 'plan', label: '方案确认' },
            ]}
          />
          <Button
            type="primary"
            htmlType="submit"
            icon={<Plus size={14} aria-hidden="true" />}
          >
            添加
          </Button>
        </div>
        {error && (
          <p className="appearance-settings-hint" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

export default ActionRegistrySettings
