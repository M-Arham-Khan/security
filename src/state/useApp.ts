import { useCallback, useEffect, useReducer, useRef } from 'react'
import { MAK01_INSTRUCTIONS } from '../content/fixtures'
import { XREFS } from '../content/xrefs'
import { COMMAND_HELP, type CommandAction } from '../domain/command'
import { MAK02_STEPS } from '../content/fixtures'
import { encodeRoute, parseHash, routeTitle, type Route } from '../domain/route'
import { DEFAULT_INPUT, DEFAULT_STEP, DEFAULT_VA, clampStep, formatVa, traceFor } from '../domain/trace'
import { defaultPrefs, defaultUi, reducer, type Action, type AppState, type Prefs } from './reducer'
import { incidentViewFor, traceParams, traceViewFor, historyLabel } from './selectors'
import { loadHistory, loadPrefs, saveHistory, savePrefs } from './storage'

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function createInitialState(): AppState {
  const reduced = prefersReducedMotion()
  const prefs = loadPrefs(defaultPrefs(reduced))
  const route = parseHash(window.location.hash || '#/')
  const history = loadHistory()
  const hash = encodeRoute(route)
  const ui = {
    ...defaultUi(),
    expanded: route.name !== 'overview',
    history: route.name === 'unknown' ? history : history.some((h) => h.hash === hash) ? history : [{ hash, label: historyLabel(route) }, ...history].slice(0, 8),
  }
  return { route, prefs, ui }
}

export type NavigateOptions = { replace?: boolean; record?: boolean }

