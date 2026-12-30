import { MAK01, MAK01_BLOCKS, MAK01_EDGES, MAK01_INSTRUCTIONS } from '../content/fixtures'
import type { Block, Edge, InputPreset, Instruction } from '../content/types'

export type FlagSet = {
  zf: number | null
  cf: number | null
  of: number | null
  sf: number | null
  pf: number | null
}

export type TraceState = {
  eax: number | null
  edi: number | null
  flags: FlagSet
}

export type TraceStep = {
  index: number
  executedVa: number | null
  title: string
  state: TraceState
  delta: string
}

export type Trace = {
  input: InputPreset
  path: number[]
  steps: TraceStep[]
  executedAt: Record<number, number>
  skipped: number[]
  returnValue: number | null
}

const UNKNOWN_FLAGS: FlagSet = { zf: null, cf: null, of: null, sf: null, pf: null }

function parityLowByte(value: number): 0 | 1 {
  let x = value & 0xff
  let bits = 0
  while (x > 0) {
    bits += x & 1
    x >>= 1
  }
  return bits % 2 === 0 ? 1 : 0
}

function signFlag(value: number): 0 | 1 {
  return value & 0x80000000 ? 1 : 0
}

export function instructionAtVa(va: number): Instruction | undefined {
  return MAK01_INSTRUCTIONS.find((i) => i.va === va)
}

export function validInstructionVa(va: number): boolean {
  return MAK01_INSTRUCTIONS.some((i) => i.va === va)
}

export function instructionForByte(offset: number): Instruction | undefined {
  return MAK01_INSTRUCTIONS.find((i) => offset >= i.offset && offset < i.offset + i.bytes.length)
}

export function blockForVa(va: number): Block | undefined {
  const instruction = instructionAtVa(va)
  return instruction ? MAK01_BLOCKS.find((b) => b.id === instruction.blockId) : undefined
}

export function blockById(id: string): Block | undefined {
  return MAK01_BLOCKS.find((b) => b.id === id)
}

export function formatVa(va: number): string {
  return `0x${va.toString(16).toUpperCase().padStart(6, '0')}`
}

export function formatVaShort(va: number): string {
  return `0x${va.toString(16).toUpperCase()}`
}

export function formatOffset(offset: number): string {
  return `+0x${offset.toString(16).toUpperCase().padStart(2, '0')}`
}

export function hexBytes(bytes: number[]): string {
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
}

export function asciiForByte(byte: number): string {
  return byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : '.'
}

export function fixtureBytes(): number[] {
  return MAK01_INSTRUCTIONS.flatMap((i) => i.bytes)
}

export function traceFor(input: InputPreset): Trace {
  const path: number[] = [0x401000, 0x401002, 0x401004]
  if (input !== 0) path.push(0x401006)
  path.push(0x40100b)

  const steps: TraceStep[] = [
    {
      index: 0,
      executedVa: null,
      title: 'Entry · before the first instruction',
      state: { eax: null, edi: input, flags: { ...UNKNOWN_FLAGS } },
      delta: 'No instruction has run yet. EAX and every flag are unknown.',
    },
  ]

  let state: TraceState = { eax: null, edi: input, flags: { ...UNKNOWN_FLAGS } }
  const executedAt: Record<number, number> = {}

  for (const va of path) {
    const before = state
    let next: TraceState
    let delta: string
    let title: string

    switch (va) {
      case 0x401000:
        next = { eax: 0, edi: input, flags: { zf: 1, cf: 0, of: 0, sf: 0, pf: 1 } }
        delta = 'EAX: ? → 0 · flags: ZF=1 CF=0 OF=0 SF=0 PF=1'
        title = 'xor eax, eax'
        break
      case 0x401002: {
        const zf = input === 0 ? 1 : 0
        next = {
          eax: before.eax,
          edi: input,
          flags: { zf, cf: 0, of: 0, sf: signFlag(input), pf: parityLowByte(input) },
        }
        delta = `ZF: ${before.flags.zf ?? '?'} → ${zf} · CF=0 OF=0 PF=${parityLowByte(input)}`
        title = 'test edi, edi'
        break
      }
      case 0x401004: {
        const taken = (before.flags.zf ?? (input === 0 ? 1 : 0)) === 1
        next = { eax: before.eax, edi: input, flags: { ...before.flags } }
        delta = taken
          ? 'flags unchanged · branch taken → 0x40100B'
          : 'flags unchanged · branch not taken → 0x401006'
        title = `je 0x40100B · ${taken ? 'taken' : 'not taken'}`
        break
      }
      case 0x401006:
        next = { eax: 1, edi: input, flags: { ...before.flags } }
        delta = 'EAX: 0 → 1 · flags preserved'
        title = 'mov eax, 1'
        break
      case 0x40100b:
        next = { eax: before.eax, edi: input, flags: { ...before.flags } }
        delta = `control returns to caller (outside this model) · EAX=${before.eax ?? '?'}`
        title = `ret · return ${before.eax ?? '?'}`
        break
      default:
        next = before
        delta = 'unknown byte'
        title = 'unknown'
    }

    state = next
    const stepIndex = steps.length
    executedAt[va] = stepIndex
    steps.push({ index: stepIndex, executedVa: va, title, state, delta })
  }

  const skipped = MAK01_INSTRUCTIONS.filter((i) => executedAt[i.va] === undefined).map((i) => i.va)

  return { input, path, steps, executedAt, skipped, returnValue: state.eax }
}

export function clampStep(step: number, input: InputPreset): number {
  const max = traceFor(input).steps.length - 1
  const n = Number.isFinite(step) ? Math.trunc(step) : 0
  return Math.min(Math.max(n, 0), max)
}

export function instructionOnPath(va: number, input: InputPreset): boolean {
  return traceFor(input).executedAt[va] !== undefined
}

export type EdgeView = Edge & { active: boolean; destinationVa: number }

/** Edges that leave the selected instruction's block, with the real taken edge marked. */
export function edgeViewFor(va: number, input: InputPreset): EdgeView[] {
  const instruction = instructionAtVa(va)
  if (!instruction) return []
  return MAK01_EDGES.filter((e) => e.from === instruction.blockId).map((e) => ({
    ...e,
    active: va === 0x401004 ? (e.kind === 'taken' ? input === 0 : input !== 0) : true,
    destinationVa: blockById(e.to)?.va ?? 0,
  }))
}

export const MAK01_MAX_STEP = traceFor(7).steps.length - 1
export const DEFAULT_INPUT: InputPreset = 0
export const DEFAULT_VA = MAK01.defaultVa
export const DEFAULT_STEP = 2

export function pathBlocks(input: InputPreset): string[] {
  return traceFor(input).path.map((va) => blockForVa(va)?.id ?? '')
}

export function displayState(step: TraceStep['state']): {
  eax: string
  edi: string
  zf: string
  cf: string
  of: string
  sf: string
  pf: string
} {
  const f = (v: number | null) => (v === null ? '?' : String(v))
  return {
    eax: step.eax === null ? '?' : `0x${step.eax.toString(16).toUpperCase()}`,
    edi: step.edi === null ? '?' : `0x${step.edi.toString(16).toUpperCase()}`,
    zf: f(step.flags.zf),
    cf: f(step.flags.cf),
    of: f(step.flags.of),
    sf: f(step.flags.sf),
    pf: f(step.flags.pf),
  }
}
