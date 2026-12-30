import type { Theme, ViewMode } from '../content/types'
import { encodeRoute } from '../domain/route'
import { formatVa } from '../domain/trace'
import { incidentViewFor, traceViewFor } from '../state/selectors'
import type { AppApi } from '../state/useApp'
import { absoluteUrl, copyText } from './clipboard'

export function StatusLine({ app, onResetView }: { app: AppApi; onResetView: () => void }) {
  const { state, setPrefs, setUi, navigate } = app
  const { route, prefs, ui } = state
  const isTrace = route.name === 'overview' || route.name === 'mak01'

  let statusText = 'mak.trace'
  if (isTrace) {
    const t = traceViewFor(route)
    statusText = `MAK-01 · EDI=${t.input} · step ${t.step}/${t.trace.steps.length - 1} · ${formatVa(t.va)} ${t.onPath ? 'on path' : 'outside current path'}`
  } else if (route.name === 'mak02') {
    const v = incidentViewFor(route)
    statusText = `MAK-02 · ${v.team} · +${[0, 12, 18, 42, 90][v.step] ?? 0} ms · revision ${v.revision}`
  } else {
    statusText = `${route.name}${route.node ? ` · ${route.node}` : ''}${route.paperSlug ? ` · ${route.paperSlug}` : ''}`
  }

  const shareCurrent = async () => {
    const url = absoluteUrl(encodeRoute(route))
    const ok = await copyText(url)
    setUi({ notice: ok ? 'Share link copied. It encodes only this public selection.' : 'Copy failed. Copy the address bar URL instead.' })
    window.setTimeout(() => setUi({ notice: '' }), 4000)
  }

  return (
    <footer className="statusbar" role="contentinfo">
      <div className="statusbar__left">
        <span className="statusbar__dot" aria-hidden="true" data-on={prefs.motion} />
        <span className="mono statusbar__text">{statusText}</span>
        <span className="statusbar__notice" role="status" aria-live="polite">
          {ui.notice}
        </span>
      </div>
      <div className="statusbar__right">
        <div className="statusbar__toggle" role="group" aria-label="Stage renderer">
          {(['2d', '3d'] as ViewMode[]).map((view) => (
            <button key={view} type="button" aria-pressed={prefs.view === view} className={prefs.view === view ? 'is-active' : ''} onClick={() => setPrefs({ view })}>
              {view.toUpperCase()}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="statusbar__btn statusbar__hidden-sm"
          aria-expanded={ui.historyOpen}
          onClick={() => setUi({ historyOpen: !ui.historyOpen })}
        >
          History <span className="mono">{ui.history.length}</span>
        </button>
        <button type="button" className="statusbar__btn statusbar__hidden-sm" onClick={() => void shareCurrent()}>
          Share
        </button>
        <button type="button" className="statusbar__btn statusbar__hidden-sm" onClick={onResetView}>
          Reset view
        </button>
        <button
          type="button"
          className="statusbar__btn"
          aria-pressed={prefs.motion}
          onClick={() => setPrefs({ motion: !prefs.motion })}
        >
          Motion {prefs.motion ? 'on' : 'off'}
        </button>
        <label className="statusbar__theme">
          <span className="visually-hidden">Display profile</span>
          <select value={prefs.theme} onChange={(e) => setPrefs({ theme: e.target.value as Theme })} aria-label="Display profile">
            <option value="graphite">Graphite</option>
            <option value="amber">Amber CRT</option>
            <option value="paper">Paper</option>
          </select>
        </label>
        <button
          type="button"
          className="statusbar__btn statusbar__hidden-sm"
          onClick={() => {
            navigate({ name: 'overview' })
          }}
        >
          Top
        </button>
      </div>
    </footer>
  )
}