export function useApp() {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    const onPop = () => {
      const route = parseHash(window.location.hash || '#/')
      dispatch({ type: 'route', route, record: false })
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('hashchange', onPop)
    }
  }, [])

  useEffect(() => {
    document.title = routeTitle(state.route)
    document.documentElement.dataset.theme = state.prefs.theme
    document.documentElement.dataset.motion = state.prefs.motion ? 'on' : 'off'
    savePrefs(state.prefs)
  }, [state.route, state.prefs])

  useEffect(() => {
    saveHistory(state.ui.history)
  }, [state.ui.history])

  const navigate = useCallback((route: Route, opts?: NavigateOptions) => {
    const hash = encodeRoute(route)
    const replace = Boolean(opts?.replace)
    try {
      if (replace) window.history.replaceState(null, '', hash)
      else window.history.pushState(null, '', hash)
    } catch {
      window.location.hash = hash
    }
    dispatch({ type: 'route', route: parseHash(hash), record: opts?.record ?? !replace })
  }, [])

  const updateRoute = useCallback(
    (patch: Partial<Route>, opts?: NavigateOptions) => {
      const next: Route = { ...stateRef.current.route, ...patch, raw: '' }
      navigate(next, opts)
    },
    [navigate],
  )

  const setPrefs = useCallback((patch: Partial<Prefs>) => dispatch({ type: 'prefs', patch }), [])
  const setUi = useCallback((patch: Partial<AppState['ui']>) => dispatch({ type: 'ui', patch }), [])
  const rememberCommand = useCallback((command: string) => dispatch({ type: 'palette-log', command }), [])

  const runCommand = useCallback(
    (action: CommandAction): string[] => {
      const current = stateRef.current
      const route = current.route
      const nav = (next: Route, opts?: NavigateOptions) => navigate(next, opts)

      switch (action.type) {
        case 'help':
          return COMMAND_HELP
        case 'symbols': {
          const lines = [
            'Specimens  2  ·  MAK-01 (5 instructions, 12 bytes), MAK-02 (5 timeline steps)',
            `Labs       3  ·  evidence clock, bus microscope, agent boundary`,
            `Topics     ${12}  ·  see the Atlas`,
            `Papers     2  ·  original lab notes`,
            'Every symbol is in the symbol rail and in the URL.',
          ]
          return lines
        }
        case 'open': {
          const target = action.target
          if (target === 'mak-01') {
            nav({ name: 'mak01', va: DEFAULT_VA, input: DEFAULT_INPUT, step: DEFAULT_STEP })
            return ['Opened MAK-01 · Branch study.']
          }
          if (target === 'mak-02') {
            nav({ name: 'mak02', team: 'red', step: 0, revision: 'before' })
            return ['Opened MAK-02 · The missing event.']
          }
          nav({ name: target } as Route)
          return [`Opened ${target}.`]
        }
        case 'goto': {
          const input = route.name === 'mak01' || route.name === 'overview' ? traceParams(route).input : DEFAULT_INPUT
          const trace = traceFor(input)
          const step = trace.executedAt[action.va] ?? clampStep(route.step ?? DEFAULT_STEP, input)
          nav({ name: 'mak01', va: action.va, input, step, byte: undefined })
          return [`Selected ${formatVa(action.va)}. ${trace.executedAt[action.va] ? 'Step ' + trace.executedAt[action.va] + '.' : 'Outside the current path for EDI=' + input + '.'}`]
        }
        case 'step': {
          if (route.name === 'mak02') {
            const v = incidentViewFor(route)
            const next = Math.min(v.step + 1, MAK02_STEPS.length - 1)
            if (next === v.step) return ['Already at the last step (+90 ms).']
            nav({ ...route, name: 'mak02', team: v.team, revision: v.revision, step: next })
            return [`MAK-02 step ${next} · +${MAK02_STEPS[next]?.t ?? 0} ms.`]
          }
          if (route.name === 'mak01' || route.name === 'overview') {
            const p = traceParams(route)
            const max = traceFor(p.input).steps.length - 1
            const next = Math.min(p.step + 1, max)
            if (next === p.step) return [`Already at the last step (${max}).`]
            nav({ ...route, va: p.va, input: p.input, byte: p.byte ?? undefined, step: next })
            return [`Step ${next}: ${traceFor(p.input).steps[next]?.title ?? ''}.`]
          }
          return ['Step works in MAK-01 or MAK-02. Open one first.']
        }
        case 'compare': {
          if (route.name === 'mak02') {
            const v = incidentViewFor(route)
            const revision = v.revision === 'before' ? 'after' : 'before'
            nav({ ...route, name: 'mak02', team: v.team, step: v.step, revision })
            return [`MAK-02 revision: ${revision}. Access decision stays denied.`]
          }
          if (route.name === 'mak01' || route.name === 'overview') {
            const p = traceParams(route)
            const input = p.input === 0 ? 7 : 0
            const step = clampStep(p.step, input)
            nav({ ...route, va: p.va, input, step, byte: p.byte ?? undefined })
            return [`Preset EDI=${input} selected.`, traceFor(input).steps[step]?.state.flags.zf === 1 ? 'ZF=1.' : 'ZF=0.']
          }
          return ['Compare works in MAK-01 or MAK-02. Open one first.']
        }
        case 'team': {
          const v = route.name === 'mak02' ? incidentViewFor(route) : { team: action.team, step: 0, revision: 'before' as const }
          nav({ name: 'mak02', team: action.team, step: v.step, revision: v.revision })
          return [`MAK-02 · ${action.team} perspective.`]
        }
        case 'xref': {
          dispatch({ type: 'ui', patch: { xrefOpen: true, xrefTerm: action.term } })
          const xref = XREFS.find((x) => x.term === action.term)
          return [`Cross-reference lens: ${action.term}.`, `${xref?.occurrences.length ?? 0} genuine occurrences.`]
        }
        case 'papers':
          nav({ name: 'papers' })
          return ['Opened the technical journal.']
        case 'theme':
          setPrefs({ theme: action.theme })
          return [`Display profile: ${action.theme}.`]
        case 'motion':
          setPrefs({ motion: action.on })
          return [`Motion ${action.on ? 'on' : 'off'}.`]
        case 'view':
          setPrefs({ view: action.mode })
          return [`Stage view: ${action.mode.toUpperCase()}.`]
        case 'reset': {
          const base: Route =
            route.name === 'overview' || route.name === 'mak01'
              ? { name: route.name, va: DEFAULT_VA, input: 0, step: DEFAULT_STEP }
              : route.name === 'mak02'
                ? { name: 'mak02', team: 'red', step: 0, revision: 'before' }
                : route.name === 'clock'
                  ? { name: 'clock', corrected: false }
                  : route.name === 'uart'
                    ? { name: 'uart' }
                    : route.name === 'agent'
                      ? { name: 'agent' }
                      : route.name === 'atlas'
                        ? { name: 'atlas' }
                        : route
          nav(base)
          dispatch({ type: 'ui', patch: { xrefOpen: false, colophonOpen: false, paletteOpen: false } })
          return ['Selections reset to defaults.']
        }
        case 'history': {
          if (action.clear) {
            dispatch({ type: 'history-clear' })
            return ['Local trace history cleared.']
          }
          const entries = current.ui.history
          dispatch({ type: 'ui', patch: { historyOpen: true } })
          return entries.length ? entries.map((h, i) => `${i + 1}. ${h.label}`) : ['No trace history yet.']
        }
      }
    },
    [navigate, setPrefs],
  )

  return { state, dispatch: dispatch as (a: Action) => void, navigate, updateRoute, setPrefs, setUi, rememberCommand, runCommand }
}

export function instructionVas(): number[] {
  return MAK01_INSTRUCTIONS.map((i) => i.va)
}

export function traceView(route: Route) {
  return traceViewFor(route)
}

export type AppApi = ReturnType<typeof useApp>
