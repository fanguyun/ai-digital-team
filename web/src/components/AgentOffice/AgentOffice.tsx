import { useEffect, useMemo, useRef, useState } from 'react'

import { Select } from 'antd'
import {
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react'

import AgentRoleIcon, {
  roleBadgeStyle,
} from 'src/components/AgentRoleIcon/AgentRoleIcon'

import { initialZoom, loadScene, officeWorker, scenes } from './officeScene'
import type {
  Agent,
  Anchor,
  Mode,
  OfficeScene,
  Runtime,
  SceneName,
} from './officeScene'

import './AgentOffice.css'

const views = { '3d': '3D', iso: '等距', '2d': '俯视' } as const
const statuses = {
  waiting: '待确认',
  working: '工作中',
  queued: '排队中',
  idle: '空闲',
  unknown: '状态未知',
  syncing: '同步中',
}
const order = Object.keys(statuses)

type OfficeProps = {
  agents: Agent[]
  runtimeStateFor: (agent: Agent) => Runtime
  selectedId: string | null
  onSelect: (agent: Agent) => void
  error: boolean
  onRetry: () => void
}

function positionLabels(
  labels: Map<string, HTMLButtonElement>,
  anchors: Anchor[],
  focus: string | null
) {
  const placed: Anchor[] = []
  for (const [key, label] of labels) {
    const anchor = anchors.find((item) => item.key === key)
    if (
      !anchor ||
      anchor.visible === false ||
      (key !== focus &&
        placed.some(
          (other) =>
            Math.abs(other.x - anchor.x) < 122 &&
            Math.abs(other.y - anchor.y) < 30
        ))
    ) {
      label.hidden = true
      continue
    }
    placed.push(anchor)
    label.hidden = false
    label.style.transform =
      'translate(' +
      Math.round(anchor.x) +
      'px,' +
      Math.round(anchor.y) +
      'px) translate(-50%, -115%)'
  }
}

export default function AgentOffice({
  agents,
  runtimeStateFor,
  onSelect,
  selectedId,
  error,
  onRetry,
}: OfficeProps) {
  const [mode, setMode] = useState<Mode>('3d')
  const [room, setRoom] = useState<SceneName>('office')
  const [scene, setScene] = useState<OfficeScene | null>(null)
  const [fallback, setFallback] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [hover, setHover] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labels = useRef(new Map<string, HTMLButtonElement>())
  const focusId = selectedId || hover
  const focusRef = useRef(focusId)
  const roomRef = useRef(room)
  const members = useMemo(
    () =>
      agents
        .map((agent, index) => {
          const state = runtimeStateFor(agent)
          const tone = state.task?.status === 'QUEUED' ? 'queued' : state.tone
          return {
            agent,
            state,
            tone,
            worker: officeWorker(agent, state, index),
          }
        })
        .sort(
          (left, right) => order.indexOf(left.tone) - order.indexOf(right.tone)
        ),
    [agents, runtimeStateFor]
  )
  const keyword = query.trim().toLowerCase()
  const shown = members.filter(({ agent }) =>
    [agent.name, agent.group, agent.slug].some((text) =>
      text.toLowerCase().includes(keyword)
    )
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false
    let current: OfficeScene | undefined
    const recover = () => {
      if (cancelled) return
      if (mode === '3d') {
        setFallback(true)
        setMode('iso')
      } else setFailed(true)
    }
    const visibility = () =>
      document.hidden ? current?.stop() : current?.start()
    const resize = new ResizeObserver(() => current?.resize())
    const onFrame = (anchors: Anchor[]) =>
      positionLabels(labels.current, anchors, focusRef.current)
    setFailed(false)
    setHover(null)
    loadScene(mode)
      .then((create) => {
        if (cancelled) return
        current = create(canvas, onFrame, roomRef.current)
        if (mode === '3d') canvas.addEventListener('webglcontextlost', recover)
        else resize.observe(canvas)
        document.addEventListener('visibilitychange', visibility)
        visibility()
        setScene(current)
      })
      .catch(recover)
    return () => {
      cancelled = true
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', recover)
      document.removeEventListener('visibilitychange', visibility)
      current?.stop()
      current?.dispose()
      setScene(null)
    }
  }, [mode, attempt])

  useEffect(() => {
    roomRef.current = room
    if (scene && 'setScene' in scene && scene.id !== room) scene.setScene(room)
  }, [scene, room])

  useEffect(() => {
    if (!scene) return
    const workers = members
      .filter(({ tone }) => tone !== 'syncing' && tone !== 'unknown')
      .map(({ worker }) => worker)
    if ('agents' in scene && !scene.agents.length) {
      const reducedMotion = scene.reducedMotion
      scene.reducedMotion = true
      try {
        scene.setAgents(workers)
      } finally {
        scene.reducedMotion = reducedMotion
      }
    } else scene.setAgents(workers)
  }, [scene, members])

  useEffect(() => {
    focusRef.current = focusId
    if (!scene) return
    if ('setSelected' in scene) scene.setSelected(focusId)
    else scene.selected = focusId
  }, [scene, focusId])

  useEffect(() => {
    if (!isFullscreen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !selectedId) setIsFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isFullscreen, selectedId])

  useEffect(() => {
    if (!scene) return
    const frame = window.requestAnimationFrame(() => scene.resize())
    return () => window.cancelAnimationFrame(frame)
  }, [isFullscreen, scene])

  const zoom = (factor: number) => {
    const canvas = canvasRef.current
    if (!scene || !canvas) return
    if ('setZoom' in scene) scene.setZoom(scene.zoom * factor)
    else scene.zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, factor)
  }
  const reset = () => {
    const canvas = canvasRef.current
    if (!scene || !canvas) return
    if ('resetCamera' in scene) scene.resetCamera()
    else {
      scene.azimuth = 0.82
      scene.polar = 0.96
      scene.setZoom(initialZoom(canvas))
    }
  }

  return (
    <section className="agent-office" aria-label="Agent Office">
      <div className="ao-tools">
        <div role="group" className="ao-modes" aria-label="视图">
          {(Object.keys(views) as Mode[]).map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={mode === value}
              onClick={() => {
                setMode(value)
                setFallback(false)
              }}
            >
              {views[value]}
            </button>
          ))}
        </div>
        {mode === '3d' && (
          <Select
            size="small"
            aria-label="3D 场景"
            className="ao-scene-select"
            value={room}
            onChange={(value) => setRoom(value as SceneName)}
            options={Object.entries(scenes).map(([id, label]) => ({
              value: id,
              label,
            }))}
          />
        )}
        <div className="ao-counts" role="status">
          {Object.entries(statuses).map(([key, label]) => {
            const count = members.filter(({ tone }) => tone === key).length
            return (
              count > 0 && (
                <span key={key} data-tone={key}>
                  {label} <b>{count}</b>
                </span>
              )
            )
          })}
        </div>
      </div>
      {error && (
        <div className="ao-warning" role="alert">
          岗位状态同步失败，数据可能已过期。
          <button type="button" onClick={() => onRetry()}>
            重新同步
          </button>
        </div>
      )}
      {fallback && (
        <div className="ao-warning" role="status">
          3D 暂时不可用，已切换到等距视图。
        </div>
      )}
      <div className="ao-layout">
        <div className={isFullscreen ? 'ao-stage is-fullscreen' : 'ao-stage'}>
          {isFullscreen && (
            <button
              type="button"
              className="ao-fullscreen-exit"
              onClick={() => setIsFullscreen(false)}
            >
              <Minimize2 size={14} aria-hidden="true" />
              退出全屏 · Esc
            </button>
          )}
          <canvas
            key={mode + attempt}
            ref={canvasRef}
            tabIndex={0}
            aria-label="办公室场景，点击员工查看岗位详情，也可从岗位列表选择"
            onPointerMove={(event) => {
              if (!scene || event.buttons) return
              setHover(
                scene.hit(
                  event.nativeEvent.offsetX,
                  event.nativeEvent.offsetY
                ) || null
              )
            }}
            onPointerLeave={() => setHover(null)}
            onClick={(event) => {
              if (!scene || ('dragged' in scene && scene.dragged)) return
              const key = scene.hit(
                event.nativeEvent.offsetX,
                event.nativeEvent.offsetY
              )
              const member = agents.find((agent) => agent.id === key)
              if (member) {
                event.currentTarget.focus({ preventScroll: true })
                onSelect(member)
              }
            }}
          />
          {scene &&
            members
              .filter(
                ({ agent, tone }) =>
                  agent.id === focusId ||
                  tone === 'working' ||
                  tone === 'waiting' ||
                  tone === 'queued'
              )
              .sort(
                (left, right) =>
                  Number(right.agent.id === focusId) -
                  Number(left.agent.id === focusId)
              )
              .map(({ agent, tone }) => (
                <button
                  type="button"
                  key={agent.id}
                  className="ao-tag"
                  data-tone={tone}
                  tabIndex={-1}
                  aria-label={agent.name + '，' + statuses[tone]}
                  onClick={() => onSelect(agent)}
                  onPointerEnter={() => setHover(agent.id)}
                  onPointerLeave={() => setHover(null)}
                  ref={(element) => {
                    if (element) labels.current.set(agent.id, element)
                    else labels.current.delete(agent.id)
                  }}
                >
                  {agent.name}
                </button>
              ))}
          {failed ? (
            <button
              type="button"
              className="ao-loading"
              onClick={() => setAttempt(attempt + 1)}
            >
              <RefreshCw size={16} />
              重新加载办公室
            </button>
          ) : (
            !scene && (
              <span className="ao-loading" role="status">
                正在加载办公室…
              </span>
            )
          )}
          <div className="ao-camera" role="group" aria-label="视角控制">
            <button
              type="button"
              aria-label="缩小"
              title="缩小"
              onClick={() => zoom(0.8)}
            >
              <Minus size={16} />
            </button>
            <button
              type="button"
              aria-label="重置视角"
              title="重置视角"
              onClick={reset}
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              aria-label="放大"
              title="放大"
              onClick={() => zoom(1.25)}
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              aria-label={isFullscreen ? '退出全屏' : '全屏显示'}
              title={isFullscreen ? '退出全屏 (Esc)' : '全屏显示'}
              aria-pressed={isFullscreen}
              onClick={() => setIsFullscreen((value) => !value)}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>
        <aside className="ao-roster" aria-label="岗位列表">
          <label className="ao-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="搜索岗位或部门"
              aria-label="搜索岗位或部门"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="ao-people">
            {shown.map(({ agent, state, tone }) => (
              <button
                type="button"
                key={agent.id}
                className="ao-person"
                data-focused={focusId === agent.id}
                onPointerEnter={() => setHover(agent.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(agent.id)}
                onBlur={() => setHover(null)}
                onClick={() => onSelect(agent)}
              >
                <span
                  className="agent-icon ao-avatar"
                  style={roleBadgeStyle(agent.color)}
                  aria-hidden="true"
                >
                  <AgentRoleIcon
                    slug={agent.slug}
                    size={16}
                    strokeWidth={1.8}
                  />
                </span>
                <span className="ao-info">
                  <strong>{agent.name}</strong>
                  <small data-tone={tone}>
                    {statuses[tone]} · {state.task?.title || agent.group}
                  </small>
                </span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            ))}
            {!shown.length && <p role="status">没有匹配的岗位</p>}
          </div>
        </aside>
      </div>
    </section>
  )
}
