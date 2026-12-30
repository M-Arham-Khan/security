import { AGENT_EDGES, MAK01_INSTRUCTIONS, UART_PINS } from '../content/fixtures'
import { PAPER_SLUGS } from '../content/papers'
import { TOPICS } from '../content/topics'
import type { InputPreset, Revision, Team } from '../content/types'
import { clampStep, validInstructionVa } from './trace'

export type RouteName =
  | 'overview'
  | 'work'
  | 'atlas'
  | 'papers'
  | 'about'
  | 'lab'
  | 'mak01'
  | 'mak02'
  | 'clock'
  | 'uart'
  | 'agent'
  | 'unknown'

export type Route = {
  name: RouteName
  raw?: string
  paperSlug?: string
  section?: string
  va?: number
  byte?: number
  step?: number
  input?: InputPreset
  team?: Team
  revision?: Revision
  corrected?: boolean
  bit?: number
  pin?: string
  edge?: string
  node?: string
}

const TEAMS: Team[] = ['red', 'blue', 'purple']
const EDGE_IDS = AGENT_EDGES.map((e) => e.id)
const TOPIC_IDS = TOPICS.map((t) => t.id)
const PIN_IDS = UART_PINS.map((p) => p.id)

function parseTraceQuery(q: URLSearchParams): Pick<Route, 'va' | 'byte' | 'input' | 'step'> {
  const out: Pick<Route, 'va' | 'byte' | 'input' | 'step'> = {}
  const vaRaw = q.get('va')
  if (vaRaw && /^[0-9a-fA-F]{1,8}$/.test(vaRaw)) {
    const va = parseInt(vaRaw, 16)
    if (validInstructionVa(va)) out.va = va
  }
  const byteRaw = q.get('byte')
  if (byteRaw && /^\d{1,2}$/.test(byteRaw)) {
    const byte = parseInt(byteRaw, 10)
    if (byte >= 0 && byte < 12) out.byte = byte
  }
  const inputRaw = q.get('input')
  if (inputRaw === '0' || inputRaw === '7') out.input = Number(inputRaw) as InputPreset
  const stepRaw = q.get('step')
  if (stepRaw && /^\d{1,2}$/.test(stepRaw)) {
    out.step = clampStep(parseInt(stepRaw, 10), out.input ?? 0)
  }
  return out
}

export function parseHash(hash: string): Route {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw || raw === '/') {
    const q = new URLSearchParams(raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : '')
    return { name: 'overview', raw: hash || '#/', ...parseTraceQuery(q) }
  }
  const qIndex = raw.indexOf('?')
  const pathPart = qIndex === -1 ? raw : raw.slice(0, qIndex)
  const queryPart = qIndex === -1 ? '' : raw.slice(qIndex + 1)
  const q = new URLSearchParams(queryPart)
  const seg = pathPart.split('/').filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s)
    } catch {
      return ''
    }
  })
  if (seg.length === 0) return { name: 'overview', raw: hash, ...parseTraceQuery(q) }
  if (seg[0] === 'work' && seg.length === 1) return { name: 'work', raw: hash }
  if (seg[0] === 'about' && seg.length === 1) return { name: 'about', raw: hash }
  if (seg[0] === 'papers' && seg.length === 1) {
    const s = q.get('s')
    return { name: 'papers', raw: hash, section: s && /^s-\d+(?:-\d+)?$/.test(s) ? s : undefined }
  }
  if (seg[0] === 'papers' && seg.length === 2) {
    const slug = seg[1]
    if (!PAPER_SLUGS.includes(slug)) return { name: 'unknown', raw: hash }
    const s = q.get('s')
    return {
      name: 'papers',
      raw: hash,
      paperSlug: slug,
      section: s && /^s-\d+(?:-\d+)?$/.test(s) ? s : undefined,
    }
  }
  if (seg[0] === 'atlas' && seg.length === 1) {
    const node = q.get('node')
    return { name: 'atlas', raw: hash, node: node && TOPIC_IDS.includes(node) ? node : undefined }
  }
  if (seg[0] === 'lab') {
    if (seg.length === 1) return { name: 'lab', raw: hash }
    if (seg.length === 2) {
      const id = seg[1]
      if (id === 'mak-01') return { name: 'mak01', raw: hash, ...parseTraceQuery(q) }
      if (id === 'mak-02') {
        const teamRaw = q.get('team')
        const team: Team | undefined = teamRaw && (TEAMS as string[]).includes(teamRaw) ? (teamRaw as Team) : undefined
        const revRaw = q.get('rev')
        const revision: Revision | undefined = revRaw === 'before' || revRaw === 'after' ? revRaw : undefined
        const stepRaw = q.get('step')
        let step: number | undefined
        if (stepRaw && /^\d{1,2}$/.test(stepRaw)) {
          step = Math.min(Math.max(parseInt(stepRaw, 10), 0), 4)
        }
        return { name: 'mak02', raw: hash, team, step, revision }
      }
      if (id === 'evidence-clock') return { name: 'clock', raw: hash, corrected: q.get('corrected') === '1' }
      if (id === 'bus-microscope') {
        const pinRaw = q.get('pin')
        const pin = pinRaw && PIN_IDS.includes(pinRaw) ? pinRaw : undefined
        const bitRaw = q.get('bit')
        let bit: number | undefined
        if (bitRaw && /^\d{1,2}$/.test(bitRaw)) {
          const n = parseInt(bitRaw, 10)
          if (n >= 0 && n <= 9) bit = n
        }
        return { name: 'uart', raw: hash, pin, bit }
      }
      if (id === 'agent-boundary') {
        const edgeRaw = q.get('edge')
        const edge = edgeRaw && EDGE_IDS.includes(edgeRaw) ? edgeRaw : undefined
        return { name: 'agent', raw: hash, edge }
      }
    }
  }
  return { name: 'unknown', raw: hash }
}

