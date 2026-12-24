import { toVaultPath, writeVaultFile } from './artifactVault'

const IDENTIFIER = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i
export const PLAN_MAX_BYTES = 200_000

export const saveTaskPlan = ({
  repoRoot,
  taskId,
  runId,
  content,
}: {
  repoRoot: string
  taskId: string
  runId: string
  content: string
}) => {
  if (!IDENTIFIER.test(taskId) || !IDENTIFIER.test(runId)) {
    throw new Error('方案任务标识无效')
  }
  const body = content.trim()
  if (!body) throw new Error('计划执行未返回方案正文，请重新生成方案')
  if (Buffer.byteLength(body, 'utf8') > PLAN_MAX_BYTES) {
    throw new Error('方案正文超过 200 KB，请缩小任务范围后重试')
  }

  const vaultPath = toVaultPath('plans', taskId, `${runId}.md`)
  try {
    return writeVaultFile(vaultPath, body, { repoRoot, exclusive: true })
  } catch (error) {
    if (error instanceof Error && error.message.includes('不能覆盖')) {
      throw new Error('该轮方案已存在且内容不同，不能覆盖')
    }
    throw error
  }
}
