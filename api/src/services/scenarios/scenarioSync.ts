import { createHash } from 'node:crypto'

import { db } from 'src/lib/db'
import {
  resolveRepoRoot,
  type RoleEvaluationToolId,
} from 'src/lib/roleEvaluationDispatch'
import { readThreadMessages } from 'src/lib/roleEvaluationSessions'
import {
  isInjectedUserMessage,
  parseSessionReference,
  stripSystemReminders,
} from 'src/lib/sessionTrace'

import { ALLOWED_TOOLS } from './scenarioConfig'

export const HARNESS_META_MESSAGE_RE = /^Time sampled while preparing turn/
const SYNC_MAX_SESSIONS = 5
const SYNC_MAX_MESSAGES_PER_SESSION = 20

const normalizeCompareText = (value: string) =>
  value.replace(/\s+/g, ' ').trim()

export const parseMeta = (
  raw: string | null | undefined
): {
  tool: string | null
  agentSlug: string | null
  actionLabel: string | null
  source: string | null
  syncKey: string | null
} => {
  if (!raw) {
    return {
      tool: null,
      agentSlug: null,
      actionLabel: null,
      source: null,
      syncKey: null,
    }
  }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return {
        tool: null,
        agentSlug: null,
        actionLabel: null,
        source: null,
        syncKey: null,
      }
    }
    return {
      tool: typeof parsed.tool === 'string' ? parsed.tool : null,
      agentSlug: typeof parsed.agentSlug === 'string' ? parsed.agentSlug : null,
      actionLabel:
        typeof parsed.actionLabel === 'string' ? parsed.actionLabel : null,
      source: typeof parsed.source === 'string' ? parsed.source : null,
      syncKey: typeof parsed.syncKey === 'string' ? parsed.syncKey : null,
    }
  } catch {
    return {
      tool: null,
      agentSlug: null,
      actionLabel: null,
      source: null,
      syncKey: null,
    }
  }
}

export const formatThreadMessages = <TTask>(
  messages: Array<{
    id: string
    threadKey: string
    scenarioId: string | null
    role: string
    content: string
    taskId: string | null
    runbookRunId: string | null
    metaJson: string | null
    createdAt: Date
  }>,
  taskMap: Map<string, TTask>
) =>
  messages.flatMap((msg) => {
    const meta = parseMeta(msg.metaJson)
    let content = msg.content
    if (meta.source?.startsWith('synced:')) {
      const trimmed = msg.content.trim()
      const cleaned =
        msg.role === 'user' ? stripSystemReminders(trimmed) : trimmed
      if (
        !cleaned ||
        isInjectedUserMessage(msg.role, cleaned) ||
        HARNESS_META_MESSAGE_RE.test(cleaned)
      ) {
        return []
      }
      content = cleaned
    }
    return [
      {
        id: msg.id,
        threadKey: msg.threadKey,
        scenarioId: msg.scenarioId,
        role: msg.role,
        content,
        taskId: msg.taskId,
        runbookRunId: msg.runbookRunId,
        tool: meta.tool,
        agentSlug: meta.agentSlug,
        actionLabel: meta.actionLabel,
        source: meta.source,
        task: msg.taskId ? (taskMap.get(msg.taskId) ?? null) : null,
        createdAt: msg.createdAt,
      },
    ]
  })

export const syncExternalSessionMessages = async ({
  threadKey,
  scenarioId,
  taskRows,
  existingMessages,
}: {
  threadKey: string
  scenarioId: string | null
  taskRows: Array<{
    id: string
    agentSlug: string
    updatedAt: Date
    project?: { name: string; repoPath: string } | null
    runs?: Array<{
      id: string
      platform: string
      status: string
      summary: string | null
      logPath?: string | null
      externalReference?: string | null
    }>
  }>
  existingMessages: Array<{
    role: string
    content: string
    metaJson: string | null
  }>
}): Promise<number> => {
  const existingSyncKeys = new Set<string>()
  const existingUserTexts = new Set<string>()
  for (const msg of existingMessages) {
    const meta = parseMeta(msg.metaJson)
    if (meta.syncKey) existingSyncKeys.add(meta.syncKey)
    if (msg.role === 'user') {
      const normalized = normalizeCompareText(msg.content)
      if (normalized) existingUserTexts.add(normalized)
    }
  }

  const seenSessions = new Set<string>()
  const candidates = [...taskRows]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, SYNC_MAX_SESSIONS)

  let inserted = 0
  let repoRoot: string | null = null

  for (const task of candidates) {
    const latestRun = task.runs?.[0]
    if (!latestRun?.externalReference) continue
    const platform = latestRun.platform as RoleEvaluationToolId
    if (!ALLOWED_TOOLS.has(platform)) continue
    const { sessionId } = parseSessionReference(latestRun.externalReference)
    if (!sessionId) continue
    const sessionKey = `${platform}:${sessionId}`
    if (seenSessions.has(sessionKey)) continue
    seenSessions.add(sessionKey)

    let projectRoot = task.project?.repoPath || ''
    if (!projectRoot) {
      if (repoRoot === null) {
        try {
          repoRoot = resolveRepoRoot()
        } catch {
          repoRoot = ''
        }
      }
      projectRoot = repoRoot
    }

    let threadMsgs: Array<{
      role: 'user' | 'assistant'
      content: string
      createdAt: Date
    }> = []
    try {
      threadMsgs = await readThreadMessages({
        tool: platform,
        sessionId,
        projectRoot,
      })
    } catch {
      continue
    }
    if (!threadMsgs.length) continue

    let inExternalTurn = false
    const pendingToCreate: Array<{
      role: 'user' | 'assistant'
      content: string
      createdAt: Date
      syncKey: string
    }> = []

    for (let idx = 0; idx < threadMsgs.length; idx += 1) {
      const item = threadMsgs[idx]
      const rawContent = (item.content || '').trim()
      if (!rawContent) continue
      const content =
        item.role === 'user' ? stripSystemReminders(rawContent) : rawContent
      if (!content) continue
      if (isInjectedUserMessage(item.role, content)) continue
      if (HARNESS_META_MESSAGE_RE.test(content)) continue

      if (item.role === 'user') {
        const isFlockPrompt =
          content.startsWith('My request:') ||
          content.startsWith('## 本轮续聊请求') ||
          existingUserTexts.has(normalizeCompareText(content))
        if (isFlockPrompt) {
          inExternalTurn = false
          continue
        }
        inExternalTurn = true
      } else if (!inExternalTurn) {
        continue
      }

      const hash = createHash('sha256')
        .update(`${item.role}\0${content}`)
        .digest('hex')
        .slice(0, 12)
      const syncKey = `${platform}:${sessionId}:${idx}:${hash}`
      if (existingSyncKeys.has(syncKey)) continue
      existingSyncKeys.add(syncKey)
      pendingToCreate.push({
        role: item.role,
        content,
        createdAt: item.createdAt,
        syncKey,
      })
    }

    for (const item of pendingToCreate.slice(-SYNC_MAX_MESSAGES_PER_SESSION)) {
      await db.scenarioMessage.create({
        data: {
          threadKey,
          scenarioId,
          role: item.role,
          content: item.content,
          taskId: task.id,
          createdAt: item.createdAt,
          metaJson: JSON.stringify({
            tool: platform,
            agentSlug: task.agentSlug,
            source: `synced:${platform}`,
            syncKey: item.syncKey,
          }),
        },
      })
      inserted += 1
    }
  }

  return inserted
}