function withQuery(path: string, params: [string, string | number | undefined | null][]): string {
  const parts: string[] = []
  for (const [key, value] of params) {
    if (value === undefined || value === null || value === '') continue
    parts.push(`${key}=${encodeURIComponent(String(value))}`)
  }
  const base = path ? `#/${path}` : '#/'
  return parts.length ? `${base}?${parts.join('&')}` : base
}

export function encodeRoute(route: Route): string {
  switch (route.name) {
    case 'overview':
      return withQuery('', [
        ['va', route.va !== undefined ? route.va.toString(16) : undefined],
        ['byte', route.byte],
        ['input', route.input],
        ['step', route.step],
      ])
    case 'work':
      return '#/work'
    case 'atlas':
      return withQuery('atlas', [['node', route.node]])
    case 'papers':
      if (route.paperSlug) return withQuery(`papers/${route.paperSlug}`, [['s', route.section]])
      return withQuery('papers', [['s', route.section]])
    case 'about':
      return '#/about'
    case 'lab':
      return '#/lab'
    case 'mak01':
      return withQuery('lab/mak-01', [
        ['va', route.va !== undefined ? route.va.toString(16) : undefined],
        ['byte', route.byte],
        ['input', route.input],
        ['step', route.step],
      ])
    case 'mak02':
      return withQuery('lab/mak-02', [
        ['team', route.team],
        ['step', route.step],
        ['rev', route.revision],
      ])
    case 'clock':
      return withQuery('lab/evidence-clock', [['corrected', route.corrected ? '1' : undefined]])
    case 'uart':
      return withQuery('lab/bus-microscope', [
        ['pin', route.pin],
        ['bit', route.bit],
      ])
    case 'agent':
      return withQuery('lab/agent-boundary', [['edge', route.edge]])
    case 'unknown':
      return '#/unknown'
  }
}

export function routeTitle(route: Route): string {
  const suffix = 'Muhammad Arham Khan · TRACE / MAK'
  switch (route.name) {
    case 'overview':
      return `TRACE / MAK — ${suffix}`
    case 'work':
      return `Work — ${suffix}`
    case 'atlas':
      return `Atlas — ${suffix}`
    case 'papers':
      return route.paperSlug ? `Paper — ${suffix}` : `Papers — ${suffix}`
    case 'about':
      return `About — ${suffix}`
    case 'lab':
      return `Lab — ${suffix}`
    case 'mak01':
      return `MAK-01 Branch study — ${suffix}`
    case 'mak02':
      return `MAK-02 Missing event — ${suffix}`
    case 'clock':
      return `Evidence clock — ${suffix}`
    case 'uart':
      return `Bus microscope — ${suffix}`
    case 'agent':
      return `Agent boundary — ${suffix}`
    case 'unknown':
      return `Unknown route — ${suffix}`
  }
}

export function labRouteIds(): string[] {
  return ['mak-01', 'mak-02', 'evidence-clock', 'bus-microscope', 'agent-boundary']
}

export const ALL_INSTRUCTION_VAS = MAK01_INSTRUCTIONS.map((i) => i.va)
