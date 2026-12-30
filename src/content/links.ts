import type { Route } from '../domain/route'

export const EVIDENCE_ROUTES: Record<string, { route: Route; label: string }> = {
  'mak-01': { route: { name: 'mak01', va: 0x401004, input: 0, step: 2 }, label: 'MAK-01 · Branch study' },
  'mak-02': { route: { name: 'mak02', team: 'red', step: 0, revision: 'before' }, label: 'MAK-02 · The missing event' },
  'evidence-clock': { route: { name: 'clock' }, label: 'Evidence clock' },
  'bus-microscope': { route: { name: 'uart', pin: 'tx' }, label: 'Bus microscope' },
  'agent-boundary': { route: { name: 'agent' }, label: 'Agent boundary' },
  'paper-01': { route: { name: 'papers', paperSlug: 'mak-01-branch-study' }, label: 'Paper 01 · One byte, two histories' },
  'paper-02': { route: { name: 'papers', paperSlug: 'mak-02-missing-event' }, label: 'Paper 02 · The event that never arrived' },
}

export function evidenceTarget(id: string): { route: Route; label: string } | undefined {
  return EVIDENCE_ROUTES[id]
}
