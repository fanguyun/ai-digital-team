export const buildL0ContextPrompt = ({
  parsed,
  project = null,
  clipboardText = '',
  attachedFiles = [],
} = {}) => {
  const lines = [
    `My request: ${parsed?.title || '协作任务'}`,
    '',
    `- 执行岗位：${parsed?.agentName || parsed?.agentSlug || '数字总经理'}（\`${parsed?.agentSlug || 'main-agent'}\`）`,
    `- 岗位规则：\`agents/${parsed?.agentSlug || 'main-agent'}/AGENTS.md\``,
    `- 建议引擎：${parsed?.toolLabel || parsed?.tool || 'Codex'}`,
    `- 权限模式：${parsed?.readOnly ? '只读分析（禁止写入）' : '先确认方案后再写入'}`,
  ]

  if (project?.name) {
    lines.push(
      `- 目标项目：${project.name}${project.defaultBranch ? `（默认分支：${project.defaultBranch}）` : ''}`
    )
  }

  lines.push('', '## 任务需求', parsed?.brief || parsed?.title || '')

  if (parsed?.acceptance) {
    lines.push('', '## 验收要求', parsed.acceptance)
  }

  if (clipboardText && clipboardText.trim()) {
    lines.push('', '## 附加剪贴板内容', clipboardText.trim())
  }

  if (Array.isArray(attachedFiles) && attachedFiles.length > 0) {
    lines.push('', '## 附加文件', ...attachedFiles.map((file) => `- ${file}`))
  }

  return lines.join('\n')
}
