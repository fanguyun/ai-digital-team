import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export type OpsEnv = 'dev' | 'staging' | 'prod'
export type RunbookScenarioKey =
  'k8s-deploy-image' | 'k8s-log-analysis' | 'k8s-health-report'

export type OpsPresetApp = {
  name: string
  workload: string
  container: string
}

export type OpsPresetNamespace = {
  name: string
  apps: OpsPresetApp[]
}

export type OpsPresetData = {
  key: string
  name: string
  kubeContext: string
  env: OpsEnv
  namespaces: OpsPresetNamespace[]
}

export type KubectlRunner = (
  args: string[],
  options?: { timeoutMs?: number }
) => Promise<{ stdout: string; stderr: string }>

export const defaultKubectlRunner: KubectlRunner = async (
  args,
  { timeoutMs = 30_000 } = {}
) => {
  const result = await execFileAsync('kubectl', args, {
    timeout: timeoutMs,
    maxBuffer: 8 * 1024 * 1024,
    shell: false,
  })
  return {
    stdout: String(result.stdout || ''),
    stderr: String(result.stderr || ''),
  }
}

const CONTEXT_RE = /^[A-Za-z0-9._:@/-]{1,128}$/
const K8S_NAME_RE = /^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/
const WORKLOAD_RE =
  /^(deployment|statefulset|daemonset)\/[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/
const IMAGE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/:@-]{2,255}$/
const PRESET_KEY_RE = /^[a-z0-9][a-z0-9_-]{1,47}$/
const ALLOWED_ENVS = new Set<OpsEnv>(['dev', 'staging', 'prod'])
const ALLOWED_SINCE = new Set(['15m', '1h', '6h', '24h', '72h', '168h'])

export const assertSafeTailLines = (value?: number | null): number => {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 200
  return Math.min(Math.max(Math.round(n), 50), 1000)
}

export const assertSafeContext = (value: string): string => {
  const trimmed = String(value || '').trim()
  if (!CONTEXT_RE.test(trimmed) || trimmed.startsWith('-')) {
    throw new Error(`非法的 kubectl context：${trimmed}`)
  }
  return trimmed
}

export const assertSafeK8sName = (value: string, label = '名称'): string => {
  const trimmed = String(value || '').trim()
  if (!K8S_NAME_RE.test(trimmed)) {
    throw new Error(`非法的 Kubernetes ${label}：${trimmed}`)
  }
  return trimmed
}

export const assertSafeWorkload = (value: string): string => {
  const trimmed = String(value || '').trim()
  if (!WORKLOAD_RE.test(trimmed)) {
    throw new Error(
      `非法的 workload（仅允许 deployment/statefulset/daemonset）：${trimmed}`
    )
  }
  return trimmed
}

export const assertSafeContainer = (value: string): string =>
  assertSafeK8sName(value, '容器名')

export const assertSafeImage = (value: string): string => {
  const trimmed = String(value || '').trim()
  if (
    !IMAGE_RE.test(trimmed) ||
    trimmed.includes('..') ||
    trimmed.startsWith('-')
  ) {
    throw new Error(`非法的镜像引用：${trimmed}`)
  }
  return trimmed
}

export const assertSafeEnv = (value: string): OpsEnv => {
  const trimmed = String(value || '')
    .trim()
    .toLowerCase() as OpsEnv
  if (!ALLOWED_ENVS.has(trimmed)) {
    throw new Error(`环境级别仅支持 dev / staging / prod：${value}`)
  }
  return trimmed
}

export const assertSafeSince = (value?: string | null): string => {
  const trimmed = String(value || '1h').trim()
  return ALLOWED_SINCE.has(trimmed) ? trimmed : '1h'
}

