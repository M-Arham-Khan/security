import type { Theme, ViewMode } from '../content/types'
import { encodeRoute, type Route } from '../domain/route'
import { historyLabel } from './selectors'

export type Prefs = { theme: Theme; view: ViewMode; motion: boolean }
export type HistoryEntry = { hash: string; label: string }

export type UiState = {
  paletteOpen: boolean
  paletteHistory: string[]
  xrefOpen: boolean
  xrefTerm: string | null
  railOpen: boolean
  expanded: boolean
  inspectorOpen: boolean
  history: HistoryEntry[]
  historyOpen: boolean
  colophonOpen: boolean
  notice: string
}

export type AppState = {
  route: Route
  prefs: Prefs
  ui: UiState
}

export type Action =
  | { type: 'route'; route: Route; record: boolean }
  | { type: 'prefs'; patch: Partial<Prefs> }
  | { type: 'ui'; patch: Partial<UiState> }
  | { type: 'palette-log'; command: string }
  | { type: 'history-clear' }

export function defaultUi(): UiState {
  return {
    paletteOpen: false,
    paletteHistory: [],
    xrefOpen: false,
    xrefTerm: null,
    railOpen: false,
    expanded: false,
    inspectorOpen: false,
    history: [],
    historyOpen: false,
    colophonOpen: false,
    notice: '',
  }
}

export function defaultPrefs(reducedMotion: boolean): Prefs {
  return { theme: 'graphite', view: '3d', motion: !reducedMotion }
}

export function pushHistory(history: HistoryEntry[], next: HistoryEntry): HistoryEntry[] {
  const filtered = history.filter((h) => h.hash !== next.hash)
  return [next, ...filtered].slice(0, 8)
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'route': {
      const hash = encodeRoute(action.route)
      const history =
        action.record && action.route.name !== 'unknown'
          ? pushHistory(state.ui.history, { hash, label: historyLabel(action.route) })
          : state.ui.history
      return {
        ...state,
        route: action.route,
        ui: {
          ...state.ui,
          history,
          railOpen: false,
          paletteOpen: false,
          historyOpen: false,
          expanded: action.route.name === 'overview' ? state.ui.expanded : true,
        },
      }
    }
    case 'prefs':
      return { ...state, prefs: { ...state.prefs, ...action.patch } }
    case 'ui':
      return { ...state, ui: { ...state.ui, ...action.patch } }
    case 'palette-log':
      return {
        ...state,
        ui: {
          ...state.ui,
          paletteHistory: [action.command, ...state.ui.paletteHistory.filter((c) => c !== action.command)].slice(0, 12),
        },
      }
    case 'history-clear':
      return { ...state, ui: { ...state.ui, history: [], historyOpen: false } }
  }
}

export type { Theme, ViewMode }
