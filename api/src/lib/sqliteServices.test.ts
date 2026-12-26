import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

jest.mock('./taskEnvironment', () => ({
  checkTaskEnvironment: jest
    .fn()
    .mockResolvedValue({ ready: true, checks: [] }),
}))
jest.mock('./agentDispatch', () => ({
  ...jest.requireActual('./agentDispatch'),
  spawnTaskAgent: jest.fn().mockReturnValue({ pid: process.pid }),
}))

const root = mkdtempSync(path.join(tmpdir(), 'pdt 100% '))
const originalEnv = process.env
process.env = {
  ...originalEnv,
  PDT_STORAGE: 'sqlite',
  PDT_SQLITE_URL: pathToFileURL(path.join(root, 'pdt.sqlite')).href,
  WORKFLOWS_ENABLED: 'true',
}

const { db, storageProvider } =
  jest.requireActual<typeof import('./db')>('./db')
const { createTask, dispatchTask, reviewTask } = jest.requireActual<
  typeof import('../services/tasks/tasks')
>('../services/tasks/tasks')
const { createResearchWorkflow, workflowTemplates } =
  jest.requireActual<typeof import('./workflowRuntime')>('./workflowRuntime')
const { upsertDeepSeekSession } = jest.requireActual<
  typeof import('./deepseekSessionSync')
>('./deepseekSessionSync')

beforeAll(() => {
  expect(storageProvider).toBe('sqlite')
})

afterAll(async () => {
  process.env = originalEnv
  await db.$disconnect()
  rmSync(root, { recursive: true, force: true })
})

it('reserves a single dispatch and queues the next task for the same role', async () => {
  const input = {
    title: '验证任务',
    brief: '读取项目',
    acceptance: '返回摘要',
    readOnly: true,
    useKnowledge: false,
    agentSlug: 'software-engineer-agent',
  }
  const first = await createTask({ input })
  const second = await createTask({ input })
  const results = await Promise.allSettled([
    dispatchTask({ id: first.id }),
    dispatchTask({ id: first.id }),
  ])
  expect(
    results.filter((result) => result.status === 'fulfilled')
  ).toHaveLength(1)
  expect(await db.taskRun.count({ where: { taskId: first.id } })).toBe(1)
  expect(await db.taskEvent.count()).toBe(1)
  expect(await dispatchTask({ id: second.id })).toMatchObject({
    status: 'QUEUED',
  })
  await db.task.update({
    where: { id: first.id },
    data: { status: 'AWAITING_REVIEW' },
  })
  await reviewTask({ id: first.id, decision: 'APPROVE', note: '验收通过' })
  expect(
    await db.task.findUniqueOrThrow({ where: { id: first.id } })
  ).toMatchObject({ status: 'DONE' })
})

it('writes and reads the workflow definition and ordered steps', async () => {
  const template = (await workflowTemplates())[0]
  const task = await createResearchWorkflow({
    templateKey: template.key,
    title: '验证',
    questions: '问题',
    scope: '本机',
  })
  const workflow = await db.taskWorkflow.findUniqueOrThrow({
    where: { taskId: task.id },
    include: { steps: { orderBy: { ordinal: 'asc' } } },
  })
  expect(workflow.steps.map((step) => step.key)).toEqual(
    template.steps.map((step) => step.key)
  )
  expect(workflow.definition).toMatchObject({ key: template.key })
})

it('synchronizes a session twice without duplicating its events', async () => {
  const snapshot = {
    sessionId: 'session-1',
    platform: 'deepseek-harness',
    title: '测试会话',
    cwdName: 'ai-digital-team',
    primaryAgent: 'software-engineer-agent',
    startedAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T01:00:00Z'),
    status: 'COMPLETED',
    stage: 'DELIVERY',
    modelId: 'deepseek-flash',
  } as const
  await upsertDeepSeekSession(snapshot)
  const count = await db.taskEvent.count()
  await upsertDeepSeekSession(snapshot)
  expect(await db.taskEvent.count()).toBe(count)
  expect(
    await db.taskRun.count({ where: { platform: 'deepseek-harness' } })
  ).toBe(1)
})