export const validateOpsPresetInput = (input: {
  key: string
  name: string
  kubeContext: string
  env?: string | null
  namespaces: Array<{
    name: string
    apps: Array<{
      name: string
      workload?: string | null
      container?: string | null
    }>
  }>
}): OpsPresetData => {
  const key = String(input.key || '').trim()
  if (!PRESET_KEY_RE.test(key)) {
    throw new Error('预设 key 需为 2～48 位小写字母、数字、下划线或连字符')
  }
  const name = String(input.name || '').trim()
  if (!name || name.length > 80) {
    throw new Error('集群预设名称需为 1～80 个字符')
  }
  const kubeContext = assertSafeContext(input.kubeContext)
  const env = assertSafeEnv(input.env || 'staging')
  if (!Array.isArray(input.namespaces) || input.namespaces.length === 0) {
    throw new Error('请至少配置一个命名空间')
  }
  const seenNs = new Set<string>()
  const namespaces: OpsPresetNamespace[] = input.namespaces.map((ns) => {
    const nsName = assertSafeK8sName(ns.name, '命名空间')
    if (seenNs.has(nsName)) {
      throw new Error(`命名空间重复：${nsName}`)
    }
    seenNs.add(nsName)
    if (!Array.isArray(ns.apps) || ns.apps.length === 0) {
      throw new Error(`命名空间 ${nsName} 至少需要一个应用`)
    }
    const seenApps = new Set<string>()
    const apps: OpsPresetApp[] = ns.apps.map((app) => {
      const appName = assertSafeK8sName(app.name, '应用名')
      if (seenApps.has(appName)) {
        throw new Error(`命名空间 ${nsName} 下应用重复：${appName}`)
      }
      seenApps.add(appName)
      const workload = assertSafeWorkload(
        app.workload?.trim() || `deployment/${appName}`
      )
      const container = assertSafeContainer(app.container?.trim() || appName)
      return { name: appName, workload, container }
    })
    return { name: nsName, apps }
  })
  return { key, name, kubeContext, env, namespaces }
}

/** 唯一允许的变更命令：仅更新指定容器镜像，绝不修改其他配置 */
export const buildSetImageArgs = ({
  kubeContext,
  namespace,
  workload,
  container,
  image,
}: {
  kubeContext: string
  namespace: string
  workload: string
  container: string
  image: string
}): string[] => {
  const ctx = assertSafeContext(kubeContext)
  const ns = assertSafeK8sName(namespace, '命名空间')
  const wl = assertSafeWorkload(workload)
  const ct = assertSafeContainer(container)
  const img = assertSafeImage(image)
  return ['--context', ctx, '-n', ns, 'set', 'image', wl, `${ct}=${img}`]
}

export const formatKubectlCommand = (args: string[]): string =>
  `kubectl ${args.join(' ')}`

export const formatSetImageCommand = (params: {
  kubeContext: string
  namespace: string
  workload: string
  container: string
  image: string
}): string => formatKubectlCommand(buildSetImageArgs(params))

export const formatRolloutStatusCommand = ({
  kubeContext,
  namespace,
  workload,
}: {
  kubeContext: string
  namespace: string
  workload: string
}): string => {
  const ctx = assertSafeContext(kubeContext)
  const ns = assertSafeK8sName(namespace, '命名空间')
  const wl = assertSafeWorkload(workload)
  return formatKubectlCommand([
    '--context',
    ctx,
    '-n',
    ns,
    'rollout',
    'status',
    wl,
    '--timeout=120s',
  ])
}

export const probeKubeContexts = async (
  runner: KubectlRunner = defaultKubectlRunner
): Promise<{
  available: boolean
  contexts: string[]
  error: string | null
}> => {
  try {
    const { stdout } = await runner(['config', 'get-contexts', '-o', 'name'], {
      timeoutMs: 10_000,
    })
    const contexts = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    return { available: true, contexts, error: null }
  } catch (error) {
    return {
      available: false,
      contexts: [],
      error:
        error instanceof Error ? error.message : '无法读取 kubectl context',
    }
  }
}

export type PodSummary = {
  name: string
  phase: string
  ready: boolean
  restarts: number
  waitingReasons: string[]
  images: string[]
  createdAt: string | null
  startedAt: string | null
  lastTerminatedReason: string | null
  cpu?: string | null
  memory?: string | null
}

export type K8sEventItem = {
  type: string
  reason: string
  message: string
  object: string
  count: number
  lastTimestamp: string
}

export type WorkloadSnapshot = {
  currentImage: string | null
  lastDeployedAt: string | null
  desiredReplicas: number
  readyReplicas: number
  updatedReplicas: number
  availableReplicas: number
  pods: PodSummary[]
  warningEvents: Array<{
    reason: string
    message: string
    object: string
    count: number
    lastTimestamp: string
  }>
  recentEvents: K8sEventItem[]
}

