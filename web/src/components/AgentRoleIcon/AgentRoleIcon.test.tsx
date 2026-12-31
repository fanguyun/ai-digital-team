import { render } from '@testing-library/react'
import { Bot } from 'lucide-react'

import agentManifest from '../../../../agents/manifest.json'

import AgentRoleIcon, {
  AGENT_ROLE_ICON_MAP,
  getAgentRoleIcon,
  roleBadgeStyle,
} from './AgentRoleIcon'

describe('AgentRoleIcon', () => {
  it('maps every agent slug in manifest.json to a unique lucide icon', () => {
    const slugs = agentManifest.agents.map((agent) => agent.slug)
    const icons = slugs.map((slug) => AGENT_ROLE_ICON_MAP[slug])

    expect(slugs.length).toBe(27)
    for (const slug of slugs) {
      expect(AGENT_ROLE_ICON_MAP[slug]).toBeDefined()
    }
    expect(new Set(icons).size).toBe(slugs.length)
  })

  it('falls back to Bot for unknown slugs and renders an aria-hidden svg', () => {
    expect(getAgentRoleIcon('unknown-role')).toBe(Bot)
    expect(getAgentRoleIcon(undefined)).toBe(Bot)

    const { container } = render(
      <AgentRoleIcon slug="software-engineer-agent" size={20} />
    )
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('width', '20')
    expect(svg).toHaveAttribute('height', '20')
  })

  it('builds role badge CSS custom property style with default fallback', () => {
    expect(roleBadgeStyle('#3c6edb')).toEqual({ '--role-color': '#3c6edb' })
    expect(roleBadgeStyle()).toEqual({ '--role-color': '#6857e8' })
  })
})
