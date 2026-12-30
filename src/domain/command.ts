import { MAK01_INSTRUCTIONS } from '../content/fixtures'
import { XREF_TERMS } from '../content/xrefs'
import type { Team, Theme, ViewMode } from '../content/types'
import { formatVa, validInstructionVa } from './trace'

export type OpenTarget = 'mak-01' | 'mak-02' | 'overview' | 'work' | 'atlas' | 'lab' | 'papers' | 'about'

export type CommandAction =
  | { type: 'help' }
  | { type: 'symbols' }
  | { type: 'open'; target: OpenTarget }
  | { type: 'goto'; va: number }
  | { type: 'step' }
  | { type: 'compare' }
  | { type: 'team'; team: Team }
  | { type: 'xref'; term: string }
  | { type: 'papers' }
  | { type: 'theme'; theme: Theme }
  | { type: 'motion'; on: boolean }
  | { type: 'reset' }
  | { type: 'view'; mode: ViewMode }
  | { type: 'history'; clear: boolean }

export type ParseResult = { ok: true; action: CommandAction } | { ok: false; error: string }

const OPEN_TARGETS: OpenTarget[] = ['mak-01', 'mak-02', 'overview', 'work', 'atlas', 'lab', 'papers', 'about']
const THEMES: Theme[] = ['graphite', 'amber', 'paper']
const TEAMS: Team[] = ['red', 'blue', 'purple']

export const COMMAND_HELP: string[] = [
  'help — show this list',
  'symbols — list every inspectable symbol',
  'open mak-01 | open mak-02 | open work | open atlas | open lab | open papers | open about | open overview',
  'goto 0x401004 — select an instruction in MAK-01',
  'step — advance the active trace by one step',
  'compare — MAK-01: switch EDI preset. MAK-02: switch before/after revision',
  'team red | team blue | team purple — open MAK-02 on that perspective',
  'xref <term> — open the cross-reference lens (for example: xref uart)',
  'papers — open the technical journal',
  'theme graphite | theme amber | theme paper — change display profile',
  'motion on | motion off — pause or allow motion',
  'view 2d | view 3d — switch the stage renderer',
  'history — show the local trace history. clear history — forget it',
  'reset — restore default selections',
]

export function parseCommand(raw: string): ParseResult {
  const line = raw.trim().replace(/\s+/g, ' ').toLowerCase()
  if (!line) return { ok: false, error: 'Type a command. Try "help".' }

  if (line === 'help') return { ok: true, action: { type: 'help' } }
  if (line === 'symbols') return { ok: true, action: { type: 'symbols' } }
  if (line === 'papers') return { ok: true, action: { type: 'papers' } }
  if (line === 'step') return { ok: true, action: { type: 'step' } }
  if (line === 'compare') return { ok: true, action: { type: 'compare' } }
  if (line === 'reset') return { ok: true, action: { type: 'reset' } }
  if (line === 'history') return { ok: true, action: { type: 'history', clear: false } }
  if (line === 'clear history') return { ok: true, action: { type: 'history', clear: true } }

  const openMatch = /^open\s+(.+)$/.exec(line)
  if (openMatch) {
    const target = openMatch[1]
    if ((OPEN_TARGETS as string[]).includes(target)) {
      return { ok: true, action: { type: 'open', target: target as OpenTarget } }
    }
    return { ok: false, error: `Cannot open "${target}". Allowed: ${OPEN_TARGETS.join(', ')}.` }
  }

  const gotoMatch = /^goto\s+(0x[0-9a-f]{1,8}|[0-9a-f]{1,8})$/.exec(line)
  if (gotoMatch) {
    const va = parseInt(gotoMatch[1].replace(/^0x/, ''), 16)
    if (!validInstructionVa(va)) {
      return {
        ok: false,
        error: `No instruction at 0x${va.toString(16)}. Valid: ${MAK01_INSTRUCTIONS.map((i) => formatVa(i.va)).join(', ')}.`,
      }
    }
    return { ok: true, action: { type: 'goto', va } }
  }
  if (line.startsWith('goto')) {
    return { ok: false, error: 'Use a hexadecimal address, for example: goto 0x401004.' }
  }

  const teamMatch = /^team\s+(.+)$/.exec(line)
  if (teamMatch) {
    const team = teamMatch[1]
    if ((TEAMS as string[]).includes(team)) return { ok: true, action: { type: 'team', team: team as Team } }
    return { ok: false, error: `Unknown team "${team}". Allowed: red, blue, purple.` }
  }

  const xrefMatch = /^xref\s+(.+)$/.exec(line)
  if (xrefMatch) {
    const term = xrefMatch[1].trim()
    if (XREF_TERMS.includes(term)) return { ok: true, action: { type: 'xref', term } }
    return { ok: false, error: `No cross-reference for "${term}". Available: ${XREF_TERMS.join(', ')}.` }
  }
  if (line.startsWith('xref')) {
    return { ok: false, error: `Give a term. Available: ${XREF_TERMS.join(', ')}.` }
  }

  const themeMatch = /^theme\s+(.+)$/.exec(line)
  if (themeMatch) {
    const theme = themeMatch[1]
    if ((THEMES as string[]).includes(theme)) return { ok: true, action: { type: 'theme', theme: theme as Theme } }
    return { ok: false, error: `Unknown theme "${theme}". Allowed: graphite, amber, paper.` }
  }

  const motionMatch = /^motion\s+(on|off)$/.exec(line)
  if (motionMatch) return { ok: true, action: { type: 'motion', on: motionMatch[1] === 'on' } }

  const viewMatch = /^view\s+(2d|3d)$/.exec(line)
  if (viewMatch) return { ok: true, action: { type: 'view', mode: viewMatch[1] as ViewMode } }

  return { ok: false, error: 'Unknown command. Type "help" for the allowlist.' }
}

export function completions(raw: string): string[] {
  const line = raw.trim().replace(/\s+/g, ' ').toLowerCase()
  const base = [
    'help',
    'symbols',
    'papers',
    'step',
    'compare',
    'reset',
    'history',
    'clear history',
    'open mak-01',
    'open mak-02',
    'open work',
    'open atlas',
    'open lab',
    'open papers',
    'open about',
    'open overview',
    'goto 0x401000',
    'goto 0x401002',
    'goto 0x401004',
    'goto 0x401006',
    'goto 0x40100b',
    'team red',
    'team blue',
    'team purple',
    'xref endianness',
    'xref zf',
    'xref displacement',
    'xref schema drift',
    'xref principal.id',
    'xref trust boundary',
    'xref provenance',
    'xref uart',
    'xref deny',
    'theme graphite',
    'theme amber',
    'theme paper',
    'motion on',
    'motion off',
    'view 2d',
    'view 3d',
  ]
  if (!line) return base
  return base.filter((c) => c.startsWith(line) && c !== line)
}