export const formatDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  const totalMinutes = Math.floor(ms / 60_000)
  if (totalMinutes < 1) return '< 1分钟'
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return hours > 0 ? `${days}天 ${hours}小时` : `${days}天`
  if (hours > 0)
    return minutes > 0 ? `${hours}小时 ${minutes}分` : `${hours}小时`
  return `${minutes}分钟`
}

const formatIsoLocal = (iso?: string | null): string => {
  if (!iso) return '—'
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return iso
  return new Date(ts).toISOString().replace('T', ' ').slice(0, 19) + 'Z'
}

const parseJsonSafe = <T>(raw: string, fallback: T): T => {
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

const labelSelectorFromWorkload = (workloadJson: Record<string, unknown>) => {
  const spec = (workloadJson.spec || {}) as Record<string, unknown>
  const selector = (spec.selector || {}) as Record<string, unknown>
  const matchLabels = (selector.matchLabels || {}) as Record<string, string>
  return Object.entries(matchLabels)
    .map(([key, value]) => `${key}=${value}`)
    .join(',')
}

export const inspectWorkloadSnapshot = async (
  params: {
    kubeContext: string
    namespace: string
    workload: string
    container: string
  },
  runner: KubectlRunner = defaultKubectlRunner
): Promise<WorkloadSnapshot> => {
  const ctx = assertSafeContext(params.kubeContext)
  const ns = assertSafeK8sName(params.namespace, '命名空间')
  const wl = assertSafeWorkload(params.workload)
  const ct = assertSafeContainer(params.container)
  const workloadName = wl.split('/')[1]

  const wlResult = await runner([
    '--context',
    ctx,
    '-n',
    ns,
    'get',
    wl,
    '-o',
    'json',
  ])
  const wlJson = parseJsonSafe<Record<string, unknown>>(wlResult.stdout, {})
  const spec = (wlJson.spec || {}) as Record<string, unknown>
  const status = (wlJson.status || {}) as Record<string, unknown>
  const template = (spec.template || {}) as Record<string, unknown>
  const podSpec = (template.spec || {}) as Record<string, unknown>
  const containers = Array.isArray(podSpec.containers)
    ? (podSpec.containers as Array<{ name?: string; image?: string }>)
    : []
  const matchedContainer =
    containers.find((item) => item.name === ct) || containers[0]
  const currentImage = matchedContainer?.image || null

  const wlMeta = (wlJson.metadata || {}) as { creationTimestamp?: string }
  const wlConditions = Array.isArray(status.conditions)
    ? (status.conditions as Array<{
        type?: string
        lastUpdateTime?: string
      }>)
    : []
  const progressingCondition = wlConditions.find(
    (c) => c.type === 'Progressing' && c.lastUpdateTime
  )
  const lastDeployedAt =
    progressingCondition?.lastUpdateTime || wlMeta.creationTimestamp || null

  const selector = labelSelectorFromWorkload(wlJson)
  const podArgs = ['--context', ctx, '-n', ns, 'get', 'pods', '-o', 'json']
  if (selector) podArgs.push('-l', selector)
  const podsResult = await runner(podArgs).catch(() => ({ stdout: '{}' }))
  const podsJson = parseJsonSafe<{ items?: Array<Record<string, unknown>> }>(
    podsResult.stdout,
    {}
  )
  const pods: PodSummary[] = (podsJson.items || [])
    .filter((item) => {
      if (selector) return true
      const meta = (item.metadata || {}) as { name?: string }
      return String(meta.name || '').startsWith(workloadName)
    })
    .map((item) => {
      const meta = (item.metadata || {}) as {
        name?: string
        creationTimestamp?: string
      }
      const pStatus = (item.status || {}) as {
        phase?: string
        startTime?: string
        containerStatuses?: Array<{
          name?: string
          ready?: boolean
          restartCount?: number
          image?: string
          state?: {
            waiting?: { reason?: string }
            running?: { startedAt?: string }
          }
          lastState?: { terminated?: { reason?: string } }
        }>
      }
      const statuses = pStatus.containerStatuses || []
      const waitingReasons: string[] = []
      let restarts = 0
      let ready = statuses.length > 0
      let runningStartedAt: string | null = null
      let lastTerminatedReason: string | null = null
      for (const cs of statuses) {
        restarts += cs.restartCount || 0
        if (!cs.ready) ready = false
        if (cs.state?.waiting?.reason) {
          waitingReasons.push(cs.state.waiting.reason)
        }
        if (cs.state?.running?.startedAt && !runningStartedAt) {
          runningStartedAt = cs.state.running.startedAt
        }
        if (cs.lastState?.terminated?.reason) {
          lastTerminatedReason ??= cs.lastState.terminated.reason
          if (cs.lastState.terminated.reason === 'OOMKilled') {
            waitingReasons.push('OOMKilled')
          }
        }
      }
      const createdAt = meta.creationTimestamp || null
      const startedAt = runningStartedAt || pStatus.startTime || createdAt
      return {
        name: String(meta.name || 'unknown'),
        phase: String(pStatus.phase || 'Unknown'),
        ready,
        restarts,
        waitingReasons: [...new Set(waitingReasons)],
        images: statuses.map((cs) => String(cs.image || '')).filter(Boolean),
        createdAt,
        startedAt,
        lastTerminatedReason,
      }
    })

  const eventsResult = await runner([
    '--context',
    ctx,
    '-n',
    ns,
    'get',
    'events',
    '-o',
    'json',
  ]).catch(() => ({ stdout: '{}' }))
  const eventsJson = parseJsonSafe<{
    items?: Array<{
      type?: string
      reason?: string
      message?: string
      count?: number
      lastTimestamp?: string
      eventTime?: string
      firstTimestamp?: string
      involvedObject?: { name?: string; kind?: string }
    }>
  }>(eventsResult.stdout, {})
  const matchedEvents: K8sEventItem[] = (eventsJson.items || [])
    .filter((item) => {
      const objName = String(item.involvedObject?.name || '')
      return (
        !objName ||
        objName.includes(workloadName) ||
        pods.some((pod) => pod.name === objName)
      )
    })
    .map((item) => ({
      type: String(item.type || 'Normal'),
      reason: String(item.reason || 'Event'),
      message: String(item.message || ''),
      object: String(
        `${item.involvedObject?.kind || ''}/${item.involvedObject?.name || ''}`
      ),
      count: Number(item.count || 1),
      lastTimestamp: String(
        item.lastTimestamp || item.eventTime || item.firstTimestamp || ''
      ),
    }))
    .sort((a, b) => {
      const ta = a.lastTimestamp ? Date.parse(a.lastTimestamp) : 0
      const tb = b.lastTimestamp ? Date.parse(b.lastTimestamp) : 0
      return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0)
    })

  const recentEvents = matchedEvents.slice(-20).reverse()
  const warningEvents = matchedEvents
    .filter((item) => item.type === 'Warning')
    .slice(-15)
    .reverse()
    .map(({ reason, message, object, count, lastTimestamp }) => ({
      reason,
      message,
      object,
      count,
      lastTimestamp,
    }))

  const desiredReplicas = Number(
    spec.replicas ?? status.desiredNumberScheduled ?? 0
  )
  const readyReplicas = Number(status.readyReplicas ?? status.numberReady ?? 0)
  const updatedReplicas = Number(
    status.updatedReplicas ?? status.updatedNumberScheduled ?? 0
  )
  const availableReplicas = Number(
    status.availableReplicas ?? status.numberAvailable ?? readyReplicas
  )

  return {
    currentImage,
    lastDeployedAt,
    desiredReplicas,
    readyReplicas,
    updatedReplicas,
    availableReplicas,
    pods,
    warningEvents,
    recentEvents,
  }
}

