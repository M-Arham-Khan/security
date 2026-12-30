import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { XREFS } from '../content/xrefs'
import { XREF_TERMS } from '../content/xrefs'
import { completions, parseCommand } from '../domain/command'
import { parseHash, encodeRoute } from '../domain/route'
import type { AppApi } from '../state/useApp'
import { copyText, absoluteUrl } from './clipboard'

/* ───────────────────────────── Command palette ───────────────────────────── */

export function Palette({ app }: { app: AppApi }) {
  const { state, runCommand, rememberCommand, setUi } = app
  const open = state.ui.paletteOpen
  const [input, setInput] = useState('')
  const [output, setOutput] = useState<string[]>([])
  const [error, setError] = useState('')
  const [histIdx, setHistIdx] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const history = state.ui.paletteHistory

  useEffect(() => {
    if (open) {
      setError('')
      window.setTimeout(() => inputRef.current?.focus(), 30)
    } else {
      setHistIdx(-1)
    }
  }, [open])

  const suggestions = useMemo(() => completions(input).slice(0, 6), [input])

  if (!open) return null

  const close = () => {
    setUi({ paletteOpen: false })
    window.setTimeout(() => document.getElementById('cmd-button')?.focus(), 20)
  }

  const execute = (raw: string) => {
    const line = raw.trim()
    if (!line) return
    const result = parseCommand(line)
    if (!result.ok) {
      setError(result.error)
      setOutput([])
      return
    }
    setError('')
    const lines = runCommand(result.action)
    rememberCommand(line)
    setOutput(lines)
    setInput('')
    setHistIdx(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      execute(input)
    } else if (e.key === 'Tab') {
      const first = suggestions[0]
      if (first) {
        e.preventDefault()
        setInput(first)
        setError('')
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!history.length) return
      const next = Math.min(histIdx + 1, history.length - 1)
      setHistIdx(next)
      setInput(history[next] ?? '')
      setError('')
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!history.length) return
      const next = Math.max(histIdx - 1, -1)
      setHistIdx(next)
      setInput(next === -1 ? '' : history[next] ?? '')
      setError('')
    }
  }

  return (
    <div className="overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="palette__bar">
          <span className="palette__prompt mono" aria-hidden="true">mak.trace $</span>
          <label className="visually-hidden" htmlFor="palette-input">
            Command
          </label>
          <input
            ref={inputRef}
            id="palette-input"
            className="palette__input mono"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError('')
            }}
            onKeyDown={onKeyDown}
            placeholder='Type a command. Try "help" or "goto 0x401004"'
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby="palette-help"
          />
          <button type="button" className="palette__close" onClick={close} aria-label="Close command palette">
            Esc
          </button>
        </div>
        <p id="palette-help" className="palette__hint mono">
          Enter runs · Tab completes · ↑↓ history · Esc closes · allowlisted grammar only
        </p>
        {error && (
          <p className="palette__error" role="alert">
            × {error}
          </p>
        )}
        {output.length > 0 && (
          <pre className="palette__output mono" tabIndex={0} aria-label="Command output" aria-live="polite">
            {output.join('\n')}
          </pre>
        )}
        {suggestions.length > 0 && (
          <div className="palette__suggest" aria-label="Completions">
            {suggestions.map((s) => (
              <button key={s} type="button" className="palette__suggest-btn mono" onClick={() => execute(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {history.length > 0 && (
          <div className="palette__history" aria-label="Session history">
            <span className="palette__history-label mono">session:</span>
            {history.slice(0, 5).map((h) => (
              <button key={h} type="button" className="palette__chip mono" onClick={() => setInput(h)}>
                {h}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ───────────────────────────── Cross-reference lens ───────────────────────────── */

export function XrefOverlay({ app }: { app: AppApi }) {
  const { state, setUi, navigate } = app
  const open = state.ui.xrefOpen
  const [term, setTerm] = useState(state.ui.xrefTerm ?? 'endianness')
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setTerm(state.ui.xrefTerm ?? 'endianness')
      window.setTimeout(() => dialogRef.current?.focus(), 10)
    }
  }, [open, state.ui.xrefTerm])

  const xref = XREFS.find((x) => x.term === term) ?? XREFS[0]

  if (!open) return null

  const close = () => {
    setUi({ xrefOpen: false })
    window.setTimeout(() => document.getElementById('cmd-button')?.focus(), 20)
  }

  const follow = (hash: string) => {
    navigate(parseHash(hash))
    setUi({ xrefOpen: false, expanded: true })
  }

  return (
    <div className="overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div
        className="xref"
        role="dialog"
        aria-modal="true"
        aria-label={`Cross-reference lens for ${xref.term}`}
        tabIndex={-1}
        ref={dialogRef}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            close()
          } else if (e.key === 'Enter' && e.target === dialogRef.current) {
            const first = xref.occurrences[0]
            if (first) {
              e.preventDefault()
              follow(first.hash)
            }
          }
        }}
      >
        <header className="xref__head">
          <div>
            <p className="kicker mono">CROSS-REFERENCE LENS</p>
            <h2 className="xref__title">{xref.term}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close cross-reference lens">
            Esc
          </button>
        </header>
        <div className="xref__terms" role="group" aria-label="Terms">
          {XREF_TERMS.map((t) => (
            <button key={t} type="button" className={`chip${t === xref.term ? ' is-active' : ''}`} aria-pressed={t === xref.term} onClick={() => setTerm(t)}>
              {t}
            </button>
          ))}
        </div>
        <p className="xref__summary">{xref.summary}</p>
        <ol className="xref__list">
          {xref.occurrences.map((occ, i) => (
            <li key={`${occ.hash}-${i}`}>
              <button type="button" className="xref__occ" onClick={() => follow(occ.hash)}>
                <span className="xref__where mono">
                  {String(i + 1).padStart(2, '0')} · {occ.where}
                </span>
                <span className="xref__note">{occ.note}</span>
                <span className="xref__follow mono" aria-hidden="true">
                  Enter ↵ follow
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="xref__hint mono">Press X to reopen · Enter follows the first occurrence · Esc returns</p>
      </div>
    </div>
  )
}

/* ───────────────────────────── Colophon ───────────────────────────── */

export function Colophon({ app }: { app: AppApi }) {
  const open = app.state.ui.colophonOpen
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) window.setTimeout(() => closeRef.current?.focus(), 20)
  }, [open])
  if (!open) return null
  const close = () => {
    app.setUi({ colophonOpen: false })
    window.setTimeout(() => document.getElementById('cmd-button')?.focus(), 20)
  }
  return (
    <div className="overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="colophon" role="dialog" aria-modal="true" aria-labelledby="colophon-title">
        <header className="xref__head">
          <div>
            <p className="kicker mono">HIDDEN DATA SECTION · 4D 41 4B</p>
            <h2 id="colophon-title" className="xref__title">Colophon</h2>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={close}>
            Close
          </button>
        </header>
        <p>
          You decoded the read-only data bytes <span className="mono">4D 41 4B</span> as <strong>MAK</strong>. They sit in a separate data section and never mix with the executable
          listing.
        </p>
        <h3>Geometry</h3>
        <p>
          The stage is one persistent canvas. The processor package is original geometry: a graphite ceramic substrate with etched copper traces, a smoked address-grid layer, and
          three silicon islands sized by block byte length. Island height and the amber trace driven along its arc show the selected block. A 2D SVG drawing mirrors the same data
          when you choose 2D or when WebGL is unavailable.
        </p>
        <h3>Type and colour</h3>
        <p>
          IBM Plex Sans carries identity and essays. IBM Plex Mono carries addresses, bytes, and register state with ligatures disabled. Amber marks the selected trace. Vermilion,
          cyan, and orchid belong to red, blue, and purple evidence roles, each with text labels and line patterns.
        </p>
        <p className="colophon__foot mono">TRACE / MAK · all fixtures synthetic or inert · built by Muhammad Arham Khan</p>
      </div>
    </div>
  )
}

/* ───────────────────────────── Trace history popover ───────────────────────────── */

export function HistoryPopover({ app }: { app: AppApi }) {
  const { state, setUi, navigate, runCommand } = app
  if (!state.ui.historyOpen) return null
  const entries = state.ui.history
  const share = async () => {
    const ok = await copyText(absoluteUrl(encodeRoute(state.route)))
    setUi({ notice: ok ? 'Share link copied. It encodes only this public selection.' : 'Copy failed. Copy the address bar URL instead.' })
    window.setTimeout(() => setUi({ notice: '' }), 4000)
  }
  return (
    <div className="history-pop" role="dialog" aria-label="Local trace history">
      <div className="history-pop__head">
        <strong className="mono">TRACE HISTORY</strong>
        <button type="button" className="icon-btn" onClick={() => setUi({ historyOpen: false })} aria-label="Close trace history">
          ✕
        </button>
      </div>
      <p className="history-pop__note">Last eight visited symbols. Stored in this browser only. Nothing is exported.</p>
      {entries.length === 0 ? (
        <p className="history-pop__empty">No entries yet.</p>
      ) : (
        <ol className="history-pop__list">
          {entries.map((h, i) => (
            <li key={h.hash}>
              <button
                type="button"
                onClick={() => {
                  navigate(parseHash(h.hash))
                  setUi({ historyOpen: false })
                }}
              >
                <span className="mono">{String(i + 1).padStart(2, '0')}</span> {h.label}
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="history-pop__actions">
        <button type="button" className="btn btn--small" onClick={share}>
          Share current
        </button>
        <button type="button" className="btn btn--small btn--danger" onClick={() => runCommand({ type: 'history', clear: true })}>
          Clear history
        </button>
      </div>
    </div>
  )
}
