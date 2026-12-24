export type Mode = '3d' | 'iso' | '2d'

export const scenes = {
  office: '办公室',
  station: '空间站',
  cafe: '咖啡店',
  castle: '城堡',
  pirate: '海盗湾',
  graveyard: '幽灵谷',
  library: '图书馆',
  cyberlab: '赛博实验室',
  greenhouse: '温室',
  arctic: '极地',
  rainynight: '雨夜',
}

export type SceneName = keyof typeof scenes

export type Agent = {
  id: string
  name: string
  slug: string
  group: string
  icon: string
  color: string
}

export type Runtime = {
  label: string
  tone: 'syncing' | 'unknown' | 'working' | 'waiting' | 'idle'
  task: { title: string; status: string; currentStage: string | null } | null
}

function workerStatus({ task, tone }: Runtime) {
  if (tone === 'waiting') return 'waiting'
  if (tone !== 'working' || task?.status === 'QUEUED') return 'done'
  if (task?.currentStage === 'INTAKE' || task?.currentStage === 'PLANNING') {
    return 'thinking'
  }
  if (task?.currentStage === 'DELIVERY') return 'replying'
  return 'executing'
}

export function officeWorker(agent: Agent, state: Runtime, index: number) {
  const status = workerStatus(state)
  return {
    key: agent.id,
    agent: agent.slug,
    seed: Math.imul(index + 1, 2654435761) >>> 0,
    brand: { name: agent.name, color: agent.color },
    status,
    activity:
      status === 'thinking' ? 'think' : status === 'replying' ? 'reply' : null,
    idle: status === 'done',
  }
}

export type Anchor = { key: string; x: number; y: number; visible?: boolean }
type Frame = (positions: Anchor[]) => void

interface BaseScene {
  start(): void
  stop(): void
  dispose(): void
  resize(): void
  setAgents(agents: ReturnType<typeof officeWorker>[]): void
  hit(x: number, y: number): string
  selected: string | null
}

interface OrbitScene extends BaseScene {
  available: boolean
  agents: ReturnType<typeof officeWorker>[]
  reducedMotion: boolean
  dragged: boolean
  id: string
  zoom: number
  azimuth: number
  polar: number
  setZoom(zoom: number): void
  setSelected(key: string | null): void
  setScene(name: SceneName): void
}

interface FlatScene extends BaseScene {
  resetCamera(): void
  zoomAt(x: number, y: number, factor: number): void
}

export type OfficeScene = OrbitScene | FlatScene

type OfficeWindow = Window & {
  AgentOfficeScene: {
    Scene: new (
      canvas: HTMLCanvasElement,
      options: { dim: '3d' | '2d'; onFrame: Frame }
    ) => FlatScene
  }
  AgentOfficeScene3D: new (
    canvas: HTMLCanvasElement,
    options: { scene: SceneName; quality: string; zoom: number; onFrame: Frame }
  ) => OrbitScene
}

const scripts = new Map<string, Promise<void>>()

function loadScript(file: string) {
  const cached = scripts.get(file)
  if (cached) return cached
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = '/agent-office/' + file
    script.onload = () => resolve()
    script.onerror = () => {
      scripts.delete(file)
      script.remove()
      reject(new Error('无法加载 ' + file))
    }
    document.head.appendChild(script)
  })
  scripts.set(file, pending)
  return pending
}

export function initialZoom(canvas: HTMLCanvasElement) {
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
  return Math.min(0.9, aspect * 0.66)
}

export async function loadScene(mode: Mode) {
  const office = window as unknown as OfficeWindow
  if (mode === '3d') {
    await loadScript('three.min.js')
    await loadScript('scene3d.js')
    return (canvas: HTMLCanvasElement, onFrame: Frame, name: SceneName) => {
      const scene = new office.AgentOfficeScene3D(canvas, {
        scene: name,
        quality: 'medium',
        zoom: initialZoom(canvas),
        onFrame,
      })
      if (!scene.available) throw new Error('WebGL 不可用')
      return scene
    }
  }
  await loadScript('scene.js')
  return (canvas: HTMLCanvasElement, onFrame: Frame) =>
    new office.AgentOfficeScene.Scene(canvas, {
      dim: mode === 'iso' ? '3d' : '2d',
      onFrame,
    })
}