export const buildDeployConfirmPlan = ({
  kubeContext,
  namespace,
  workload,
  container,
  targetImage,
  previousImage,
}: {
  kubeContext: string
  namespace: string
  workload: string
  container: string
  targetImage: string
  previousImage?: string | null
}) => {
  const commandPreview = formatSetImageCommand({
    kubeContext,
    namespace,
    workload,
    container,
    image: targetImage,
  })
  const rollbackCommand = previousImage
    ? formatSetImageCommand({
        kubeContext,
        namespace,
        workload,
        container,
        image: previousImage,
      })
    : null
  const verifyCommand = formatRolloutStatusCommand({
    kubeContext,
    namespace,
    workload,
  })
  return { commandPreview, rollbackCommand, verifyCommand }
}

const renderPodsTable = (pods: PodSummary[], now = Date.now()) => {
  if (!pods.length) return '_未发现匹配的 Pod。_'
  const lines = [
    '| Pod | 状态 | 就绪 | 重启 | 部署/启动时间 | 已持续运行 | CPU / 内存 | 异常 / 上次退出 |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
    ...pods.map((pod) => {
      const startRef = pod.startedAt || pod.createdAt
      const startTs = startRef ? Date.parse(startRef) : NaN
      const uptime = Number.isFinite(startTs)
        ? formatDuration(now - startTs)
        : '—'
      const resources =
        pod.cpu || pod.memory ? `${pod.cpu || '—'} / ${pod.memory || '—'}` : '—'
      const issues = [
        ...pod.waitingReasons,
        ...(pod.lastTerminatedReason &&
        !pod.waitingReasons.includes(pod.lastTerminatedReason)
          ? [`上次退出:${pod.lastTerminatedReason}`]
          : []),
      ]
      return `| \`${pod.name}\` | ${pod.phase} | ${pod.ready ? '✅' : '❌'} | ${pod.restarts} | ${formatIsoLocal(startRef)} | ${uptime} | ${resources} | ${issues.join(', ') || '—'} |`
    }),
  ]
  return lines.join('\n')
}

