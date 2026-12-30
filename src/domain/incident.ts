import { MAK02, MAK02_STEPS } from '../content/fixtures'
import type { Revision } from '../content/types'

export type Badge = { label: string; value: string; tone: 'ok' | 'warn' }
export type DetectionResult = 'pending' | 'missing' | 'observed'

export const MAK02_STEP_COUNT = MAK02_STEPS.length

export function clampIncidentStep(step: number): number {
  const n = Number.isFinite(step) ? Math.trunc(step) : 0
  return Math.min(Math.max(n, 0), MAK02_STEP_COUNT - 1)
}

export function eventVisibleAt(boundaryStep: number, revision: Revision): boolean {
  const row = MAK02_STEPS[boundaryStep]
  if (!row) return false
  return revision === 'after' ? row.existsAfter : row.existsBefore
}

/** The access decision is an assertion of the fixture: the replay must never change it. */
export function accessDecision(): 'denied' {
  return MAK02.assertions.accessDecision
}

export function detectionResult(revision: Revision, step: number): DetectionResult {
  if (step < MAK02_STEP_COUNT - 1) return 'pending'
  return revision === 'after' ? MAK02.assertions.detectionAfter : MAK02.assertions.detectionBefore
}

export function badgesFor(revision: Revision, step: number): Badge[] {
  const detection = detectionResult(revision, step)
  return [
    { label: 'Access decision', value: accessDecision(), tone: 'ok' },
    {
      label: 'Detection',
      value: detection === 'pending' ? 'evaluation pending' : detection,
      tone: detection === 'missing' ? 'warn' : 'ok',
    },
    { label: 'Revision', value: revision, tone: 'ok' },
  ]
}

export function formatClock(baseUtc: string, tMs: number): string {
  const base = Date.parse(baseUtc)
  const iso = new Date(base + tMs).toISOString()
  return iso.slice(11, 23)
}

export function utcStamp(baseUtc: string, tMs: number): string {
  const base = Date.parse(baseUtc)
  return new Date(base + tMs).toISOString()
}

export type FieldRow = { field: string; v2: string; v1Parser: string; status: 'ok' | 'gap' | 'mapped' }

export function fieldComparison(revision: Revision, event: Record<string, unknown>): FieldRow[] {
  const principal = event.principal as { id?: string } | undefined
  const principalId = principal?.id ?? ''
  return [
    {
      field: 'schema',
      v2: String(event.schema),
      v1Parser: 'expects 1',
      status: revision === 'after' ? 'mapped' : 'gap',
    },
    {
      field: MAK02.mapping.from,
      v2: principalId,
      v1Parser: 'not read',
      status: 'ok',
    },
    {
      field: MAK02.mapping.to,
      v2: revision === 'after' ? principalId : '(absent)',
      v1Parser: revision === 'after' ? 'resolved' : 'missing',
      status: revision === 'after' ? 'mapped' : 'gap',
    },
  ]
}

export function correctedReplay(revision: Revision, step: number): {
  access: 'denied'
  eventAtCollector: boolean
  detection: DetectionResult
} {
  const row = MAK02_STEPS[step]
  return {
    access: accessDecision(),
    eventAtCollector: revision === 'after' ? Boolean(row?.existsAfter) : Boolean(row?.existsBefore),
    detection: detectionResult(revision, step),
  }
}

export function decisionSummary(revision: Revision): string {
  if (revision === 'before') {
    return 'Denial holds. Audit event emitted as schema v2. Parser expects v1 user_id. Event dropped at the collector. Detection missing.'
  }
  return 'Denial holds. Mapping user_id ← principal.id applied. Event reaches the rule. Detection observed.'
}
