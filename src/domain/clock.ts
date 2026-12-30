import { CLOCK_EVENT, CLOCK_SOURCES, type ClockSource } from '../content/fixtures'

export type ClockMarker = {
  id: string
  name: string
  rawMs: number
  correctedMs: number
  offsetMs: number
  rawLabel: string
  correctedLabel: string
  note: string
}

export function formatClockMs(ms: number): string {
  const base = Date.parse(CLOCK_EVENT.baseUtc)
  return new Date(base + ms).toISOString().slice(11, 23)
}

export function clockMarkers(): ClockMarker[] {
  return CLOCK_SOURCES.map((source: ClockSource) => ({
    id: source.id,
    name: source.name,
    rawMs: source.rawMs,
    correctedMs: source.rawMs - source.offsetMs,
    offsetMs: source.offsetMs,
    rawLabel: formatClockMs(source.rawMs),
    correctedLabel: formatClockMs(source.rawMs - source.offsetMs),
    note: source.note,
  }))
}

export function orderByRaw(): ClockMarker[] {
  return [...clockMarkers()].sort((a, b) => a.rawMs - b.rawMs)
}

export function orderByCorrected(): ClockMarker[] {
  return [...clockMarkers()].sort((a, b) => a.correctedMs - b.correctedMs)
}

/** Returns true when sorting by uncorrected timestamps gives a different order than the corrected order. */
export function rawOrderMisleading(): boolean {
  const raw = orderByRaw().map((m) => m.id)
  const corrected = orderByCorrected().map((m) => m.id)
  return raw.join(',') !== corrected.join(',')
}

export const CLOCK_RANGE = { minMs: 0, maxMs: 18000 }