const renderRecentEventsList = (events: K8sEventItem[]) => {
  if (!events.length) return '_近期无 Pod 事件记录。_'
  return events
    .map(
      (ev) =>
        `- \`${ev.type}\` **${ev.reason}**（${ev.object} ×${ev.count}${ev.lastTimestamp ? `，${formatIsoLocal(ev.lastTimestamp)}` : ''}）：${ev.message}`
    )
    .join('\n')
}

const renderEventsList = (events: WorkloadSnapshot['warningEvents']) => {
  if (!events.length) return '_近期无 Warning 事件。_'
  return events
    .map(
      (ev) =>
        `- **${ev.reason}**（${ev.object} ×${ev.count}${ev.lastTimestamp ? `，${ev.lastTimestamp}` : ''}）：${ev.message}`
    )
    .join('\n')
}

export const executeK8sImageUpdate = async (
  params: {
    presetName: string
    kubeContext: string
    env: OpsEnv
    namespace: string
    appName: string
    workload: string
    container: string
    targetImage: string
    previousImage?: string | null
  },
  runner: KubectlRunner = defaultKubectlRunner
): Promise<{
  status: 'COMPLETED' | 'FAILED' | 'COMMAND_ONLY'
  summary: string
  markdown: string
  error: string | null
}> => {
  const env = assertSafeEnv(params.env)
  const setArgs = buildSetImageArgs({
    kubeContext: params.kubeContext,
    namespace: params.namespace,
    workload: params.workload,
    container: params.container,
    image: params.targetImage,
  })
  const { commandPreview, rollbackCommand, verifyCommand } =
    buildDeployConfirmPlan(params)

  if (env === 'prod') {
    const markdown = [
      `# 生产环境镜像更新核对单：${params.appName}`,
      '',
      '> **安全红线拦截**：生产环境（`prod`）禁止系统自动执行变更。请人工核对以下信息后，在终端自行执行。',
      '',
      `- **集群**：${params.presetName}（\`${params.kubeContext}\`）`,
      `- **环境**：\`prod\``,
      `- **命名空间 / 应用**：\`${params.namespace}\` / \`${params.workload}\`（容器 \`${params.container}\`）`,
      `- **当前镜像**：${params.previousImage ? `\`${params.previousImage}\`` : '未获取到'}`,
      `- **目标镜像**：\`${params.targetImage}\``,
      '',
      '## 1. 仅更新镜像命令（不影响其他配置）',
      '',
      '```bash',
      commandPreview,
      '```',
      '',
      '## 2. 部署状态校验命令',
      '',
      '```bash',
      verifyCommand,
      '```',
      '',
      ...(rollbackCommand
        ? ['## 3. 快速回退命令', '', '```bash', rollbackCommand, '```']
        : []),
      '',
      '执行完成后，可回到本卡片点击 **「重新校验状态」** 生成部署结果简报。',
    ].join('\n')

    return {
      status: 'COMMAND_ONLY',
      summary: `生产环境已生成手工核对单与部署/回退命令（未自动执行变更）。`,
      markdown,
      error: null,
    }
  }

  let rolloutError: string | null = null
  try {
    await runner(setArgs, { timeoutMs: 30_000 })
  } catch (error) {
    const message = error instanceof Error ? error.message : '镜像更新失败'
    return {
      status: 'FAILED',
      summary: `镜像更新失败：${message}`,
      markdown: [
        `# 部署简报（失败）：${params.appName}`,
        '',
        `- **集群**：${params.presetName}（\`${params.kubeContext}\` · \`${env}\`）`,
        `- **目标**：\`${params.namespace}\` / \`${params.workload}\`（容器 \`${params.container}\`）`,
        `- **镜像变更**：${params.previousImage ? `\`${params.previousImage}\`` : '未知'} → \`${params.targetImage}\``,
        `- **执行命令**：\`${commandPreview}\``,
        '',
        '## 失败原因',
        '',
        '```text',
        message,
        '```',
      ].join('\n'),
      error: message,
    }
  }

  try {
    await runner(
      [
        '--context',
        assertSafeContext(params.kubeContext),
        '-n',
        assertSafeK8sName(params.namespace, '命名空间'),
        'rollout',
        'status',
        assertSafeWorkload(params.workload),
        '--timeout=120s',
      ],
      { timeoutMs: 130_000 }
    )
  } catch (error) {
    rolloutError =
      error instanceof Error ? error.message : '等待 rollout 就绪超时'
  }

  const snapshot = await inspectWorkloadSnapshot(params, runner).catch(
    () => null
  )
  const imageMatched = snapshot?.currentImage === params.targetImage
  const healthy =
    !rolloutError &&
    Boolean(snapshot) &&
    snapshot!.readyReplicas >= snapshot!.desiredReplicas &&
    snapshot!.desiredReplicas > 0
  const ok = !rolloutError && (imageMatched || healthy)

  const summary = ok
    ? `部署成功：${params.appName} 已更新为 ${params.targetImage}（${snapshot?.readyReplicas ?? '?'}/${snapshot?.desiredReplicas ?? '?'} Ready）`
    : `部署异常：${rolloutError || '副本未全部就绪'}`

  const markdown = [
    `# 部署简报（${ok ? '成功' : '需排查'}）：${params.appName}`,
    '',
    `- **集群**：${params.presetName}（\`${params.kubeContext}\` · \`${env}\`）`,
    `- **命名空间 / 应用**：\`${params.namespace}\` / \`${params.workload}\`（容器 \`${params.container}\`）`,
    `- **上一版本镜像（可回退）**：${params.previousImage ? `\`${params.previousImage}\`` : '无'}`,
    `- **目标镜像**：\`${params.targetImage}\``,
    `- **校验结果**：${snapshot ? `${snapshot.readyReplicas}/${snapshot.desiredReplicas} Ready，当前镜像 \`${snapshot.currentImage || '未知'}\`` : '无法获取最新快照'}`,
    `- **执行命令**：\`${commandPreview}\``,
    ...(rolloutError ? [`- **Rollout 提示**：${rolloutError}`] : []),
    '',
    '## Pod 状态',
    '',
    snapshot ? renderPodsTable(snapshot.pods) : '_未获取到 Pod 状态。_',
    '',
    '## 近期 Warning 事件',
    '',
    snapshot ? renderEventsList(snapshot.warningEvents) : '_无。_',
    ...(rollbackCommand
      ? ['', '## 快速回退命令', '', '```bash', rollbackCommand, '```']
      : []),
  ].join('\n')

  return {
    status: ok ? 'COMPLETED' : 'FAILED',
    summary,
    markdown,
    error: ok ? null : rolloutError || '副本未全部就绪',
  }
}

