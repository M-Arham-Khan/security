import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AGENT_EDGES } from '../content/fixtures'
import type { Route } from '../domain/route'
import { clampStep, DEFAULT_VA, formatVa, instructionAtVa, instructionForByte } from '../domain/trace'
import type { Engine, PickKind, ProjectedLabel, StagePayload } from '../graphics/engine'
import type { InputPreset } from '../content/types'
import { stageModeFor, surfaceFor, traceViewFor } from '../state/selectors'
import type { TraceView } from '../state/selectors'
import { useApp } from '../state/useApp'
import { AgentLab } from './AgentLab'
import { AtlasLab } from './AtlasLab'
import { ClockLab } from './ClockLab'
import { Header } from './Header'
import { HexStrip } from './HexStrip'
import { IncidentLab } from './IncidentLab'
import { Inspector } from './Inspector'
import { Colophon, HistoryPopover, Palette, XrefOverlay } from './Overlays'
import { AboutPage, LabHubPage, PapersPage, PaperReader, UnknownView, WorkPage } from './Reading'
import { HeroBlock, StageCanvas, StageLabels, StageOverlay } from './Stage'
import { StageSvg } from './StageSvg'
import { StatusLine } from './StatusLine'
import { SymbolRail } from './SymbolRail'
import { OverviewPanels, TraceDetails, selectByteInTrace } from './TracePanels'
import { UartLab } from './UartLab'

