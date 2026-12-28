export const COMPOSER_SKILLS_QUERY = gql`
  query ComposerInstalledSkills {
    installedSkills {
      id
      name
      description
      tags
      path
      codexEnabled
      dshEnabled
      agyEnabled
    }
  }
`

export const isSkillEnabledForTool = (skill, tool) => {
  if (!skill) return false
  if (tool === 'codex') return Boolean(skill.codexEnabled)
  if (tool === 'deepseek-harness') return Boolean(skill.dshEnabled)
  if (tool === 'antigravity') return Boolean(skill.agyEnabled)
  return false
}

export const composePromptWithContext = ({
  text = '',
  attachedFiles = [],
  selectedSkills = [],
}) => {
  const raw = String(text || '').trim()
  const hasSkills = Array.isArray(selectedSkills) && selectedSkills.length > 0
  const hasFiles = Array.isArray(attachedFiles) && attachedFiles.length > 0
  if (!raw && !hasSkills && !hasFiles) return ''

  const parts = []
  if (hasSkills) {
    const skillLines = selectedSkills.map((s) => {
      const skillDoc = s.path ? `${s.path}/SKILL.md` : ''
      return skillDoc ? `- ${s.name}（${skillDoc}）` : `- ${s.name}`
    })
    parts.push(
      `请使用以下本地 Skill（先读取对应 SKILL.md 并遵循其规则）：\n${skillLines.join('\n')}`
    )
  }
  if (raw) {
    parts.push(raw)
  } else if (hasFiles) {
    parts.push('请结合以下本地文件进行分析处理：')
  } else if (hasSkills) {
    parts.push('请按上述 Skill 规范执行当前任务。')
  }
  if (hasFiles) {
    parts.push(
      `附件文件：\n${attachedFiles.map((f) => `- ${f.path}`).join('\n')}`
    )
  }
  return parts.join('\n\n')
}