const LOG_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: 'OOM / 内存溢出',
    regex: /\b(OOMKilled|OutOfMemory|heap out of memory)\b/i,
  },
  { label: 'Panic / 致命异常', regex: /\b(panic|FATAL|segmentation fault)\b/i },
  {
    label: '超时 / 连接异常',
    regex: /\b(timeout|timed out|ECONNREFUSED|ECONNRESET|deadline exceeded)\b/i,
  },
  { label: 'HTTP 5xx', regex: /\b(500|502|503|504)\b/ },
  {
    label: 'Error / Exception',
    regex: /\b(ERROR|Exception|TypeError|ReferenceError|ERR!)\b/i,
  },
]

export const analyzeK8sLogs = async (
  params: {
    presetName: string
    kubeContext: string
    env: OpsEnv
    namespace: string
    appName: string
    workload: string
    container: string
    since?: string | null
    tailLines?: number | null
    previous?: boolean | null
  },
  runner: KubectlRunner = defaultKubectlRunner
): Promise<{ summary: string; markdown: string }> => {
  const since = assertSafeSince(params.since)
  const tailLines = assertSafeTailLines(params.tailLines)
  const previous = Boolean(params.previous)
  const snapshot = await inspectWorkloadSnapshot(params, runner)

  const orderedPods = [...snapshot.pods]
    .sort(
      (a, b) => Number(a.ready) - Number(b.ready) || b.restarts - a.restarts
    )
    .slice(0, 2)

  const clusters = new Map<string, { count: number; samples: string[] }>()
  const logSections: string[] = []
  let totalLines = 0

  for (const pod of orderedPods) {
    const result = await runner([
      '--context',
      assertSafeContext(params.kubeContext),
      '-n',
      assertSafeK8sName(params.namespace, '命名空间'),
      'logs',
      pod.name,
      '-c',
      assertSafeContainer(params.container),
      `--since=${since}`,
      `--tail=${tailLines}`,
      '--timestamps',
      ...(previous ? ['--previous'] : []),
    ]).catch((error) => ({
      stdout: '',
      stderr: error instanceof Error ? error.message : '读取日志失败',
    }))
    const lines = String(result.stdout || '')
      .split(/\r?\n/)
      .filter(Boolean)
    totalLines += lines.length

    for (const line of lines) {
      for (const rule of LOG_PATTERNS) {
        if (rule.regex.test(line)) {
          const entry = clusters.get(rule.label) || { count: 0, samples: [] }
          entry.count += 1
          if (entry.samples.length < 3) entry.samples.push(line.slice(0, 220))
          clusters.set(rule.label, entry)
          break
        }
      }
    }

    const preview = lines.length
      ? lines.slice(-20).join('\n')
      : result.stderr || '（该时间窗内无日志输出）'
    logSections.push(
      `### Pod \`${pod.name}\`（${pod.ready ? 'Ready' : 'NotReady'}，重启 ${pod.restarts} 次）\n\n\`\`\`text\n${preview}\n\`\`\``
    )
  }

  const issueCount = [...clusters.values()].reduce(
    (sum, item) => sum + item.count,
    0
  )
  const clusterMarkdown = clusters.size
    ? [...clusters.entries()]
        .sort((a, b) => b[1].count - a[1].count)
        .map(
          ([label, info]) =>
            `- **${label}**：命中 ${info.count} 行\n${info.samples.map((s) => `  - \`${s}\``).join('\n')}`
        )
        .join('\n')
    : '_未命中常见异常关键字（OOM / Panic / 超时 / 5xx / Error）。_'

  const summary = `只读日志分析完成（${orderedPods.length} 个 Pod，${totalLines} 行，异常特征 ${issueCount} 处）`
  const markdown = [
    `# 只读日志分析简报：${params.appName}`,
    '',
    `- **集群**：${params.presetName}（\`${params.kubeContext}\` · \`${params.env}\`）`,
    `- **目标**：\`${params.namespace}\` / \`${params.workload}\`（容器 \`${params.container}\`）`,
    `- **采样范围**：近 \`${since}\`，每 Pod 尾部 \`${tailLines}\` 行${previous ? '，已启用 `--previous`（查看重启前崩溃容器日志）' : ''}（**纯只读，无变更**）`,
    `- **结论摘要**：${summary}`,
    '',
    '## 异常聚类',
    '',
    clusterMarkdown,
    '',
    '## Pod 状态概览',
    '',
    renderPodsTable(snapshot.pods),
    '',
    '## 近期 Warning 事件',
    '',
    renderEventsList(snapshot.warningEvents),
    '',
    '## 日志尾部摘录',
    '',
    logSections.length ? logSections.join('\n\n') : '_无可用 Pod 日志。_',
  ].join('\n')

  return { summary, markdown }
}