function payloadFor(route: Route): StagePayload | null {
  switch (route.name) {
    case 'overview':
    case 'mak01': {
      const t = traceViewFor(route)
      return {
        mode: 'processor',
        processor: {
          input: t.input,
          va: t.va,
          blockId: t.activeBlockId,
          skipped: t.skippedBlockIds,
          edges: t.edges.map((e) => ({ from: e.from, to: e.to, active: e.active })),
        },
      }
    }
    case 'mak02': {
      const v = route.team === 'blue' || route.team === 'purple' ? route.team : 'red'
      const revision = route.revision === 'after' ? 'after' : 'before'
      const step = Math.min(Math.max(route.step ?? 0, 0), 4)
      return { mode: 'incident', incident: { team: v, step, revision } }
    }
    case 'uart':
      return { mode: 'board', board: { pin: route.pin ?? 'tx', bit: route.bit ?? null } }
    case 'agent':
      return { mode: 'agent', agent: { edge: route.edge ?? 'model-send' } }
    case 'atlas':
      return { mode: 'atlas', atlas: { node: route.node ?? null } }
    default:
      return null
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function contextualXrefTerm(route: Route): string {
  switch (route.name) {
    case 'mak02':
      return 'schema drift'
    case 'uart':
      return 'uart'
    case 'agent':
      return 'trust boundary'
    case 'clock':
      return 'provenance'
    default:
      return 'endianness'
  }
}

export default function App() {
  const app = useApp()
  const { state, navigate, updateRoute, setUi } = app
  const { route, prefs, ui } = state
  const [hoverVa, setHoverVa] = useState<number | null>(null)
  const [labels, setLabels] = useState<ProjectedLabel[]>([])
  const [stageReady, setStageReady] = useState(false)
  const [stageFailed, setStageFailed] = useState(false)
  const [stageError, setStageError] = useState('')
  const hostRef = useRef<HTMLDivElement | null>(null)
  const engineRef = useRef<Engine | null>(null)

  const surface = surfaceFor(route)
  const stageMode = stageModeFor(route)
  const has3DScene = stageMode === 'processor' || stageMode === 'incident' || stageMode === 'board' || stageMode === 'agent' || stageMode === 'atlas'
  const isTraceRoute = route.name === 'overview' || route.name === 'mak01'
  const trace: TraceView | null = isTraceRoute ? traceViewFor(route) : null
  const payload = useMemo(() => payloadFor(route), [route])
  const overview = route.name === 'overview'
  const canvasEnabled = prefs.view === '3d' && !stageFailed
  const showCanvas = surface === 'workspace' && has3DScene && canvasEnabled && stageReady
  const showSvg = surface === 'workspace' && stageMode !== 'none' && has3DScene && !showCanvas

  useEffect(() => {
    if (prefs.view === '2d') setLabels([])
  }, [prefs.view])

  useEffect(() => {
    setHoverVa(null)
  }, [route])

  // Global shortcuts: Ctrl/Cmd+K palette, X cross-reference lens, Escape reverses one level.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setUi({ paletteOpen: true })
        return
      }
      if (isTypingTarget(e.target)) return
      if (e.key === 'Escape') {
        if (ui.paletteOpen) setUi({ paletteOpen: false })
        else if (ui.xrefOpen) setUi({ xrefOpen: false })
        else if (ui.colophonOpen) setUi({ colophonOpen: false })
        else if (ui.historyOpen) setUi({ historyOpen: false })
        else if (ui.railOpen) setUi({ railOpen: false })
        else if (route.name === 'overview' && ui.expanded) setUi({ expanded: false })
        else if (route.name === 'mak01' || route.name === 'mak02' || route.name === 'clock' || route.name === 'uart' || route.name === 'agent') navigate({ name: 'lab' })
        else if (route.name === 'atlas' && route.node) updateRoute({ node: undefined }, { record: true })
        return
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'x') {
        if (ui.paletteOpen || ui.xrefOpen || ui.colophonOpen) return
        e.preventDefault()
        setUi({ xrefOpen: true, xrefTerm: contextualXrefTerm(route) })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ui, route, setUi, navigate, updateRoute])

  const onPick = useCallback(
    (kind: PickKind, id: string) => {
      if (kind === 'block') {
        const va = Number(id)
        if (instructionAtVa(va)) {
          const t = traceViewFor(route)
          const step = t.trace.executedAt[va] ?? t.step
          setUi({ expanded: true })
          updateRoute({ va, input: t.input, step, byte: undefined }, { record: true })
        }
      } else if (kind === 'pin') {
        updateRoute({ pin: id, bit: id === 'tx' ? route.bit : undefined }, { record: true })
      } else if (kind === 'node') {
        if (route.name === 'atlas') {
          updateRoute({ node: id }, { record: true })
        } else if (route.name === 'agent') {
          const edge = AGENT_EDGES.find((e) => e.from === id || e.to === id)
          if (edge) updateRoute({ edge: edge.id }, { record: true })
        }
      }
    },
    [route, setUi, updateRoute],
  )

  const onLabels = useCallback((next: ProjectedLabel[]) => setLabels(next), [])
  const onReady = useCallback(() => {
    setStageReady(true)
    setStageFailed(false)
    setStageError('')
  }, [])
  const onError = useCallback((reason: string) => {
    setStageError(reason)
    setStageFailed(true)
    setStageReady(false)
    setLabels([])
  }, [])

  const onHoverOffset = useCallback((offset: number | null) => {
    if (offset === null) {
      setHoverVa(null)
      return
    }
    const instr = instructionForByte(offset)
    setHoverVa(instr?.va ?? null)
  }, [])

  const onStep = useCallback(
    (step: number, opts?: { replace?: boolean }) => {
      if (!trace) return
      const next = clampStep(step, trace.input)
      setUi({ expanded: true })
      updateRoute({ step: next, input: trace.input }, { replace: opts?.replace, record: !opts?.replace })
    },
    [trace, setUi, updateRoute],
  )

  const onInput = useCallback(
    (input: InputPreset) => {
      const t = traceViewFor(route)
      const step = clampStep(t.step, input)
      setUi({ expanded: true })
      updateRoute({ input, step, va: t.va }, { record: true })
    },
    [route, setUi, updateRoute],
  )

  const onInspect = useCallback(() => {
    setUi({ expanded: true })
    navigate({ name: 'mak01', va: DEFAULT_VA, input: 7, step: 3 })
  }, [navigate, setUi])

  const onResetView = useCallback(() => {
    engineRef.current?.resetView()
    setUi({ notice: 'Stage view reset.' })
    window.setTimeout(() => setUi({ notice: '' }), 2500)
  }, [setUi])

  const renderCenterPanels = () => {
    switch (route.name) {
      case 'overview':
        return <OverviewPanels app={app} />
      case 'mak01':
        return trace ? <TraceDetails app={app} trace={trace} hoverVa={hoverVa} /> : null
      case 'mak02':
        return <IncidentLab app={app} />
      case 'clock':
        return <ClockLab app={app} />
      case 'uart':
        return <UartLab app={app} />
      case 'agent':
        return <AgentLab app={app} />
      case 'atlas':
        return <AtlasLab app={app} />
      default:
        return null
    }
  }

  const renderReading = () => {
    switch (route.name) {
      case 'work':
        return <WorkPage app={app} />
      case 'papers':
        return route.paperSlug ? <PaperReader app={app} slug={route.paperSlug} /> : <PapersPage app={app} />
      case 'about':
        return <AboutPage app={app} />
      case 'lab':
        return <LabHubPage app={app} />
      default:
        return <UnknownView app={app} />
    }
  }

  return (
    <div className="app" data-surface={surface} data-stage={stageMode} data-theme={prefs.theme}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Header app={app} surface={surface} />

      <div className="app-body" id="main-content" tabIndex={-1}>
        <div className="workspace" aria-hidden={surface === 'reading' ? true : undefined}>
          <SymbolRail app={app} />

          <main className="center">
            <section className={`stage-shell${ui.expanded && overview ? ' is-expanded' : ''}`} data-mode={stageMode} aria-label="Inspection stage">
              {overview && !ui.expanded && (
                <div className="hero-band">
                  <HeroBlock className="hero-block" onInspect={onInspect} navigate={navigate} hint />
                </div>
              )}
              <div className="stage" ref={hostRef} data-hero={overview ? 'true' : 'false'} data-stage-error={stageError || undefined}>
                <StageCanvas
                  hostRef={hostRef}
                  engineRef={engineRef}
                  enabled={canvasEnabled && surface === 'workspace'}
                  payload={payload}
                  overview={overview}
                  motion={prefs.motion}
                  onLabels={onLabels}
                  onReady={onReady}
                  onError={onError}
                  onPick={onPick}
                />
                {showSvg && <StageSvg route={route} trace={trace} hoverVa={hoverVa} />}
                {showCanvas && <StageLabels labels={labels} hoverVa={hoverVa} onPick={onPick} />}
                {stageFailed && stageMode !== 'none' && has3DScene && (
                  <p className="stage-fallback-note mono" role="status">
                    3D unavailable · SVG view active · selection kept
                  </p>
                )}
                <StageOverlay state={state} trace={trace} navigate={navigate} />
              </div>

              {trace && (
                <HexStrip
                  trace={trace}
                  hoverVa={hoverVa}
                  onHoverOffset={onHoverOffset}
                  onSelectByte={(offset) => selectByteInTrace(app, trace, offset)}
                  onStep={onStep}
                  onInput={onInput}
                />
              )}
            </section>

            <div className="center-scroll" id="panels">
              {renderCenterPanels()}
            </div>
          </main>

          <Inspector app={app} trace={trace} />
        </div>

        <div className="reading-wrap" aria-hidden={surface !== 'reading' ? true : undefined}>
          <main className="reading">
            {renderReading()}
          </main>
        </div>

        {surface === 'workspace' && (
          <button
            type="button"
            className="insp-fab"
            aria-expanded={ui.inspectorOpen}
            aria-controls="inspector"
            onClick={() => setUi({ inspectorOpen: !ui.inspectorOpen })}
          >
            {ui.inspectorOpen ? 'Hide inspector' : 'Show inspector'}
          </button>
        )}
      </div>

      <StatusLine app={app} onResetView={onResetView} />
      <Palette app={app} />
      <XrefOverlay app={app} />
      <Colophon app={app} />
      <HistoryPopover app={app} />

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {trace ? `${formatVa(trace.va)} ${trace.instruction.asm}. ${trace.onPath ? `Executed at step ${trace.executionStep}` : 'Outside current path'}. Step ${trace.step}.` : ''}
      </div>
    </div>
  )
}

