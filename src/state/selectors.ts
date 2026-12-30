import { MAK01_BLOCKS, MAK02_STEPS } from '../content/fixtures'
import type { InputPreset, Instruction, Revision, Team } from '../content/types'
import { clampIncidentStep } from '../domain/incident'
import type { Route } from '../domain/route'
import {
  DEFAULT_INPUT,
  DEFAULT_STEP,
  DEFAULT_VA,
  clampStep,
  edgeViewFor,
  formatVa,
  instructionAtVa,
  traceFor,
  type EdgeView,
  type Trace,
  type TraceState,
} from '../domain/trace'

export type TraceView = {
  input: InputPreset
  va: number
  byte: number | null
  step: number
  trace: Trace
  instruction: Instruction
  state: TraceState
  onPath: boolean
  executionStep: number | null
  selectedDelta: string | null
  edges: EdgeView[]
  skippedBlockIds: string[]
  activeBlockId: string
}

export function traceParams(route: Route): { input: InputPreset; va: number; byte: number | null; step: number } {
  const input: InputPreset = route.input === 7 ? 7 : DEFAULT_INPUT
  const va = route.va !== undefined && instructionAtVa(route.va) ? route.va : DEFAULT_VA
  const byte = route.byte !== undefined && route.byte >= 0 && route.byte < 12 ? route.byte : null
  const step = clampStep(route.step ?? DEFAULT_STEP, input)
  return { input, va, byte, step }
}

export function traceViewFor(route: Route): TraceView {
  const { input, va, byte, step } = traceParams(route)
  const trace = traceFor(input)
  const instruction = instructionAtVa(va) ?? instructionAtVa(DEFAULT_VA)!
  const state = trace.steps[step]?.state ?? trace.steps[0].state
  const executionStep = trace.executedAt[va] ?? null
  const onPath = executionStep !== null
  const execStepObj = executionStep !== null ? trace.steps[executionStep] : undefined
  const skippedBlockIds = MAK01_BLOCKS.filter((b) =>
    trace.skipped.some((skippedVa) => instructionAtVa(skippedVa)?.blockId === b.id),
  ).map((b) => b.id)
  return {
    input,
    va,
    byte,
    step,
    trace,
    instruction,
    state,
    onPath,
    executionStep,
    selectedDelta: onPath && execStepObj ? execStepObj.delta : null,
    edges: edgeViewFor(va, input),
    skippedBlockIds,
    activeBlockId: instruction.blockId,
  }
}

export type IncidentView = { team: Team; step: number; revision: Revision }

export function incidentViewFor(route: Route): IncidentView {
  const team: Team = route.team === 'blue' || route.team === 'purple' ? route.team : 'red'
  const revision: Revision = route.revision === 'after' ? 'after' : 'before'
  return { team, step: clampIncidentStep(route.step ?? 0), revision }
}

export function uartViewFor(route: Route): { pin: string; bit: number | null } {
  const pin = route.pin && ['vcc', 'tx', 'rx', 'gnd'].includes(route.pin) ? route.pin : 'tx'
  const bit = route.bit !== undefined && route.bit >= 0 && route.bit <= 9 ? route.bit : null
  return { pin, bit }
}

export function agentViewFor(route: Route): { edge: string | null } {
  return { edge: route.edge ?? 'model-send' }
}

export type StageMode = 'processor' | 'incident' | 'board' | 'agent' | 'atlas' | 'clock' | 'none'

export function stageModeFor(route: Route): StageMode {
  switch (route.name) {
    case 'overview':
    case 'mak01':
      return 'processor'
    case 'mak02':
      return 'incident'
    case 'uart':
      return 'board'
    case 'agent':
      return 'agent'
    case 'atlas':
      return 'atlas'
    case 'clock':
      return 'clock'
    default:
      return 'none'
  }
}

export function surfaceFor(route: Route): 'workspace' | 'reading' {
  switch (route.name) {
    case 'work':
    case 'papers':
    case 'about':
    case 'lab':
    case 'unknown':
      return 'reading'
    default:
      return 'workspace'
  }
}

export function historyLabel(route: Route): string {
  switch (route.name) {
    case 'overview':
      return 'Overview'
    case 'work':
      return 'Work ledger'
    case 'atlas':
      return route.node ? `Atlas · ${route.node}` : 'Atlas'
    case 'papers':
      return route.paperSlug ? `Paper · ${route.paperSlug}` : 'Papers'
    case 'about':
      return 'About'
    case 'lab':
      return 'Lab index'
    case 'mak01': {
      const { va, input } = traceParams(route)
      return `MAK-01 · ${formatVa(va)} · EDI=${input}`
    }
    case 'mak02': {
      const v = incidentViewFor(route)
      return `MAK-02 · ${v.team} · +${MAK02_STEPS[v.step]?.t ?? 0} ms`
    }
    case 'clock':
      return 'Evidence clock'
    case 'uart':
      return 'Bus microscope'
    case 'agent':
      return 'Agent boundary'
    case 'unknown':
      return 'Unknown route'
  }
}

export function stageAriaLabel(route: Route, trace?: TraceView): string {
  switch (route.name) {
    case 'overview':
    case 'mak01': {
      const t = trace ?? traceViewFor(route)
      return `Exploded processor stage with three basic blocks. Selected instruction ${formatVa(t.va)} ${t.instruction.asm}. Virtual address ${formatVa(t.va)}.`
    }
    case 'mak02':
      return 'Time-axis stage with five service boundaries for the synthetic MAK-02 case.'
    case 'uart':
      return 'Printed circuit board stage with four selectable pins. TX pin carries the UART frame.'
    case 'agent':
      return 'Trust graph of one agent run with a read-only boundary that denies an external send.'
    case 'atlas':
      return 'Layered graph of twelve security research topics.'
    default:
      return 'Stage'
  }
}