export const buildK8sHealthReport = async (
  params: {
    presetName: string
    kubeContext: string
    env: OpsEnv
    namespace: string
    appName: string
    workload: string
    container: string
  },
  runner: KubectlRunner = defaultKubectlRunner
): Promise<{ summary: string; markdown: string }> => {
  const snapshot = await inspectWorkloadSnapshot(params, runner)
  const topResult = await runner([
    '--context',
    assertSafeContext(params.kubeContext),
    '-n',
    assertSafeK8sName(params.namespace, '命名空间'),
    'top',
    'pods',
    '--no-headers',
  ]).catch(() => null)

  const topByPod = new Map<string, { cpu: string; memory: string }>()
  const metricsLines = topResult?.stdout
    ? topResult.stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => {
          const matched = snapshot.pods.some((pod) =>
            line.startsWith(`${pod.name} `)
          )
          if (matched) {
            const parts = line.split(/\s+/)
            if (parts.length >= 3) {
              topByPod.set(parts[0], { cpu: parts[1], memory: parts[2] })
            }
          }
          return matched
        })
    : []

  const enrichedPods: PodSummary[] = snapshot.pods.map((pod) => {
    const metric = topByPod.get(pod.name)
    return metric ? { ...pod, cpu: metric.cpu, memory: metric.memory } : pod
  })

  const totalRestarts = snapshot.pods.reduce((sum, p) => sum + p.restarts, 0)
  const hasSevereReason = snapshot.pods.some((p) =>
    p.waitingReasons.some((r) =>
      [
        'CrashLoopBackOff',
        'ImagePullBackOff',
        'ErrImagePull',
        'OOMKilled',
      ].includes(r)
    )
  )
  const level =
    hasSevereReason ||
    (snapshot.desiredReplicas > 0 && snapshot.readyReplicas === 0)
      ? 'CRITICAL'
      : snapshot.readyReplicas < snapshot.desiredReplicas ||
          totalRestarts >= 5 ||
          snapshot.warningEvents.length > 0
        ? 'DEGRADED'
        : 'HEALTHY'
  const levelText =
    level === 'HEALTHY'
      ? '🟢 健康'
      : level === 'DEGRADED'
        ? '🟡 需关注'
        : '🔴 严重异常'

  const summary = `${levelText} · ${params.appName}（${snapshot.readyReplicas}/${snapshot.desiredReplicas} Ready，总重启 ${totalRestarts}，Warning ${snapshot.warningEvents.length}）`
  const markdown = [
    `# 应用健康简报：${params.appName}`,
    '',
    `- **健康等级**：${levelText}`,
    `- **集群**：${params.presetName}（\`${params.kubeContext}\` · \`${params.env}\`）`,
    `- **目标**：\`${params.namespace}\` / \`${params.workload}\`（容器 \`${params.container}\`）`,
    `- **当前镜像**：${snapshot.currentImage ? `\`${snapshot.currentImage}\`` : '未知'}`,
    `- **最近部署/更新时间**：${formatIsoLocal(snapshot.lastDeployedAt)}`,
    `- **副本状态**：期望 ${snapshot.desiredReplicas} / Ready ${snapshot.readyReplicas} / Updated ${snapshot.updatedReplicas} / Available ${snapshot.availableReplicas}`,
    `- **操作性质**：**纯只读巡检，无任何变更**`,
    '',
    '## Pod 明细',
    '',
    renderPodsTable(enrichedPods),
    '',
    '## 资源占用（kubectl top）',
    '',
    metricsLines.length
      ? ['```text', ...metricsLines, '```'].join('\n')
      : '_未能获取实时资源指标（可能未部署 metrics-server）。_',
    '',
    '## 近期 Warning 事件',
    '',
    renderEventsList(snapshot.warningEvents),
    '',
    '## Pod 近期完整事件（最近 20 条）',
    '',
    renderRecentEventsList(snapshot.recentEvents),
  ].join('\n')

  return { summary, markdown }
}
