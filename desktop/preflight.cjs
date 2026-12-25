'use strict'

const ACTIVE_RUNS_QUERY = [
  'query DesktopActiveRuns {',
  '  taskRuns(filter: { statuses: [QUEUED, RUNNING, WAITING_CONFIRMATION] }, first: 1) {',
  '    totalCount',
  '    statusCounts { status count }',
  '  }',
  '}',
].join('\n')

const RECENT_RUNS_QUERY = [
  'query DesktopRecentRuns {',
  '  taskRuns(first: 15) {',
  '    edges {',
  '      node {',
  '        id',
  '        title',
  '        status',
  '        platform',
  '        taskId',
  '        externalReference',
  '        summary',
  '        updatedAt',
  '      }',
  '    }',
  '  }',
  '}',
].join('\n')

const graphqlEndpoint = (apiUrl) => {
  const normalized = String(apiUrl || '').replace(/\/$/, '')
  return normalized.endsWith('/graphql') ? normalized : normalized + '/graphql'
}

const parseActiveRunCount = (payload) => {
  const value =
    payload && payload.data && payload.data.taskRuns
      ? payload.data.taskRuns.totalCount
      : undefined
  const count = value
  return Number.isInteger(count) && count >= 0 ? count : null
}

const readTaskStatus = async ({
  apiUrl,
  token,
  fetchImpl = globalThis.fetch,
} = {}) => {
  if (!token || typeof fetchImpl !== 'function') return null
  const response = await fetchImpl(graphqlEndpoint(apiUrl), {
    method: 'POST',
    signal: AbortSignal.timeout(4000),
    redirect: 'error',
    headers: {
      authorization: 'Bearer ' + token,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ query: ACTIVE_RUNS_QUERY }),
  })
  if (!response.ok) return null
  const payload = await response.json()
  if (Array.isArray(payload && payload.errors) && payload.errors.length)
    return null
  const total = parseActiveRunCount(payload)
  if (total === null) return null
  const groups = payload.data.taskRuns.statusCounts
  const count = (status) => {
    const value = groups?.find((group) => group.status === status)?.count
    return Number.isInteger(value) && value >= 0 ? value : null
  }
  return {
    total,
    running: count('RUNNING'),
    queued: count('QUEUED'),
    waiting: count('WAITING_CONFIRMATION'),
  }
}

const readRecentRuns = async ({
  apiUrl,
  token,
  fetchImpl = globalThis.fetch,
} = {}) => {
  if (!token || typeof fetchImpl !== 'function') return null
  const response = await fetchImpl(graphqlEndpoint(apiUrl), {
    method: 'POST',
    signal: AbortSignal.timeout(4000),
    redirect: 'error',
    headers: {
      authorization: 'Bearer ' + token,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ query: RECENT_RUNS_QUERY }),
  })
  if (!response.ok) return null
  const payload = await response.json()
  if (Array.isArray(payload && payload.errors) && payload.errors.length) {
    return null
  }
  const edges =
    payload && payload.data && payload.data.taskRuns
      ? payload.data.taskRuns.edges
      : null
  if (!Array.isArray(edges)) return null
  return edges.map((edge) => edge && edge.node).filter(Boolean)
}

const readActiveRunCount = async (options) =>
  (await readTaskStatus(options))?.total ?? null

const quitWarning = (count) => {
  if (count === null) {
    return '无法确认当前任务状态。退出应用会停止本地 API，请确认没有需要继续执行的任务。'
  }
  if (count > 0)
    return (
      '当前有 ' +
      count +
      ' 个任务正在排队、执行或等待确认。退出会停止本地服务，运行中的任务可能中断。'
    )
  return null
}

module.exports = {
  ACTIVE_RUNS_QUERY,
  RECENT_RUNS_QUERY,
  graphqlEndpoint,
  parseActiveRunCount,
  quitWarning,
  readActiveRunCount,
  readRecentRuns,
  readTaskStatus,
}
