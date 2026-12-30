import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { MAK01_BLOCKS } from '../content/fixtures'
import type { Engine, PickKind, ProjectedLabel, StagePayload } from '../graphics/engine'
import type { Route } from '../domain/route'
import { instructionAtVa } from '../domain/trace'
import type { AppState } from '../state/reducer'
import type { TraceView } from '../state/selectors'
import { NavA } from './Nav'

export type StageCanvasProps = {
  hostRef: MutableRefObject<HTMLDivElement | null>
  engineRef: MutableRefObject<Engine | null>
  enabled: boolean
  payload: StagePayload | null
  overview: boolean
  motion: boolean
  onLabels: (labels: ProjectedLabel[]) => void
  onReady: () => void
  onError: (reason: string) => void
  onPick: (kind: PickKind, id: string) => void
}

export function StageCanvas({
  hostRef,
  engineRef,
  enabled,
  payload,
  overview,
  motion,
  onLabels,
  onReady,
  onError,
  onPick,
}: StageCanvasProps) {
  const cbRef = useRef({ onLabels, onReady, onError, onPick })
  cbRef.current = { onLabels, onReady, onError, onPick }
  const payloadRef = useRef(payload)
  payloadRef.current = payload
  const overviewRef = useRef(overview)
  overviewRef.current = overview
  const motionRef = useRef(motion)
  motionRef.current = motion

  useEffect(() => {
    if (!enabled) return
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let engine: Engine | null = null
    let idleId = 0
    let timeoutId = 0

    const boot = async () => {
      try {
        const mod = await import('../graphics/engine')
        if (cancelled) return
        const eng = mod.createEngine(host, {
          onLabels: (l) => cbRef.current.onLabels(l),
          onReady: () => cbRef.current.onReady(),
          onError: (reason) => cbRef.current.onError(reason),
          onPick: (kind, id) => cbRef.current.onPick(kind, id),
        })
        engine = eng
        engineRef.current = eng
        eng.setMotion(motionRef.current)
        if (payloadRef.current) eng.setPayload(payloadRef.current, overviewRef.current)
      } catch (error) {
        // createEngine may fail after appending its canvas; never leave a dead canvas behind.
        host.querySelectorAll(':scope > canvas.stage-canvas').forEach((c) => c.remove())
        if (!cancelled) cbRef.current.onError(error instanceof Error ? error.message : 'webgl-init')
      }
    }

    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (w.requestIdleCallback) {
      idleId = w.requestIdleCallback(() => void boot(), { timeout: 700 })
    } else {
      timeoutId = window.setTimeout(() => void boot(), 120)
    }

    return () => {
      cancelled = true
      if (idleId && w.cancelIdleCallback) w.cancelIdleCallback(idleId)
      window.clearTimeout(timeoutId)
      engine?.dispose()
      if (engineRef.current === engine) engineRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])

  useEffect(() => {
    const engine = engineRef.current
    if (engine && payload) engine.setPayload(payload, overview)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload, overview, enabled])

  useEffect(() => {
    engineRef.current?.setMotion(motion)
  }, [motion, engineRef, enabled])

  return null
}

type Rect = { x: number; y: number; w: number; h: number }

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function StageLabels({
  labels,
  hoverVa,
  onPick,
}: {
  labels: ProjectedLabel[]
  hoverVa: number | null
  onPick: (kind: PickKind, id: string) => void
}) {
  const visible = useMemo(() => {
    const sorted = [...labels].sort((a, b) => b.priority - a.priority)
    const placed: Rect[] = []
    const out: ProjectedLabel[] = []
    for (const label of sorted) {
      const w = Math.max(label.text.length * 7.2, (label.sub?.length ?? 0) * 6) + 24
      const h = label.sub ? 40 : 24
      const rect: Rect = { x: label.x - w / 2, y: label.y - h, w, h }
      if (placed.some((p) => intersects(p, rect))) continue
      placed.push(rect)
      out.push(label)
    }
    return out
  }, [labels])

  const hoverBlockVa = useMemo(() => {
    if (hoverVa === null) return null
    const blockId = instructionAtVa(hoverVa)?.blockId
    return MAK01_BLOCKS.find((b) => b.id === blockId)?.va ?? null
  }, [hoverVa])

  return (
    <div className="stage-labels">
      {visible.map((label) => {
        const hovered = label.kind === 'block' && hoverBlockVa !== null && label.id === `block-${hoverBlockVa}`
        const classNames = ['stage-label', label.priority >= 10 ? 'is-selected' : '', label.dim ? 'is-dim' : '', hovered ? 'is-hover' : '']
          .filter(Boolean)
          .join(' ')
        const inner = (
          <>
            <span className="stage-label__text">{label.text}</span>
            {label.sub && <span className="stage-label__sub">{label.sub}</span>}
          </>
        )
        if (!label.selectable) {
          return (
            <span key={label.id} className={`${classNames} is-static`} style={{ left: `clamp(78px, ${label.x}px, calc(100% - 78px))`, top: label.y }}>
              {inner}
            </span>
          )
        }
        return (
          <button
            key={label.id}
            type="button"
            className={classNames}
            style={{ left: `clamp(78px, ${label.x}px, calc(100% - 78px))`, top: label.y }}
            onClick={() => onPick(label.kind === 'block' ? 'block' : label.kind === 'pin' ? 'pin' : 'node', label.id.replace(/^(block|pin|atlas)-/, ''))}
          >
            {inner}
          </button>
        )
      })}
    </div>
  )
}

export function HeroBlock({
  className,
  onInspect,
  navigate,
  hint,
}: {
  className: string
  onInspect: () => void
  navigate: (route: Route) => void
  hint: boolean
}) {
  return (
    <div className={className}>
      <h1 className="hero__name">
        <span>Muhammad</span>
        <span>Arham Khan</span>
      </h1>
      <p className="hero__subjects">Security research · Systems · Detection</p>
      <div className="hero__actions">
        <button type="button" className="btn btn--primary" onClick={onInspect}>
          Inspect a trace
        </button>
        <NavA to={{ name: 'lab' }} navigate={navigate} className="btn btn--secondary">
          Browse labs
        </NavA>
      </div>
      {hint && <p className="hero__hint">An inspectable portfolio. Select a byte, follow the branch, read the evidence.</p>}
      <span className="hero__synthetic">Inert fixture · synthetic labs · no live telemetry</span>
    </div>
  )
}

const STAGE_TITLES: Partial<Record<Route['name'], { title: string; note: string }>> = {
  mak01: { title: 'MAK-01 · Branch study', note: 'Inert fixture · 12 bytes · 5 instructions' },
  mak02: { title: 'MAK-02 · The missing event', note: 'Synthetic investigation · not live telemetry' },
  clock: { title: 'Evidence clock', note: 'Synthetic event · three unsynchronised sources' },
  uart: { title: 'Bus microscope', note: 'Synthetic board · UART 8N1 · 9600 baud · 0x41' },
  agent: { title: 'Agent boundary', note: 'Deterministic local replay · no model calls' },
  atlas: { title: 'Atlas', note: 'Twelve curated topics · three layers' },
}

export function StageOverlay({
  state,
  trace,
  navigate,
}: {
  state: AppState
  trace: TraceView | null
  navigate: (route: Route) => void
}) {
  const { route, ui } = state
  const isOverview = route.name === 'overview'
  const crumbItems: { label: string; to?: Route }[] = [{ label: 'Overview', to: { name: 'overview' } }]
  if (route.name === 'mak01') crumbItems.push({ label: 'Lab', to: { name: 'lab' } }, { label: `MAK-01 · ${trace ? `0x${trace.va.toString(16).toUpperCase()}` : ''}` })
  else if (route.name === 'mak02') crumbItems.push({ label: 'Lab', to: { name: 'lab' } }, { label: 'MAK-02 · Missing event' })
  else if (route.name === 'clock') crumbItems.push({ label: 'Lab', to: { name: 'lab' } }, { label: 'Evidence clock' })
  else if (route.name === 'uart') crumbItems.push({ label: 'Lab', to: { name: 'lab' } }, { label: 'Bus microscope' })
  else if (route.name === 'agent') crumbItems.push({ label: 'Lab', to: { name: 'lab' } }, { label: 'Agent boundary' })
  else if (route.name === 'atlas') crumbItems.push({ label: 'Atlas', to: { name: 'atlas' } }, ...(route.node ? [{ label: route.node }] : []))
  const stageTitle = STAGE_TITLES[route.name]

  return (
    <>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        {crumbItems.map((item, i) => {
          const last = i === crumbItems.length - 1
          return (
            <span key={`${item.label}-${i}`} className="breadcrumb__item">
              {i > 0 && <span aria-hidden="true" className="breadcrumb__sep">/</span>}
              {item.to && !last ? (
                <NavA to={item.to} navigate={(r) => navigate(r)}>
                  {item.label}
                </NavA>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
            </span>
          )
        })}
      </nav>

      {!isOverview && stageTitle && (
        <div className="stage-title">
          <p className="stage-title__name">{stageTitle.title}</p>
          <p className="stage-title__note">{stageTitle.note}</p>
        </div>
      )}
      {isOverview && ui.expanded && (
        <div className="stage-title">
          <p className="stage-title__name">MAK-01 · Branch study</p>
          <p className="stage-title__note">Inert fixture · 12 bytes · 5 instructions</p>
        </div>
      )}
    </>
  )
}
