import type { CSSProperties } from 'react'

import {
  Award,
  BarChart3,
  BookOpen,
  Bot,
  BrainCircuit,
  Briefcase,
  CalendarCheck,
  Code2,
  Compass,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Home,
  Kanban,
  Landmark,
  Layers,
  Lightbulb,
  LockKeyhole,
  Megaphone,
  PenTool,
  Receipt,
  Scale,
  Server,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Workflow,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const AGENT_ROLE_ICON_MAP: Record<string, LucideIcon> = {
  'main-agent': Sparkles,
  'personal-executive-assistant-agent': CalendarCheck,
  'role-development-agent': Award,
  'career-talent-agent': Briefcase,
  'business-strategy-agent': Compass,
  'user-research-agent': Users,
  'product-solution-agent': Lightbulb,
  'interaction-ui-designer-agent': PenTool,
  'design-engineer-agent': Layers,
  'software-engineer-agent': Code2,
  'qa-security-engineer-agent': ShieldCheck,
  'ai-application-engineer-agent': BrainCircuit,
  'platform-operations-agent': Server,
  'research-knowledge-agent': BookOpen,
  'content-brand-agent': Megaphone,
  'growth-sales-agent': TrendingUp,
  'customer-success-agent': HeartHandshake,
  'finance-operations-agent': Receipt,
  'automation-tools-agent': Workflow,
  'data-analyst-agent': BarChart3,
  'project-manager-agent': Kanban,
  'investment-advisor-agent': Landmark,
  'learning-thinking-agent': GraduationCap,
  'health-longevity-agent': HeartPulse,
  'family-parenting-agent': Home,
  'legal-compliance-agent': Scale,
  'privacy-data-governance-agent': LockKeyhole,
}

export const getAgentRoleIcon = (slug?: string): LucideIcon =>
  (slug && AGENT_ROLE_ICON_MAP[slug]) || Bot

export const roleBadgeStyle = (color?: string): CSSProperties =>
  ({
    '--role-color': color || '#6857e8',
  }) as CSSProperties

export interface AgentRoleIconProps {
  slug?: string
  size?: number
  strokeWidth?: number
  className?: string
}

export const AgentRoleIcon = ({
  slug,
  size = 18,
  strokeWidth = 1.75,
  className,
}: AgentRoleIconProps) => {
  const Icon = getAgentRoleIcon(slug)
  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden="true"
    />
  )
}

export default AgentRoleIcon
