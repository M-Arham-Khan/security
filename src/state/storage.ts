import type { Theme, ViewMode } from '../content/types'
import type { HistoryEntry, Prefs } from './reducer'

const PREF_KEY = 'mak.trace.prefs.v1'
const HISTORY_KEY = 'mak.trace.history.v1'

type StoredPrefs = Partial<{ theme: Theme; view: ViewMode; motion: boolean }>

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage may be unavailable or full; preferences are optional */
  }
}

export function loadPrefs(defaults: Prefs): Prefs {
  const raw = safeGet(PREF_KEY)
  if (!raw) return defaults
  try {
    const parsed = JSON.parse(raw) as StoredPrefs
    const theme: Theme = parsed.theme === 'amber' || parsed.theme === 'paper' ? parsed.theme : defaults.theme
    const view: ViewMode = parsed.view === '2d' ? '2d' : parsed.view === '3d' ? '3d' : defaults.view
    const motion = typeof parsed.motion === 'boolean' ? parsed.motion : defaults.motion
    return { theme, view, motion }
  } catch {
    return defaults
  }
}

export function savePrefs(prefs: Prefs): void {
  safeSet(PREF_KEY, JSON.stringify(prefs))
}

export function loadHistory(): HistoryEntry[] {
  const raw = safeGet(HISTORY_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is HistoryEntry => {
        if (!item || typeof item !== 'object') return false
        const h = item as Record<string, unknown>
        return (
          typeof h.hash === 'string' &&
          typeof h.label === 'string' &&
          h.hash.startsWith('#/') &&
          h.hash.length <= 160 &&
          h.label.length <= 80
        )
      })
      .slice(0, 8)
  } catch {
    return []
  }
}

export function saveHistory(history: HistoryEntry[]): void {
  safeSet(HISTORY_KEY, JSON.stringify(history.slice(0, 8)))
}
