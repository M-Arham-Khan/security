import { CLOCK_EVENT, MAK02_BOUNDARIES, MAK02_STEPS, UART_FIXTURE } from '../content/fixtures'
import { referenceById } from '../content/references'
import { TOPICS, topicById } from '../content/topics'
import { XREF_TERMS } from '../content/xrefs'
import { evidenceTarget } from '../content/links'
import { agentEdgeById } from '../domain/agent'
import { clockMarkers, orderByCorrected, orderByRaw, rawOrderMisleading } from '../domain/clock'
import { badgesFor, detectionResult, fieldComparison, formatClock } from '../domain/incident'
import { MAK02_RAW_EVENT } from '../content/fixtures'
import type { Route } from '../domain/route'
import { formatOffset, formatVa, hexBytes } from '../domain/trace'
import { decodeFixture, frameSegments, UART_STOP_INDEX } from '../domain/uart'
import { agentViewFor, incidentViewFor, traceViewFor, uartViewFor, type TraceView } from '../state/selectors'
import type { AppApi } from '../state/useApp'
import { TopicGlyph } from './Glyph'
import { ExternalA, NavA } from './Nav'

const TEAM_LABEL: Record<string, string> = { red: 'Red · hypothesis', blue: 'Blue · evidence', purple: 'Purple · validation' }

export function Inspector({ app, trace }: { app: AppApi; trace: TraceView | null }) {
  const { state, setUi } = app
  const route = state.route
  const openXref = (term: string) => setUi({ xrefOpen: true, xrefTerm: term })

  const isTrace = route.name === 'overview' || route.name === 'mak01'
  const defaultTerm = route.name === 'mak02' ? 'schema drift' : route.name === 'uart' ? 'uart' : route.name === 'agent' ? 'trust boundary' : route.name === 'clock' ? 'provenance' : 'endianness'

  return (
    <aside className={`inspector${state.ui.inspectorOpen ? ' is-open' : ''}`} id="inspector" aria-label="Inspector">
      <div className="inspector__head">
        <span className="kicker mono">INSPECTOR</span>
        <button
          type="button"
          className="inspector__mobile-toggle"
          aria-expanded={state.ui.inspectorOpen}
          onClick={() => setUi({ inspectorOpen: !state.ui.inspectorOpen })}
        >
          {state.ui.inspectorOpen ? 'Hide' : 'Show'}
        </button>
      </div>

      <div className={`inspector__body${state.ui.inspectorOpen ? ' is-open' : ''}`}>
        {isTrace && <TraceInspector app={app} trace={trace ?? traceViewFor(route)} />}
        {route.name === 'mak02' && <IncidentInspector app={app} route={route} />}
        {route.name === 'clock' && <ClockInspector app={app} route={route} />}
        {route.name === 'uart' && <UartInspector route={route} />}
        {route.name === 'agent' && <AgentInspector route={route} />}
        {route.name === 'atlas' && <AtlasInspector app={app} route={route} />}

        <section className="insp__section insp__xref" aria-labelledby="xref-lens-title">
          <h2 id="xref-lens-title" className="insp__label mono">
            CROSS-REFERENCE LENS <span className="insp__key">X</span>
          </h2>
          <div className="chip-row">
            {XREF_TERMS.map((term) => (
              <button key={term} type="button" className={`chip${term === defaultTerm ? ' is-suggested' : ''}`} onClick={() => openXref(term)}>
                {term}
              </button>
            ))}
          </div>
          <p className="insp__hint">Selecting a term reveals every genuine occurrence across labs, papers, and topics.</p>
        </section>
      </div>
    </aside>
  )
}

/* ───────────────────────────── Trace inspector ───────────────────────────── */

function TraceInspector({ app, trace }: { app: AppApi; trace: TraceView }) {
  const { updateRoute } = app
  const instr = trace.instruction
  const state = trace.trace.steps[trace.step]?.state
  const regs = state
    ? {
        eax: state.eax === null ? '?' : `0x${state.eax.toString(16).toUpperCase()}`,
        edi: state.edi === null ? '?' : `0x${state.edi.toString(16).toUpperCase()}`,
        zf: state.flags.zf === null ? '?' : String(state.flags.zf),
        cf: state.flags.cf === null ? '?' : String(state.flags.cf),
        of: state.flags.of === null ? '?' : String(state.flags.of),
        sf: state.flags.sf === null ? '?' : String(state.flags.sf),
        pf: state.flags.pf === null ? '?' : String(state.flags.pf),
      }
    : { eax: '?', edi: '?', zf: '?', cf: '?', of: '?', sf: '?', pf: '?' }
  const stepObj = trace.trace.steps[trace.step]

  return (
    <>
      <section className="insp__section" aria-labelledby="insp-selected">
        <h2 id="insp-selected" className="insp__label mono">
          SELECTED INSTRUCTION <span className="tag tag--amber">{trace.onPath ? 'on path' : 'outside current path'}</span>
        </h2>
        <p className="insp__asm mono">
          <span className="insp__va">{formatVa(trace.va)}</span> {instr.asm}
        </p>
        <dl className="kv">
          <div>
            <dt>Bytes</dt>
            <dd className="mono">{hexBytes(instr.bytes)}</dd>
          </div>
          <div>
            <dt>File offset</dt>
            <dd className="mono">
              {formatOffset(instr.offset)} · byte {instr.offset} of 12
            </dd>
          </div>
          <div>
            <dt>Block</dt>
            <dd>{trace.activeBlockId}</dd>
          </div>
          <div>
            <dt>Step</dt>
            <dd>{trace.onPath ? `executed at step ${trace.executionStep}` : `skipped on EDI=${trace.input}`}</dd>
          </div>
        </dl>
        {trace.byte !== null && (
          <p className="insp__byte mono">
            Marked byte: {formatOffset(trace.byte)} = 0x{(instr.bytes[trace.byte - instr.offset] ?? 0).toString(16).toUpperCase().padStart(2, '0')}
          </p>
        )}
        <p className="insp__note">{instr.note}</p>
      </section>

      <section className="insp__section" aria-labelledby="insp-regs">
        <h2 id="insp-regs" className="insp__label mono">
          REGISTER STATE · STEP {trace.step}
        </h2>
        <div className="regs">
          {(
            [
              ['EAX', regs.eax],
              ['EDI', regs.edi],
              ['ZF', regs.zf],
              ['CF', regs.cf],
              ['OF', regs.of],
              ['SF', regs.sf],
              ['PF', regs.pf],
            ] as [string, string][]
          ).map(([name, value]) => (
            <div key={name} className="regs__cell">
              <span className="regs__name mono">{name}</span>
              <span className={`regs__value mono${value === '?' ? ' is-unknown' : value === '1' ? ' is-set' : ''}`}>{value}</span>
            </div>
          ))}
        </div>
        <p className="insp__delta mono">
          {trace.onPath
            ? `Δ step ${trace.executionStep}: ${trace.selectedDelta}`
            : `Δ not from this instruction. Untouched register state stays tied to the actual path.`}
        </p>
        <p className="insp__hint">Current step {trace.step}: {stepObj?.delta}</p>
      </section>

      <section className="insp__section" aria-labelledby="insp-edges">
        <h2 id="insp-edges" className="insp__label mono">
          NEXT POSSIBLE DESTINATION
        </h2>
        <ul className="edges">
          {trace.edges.map((edge) => (
            <li key={`${edge.from}-${edge.to}-${edge.kind}`} className={`edges__item${edge.active ? ' is-active' : ''}`}>
              <span className="edges__kind mono">{edge.kind}</span>
              <span className="edges__dest monoor">
                → {formatVa(edge.destinationVa)} <span className="edges__cond">{edge.condition ?? 'always'}</span>
              </span>
              <span className="edges__state mono">{edge.active ? 'actual path' : 'other path'}</span>
            </li>
          ))}
        </ul>
        <p className="insp__hint">
          {instr.va === 0x401004
            ? `rel8 +0x05 from next instruction ${formatVa(0x401006)} resolves to ${formatVa(0x40100b)}.`
            : 'Block edges leave the selected instruction’s block.'}
        </p>
      </section>

      <section className="insp__section">
        <button type="button" className="btn btn--small" onClick={() => updateRoute({ step: trace.step }, { replace: true })}>
          Keep step {trace.step}
        </button>
      </section>
    </>
  )
}

/* ───────────────────────────── Incident inspector ───────────────────────────── */

function IncidentInspector({ app, route }: { app: AppApi; route: Route }) {
  const { navigate } = app
  const view = incidentViewFor(route)
  const row = MAK02_STEPS[view.step]
  const badges = badgesFor(view.revision, view.step)
  const boundary = MAK02_BOUNDARIES.find((b) => b.id === row?.boundary)
  const fields = fieldComparison(view.revision, MAK02_RAW_EVENT)

  return (
    <>
      <section className="insp__section">
        <h2 className="insp__label mono">
          CASE MAK-02 <span className="tag tag--synthetic">SYNTHETIC</span>
        </h2>
        <p className="insp__asm">{row?.title}</p>
        <dl className="kv">
          <div>
            <dt>Offset</dt>
            <dd className="mono">+{row?.t ?? 0} ms</dd>
          </div>
          <div>
            <dt>UTC</dt>
            <dd className="mono">2026-01-15 {formatClock('2026-01-15T09:00:00.000Z', row?.t ?? 0)}Z</dd>
          </div>
          <div>
            <dt>Boundary</dt>
            <dd>{boundary?.label}</dd>
          </div>
          <div>
            <dt>Perspective</dt>
            <dd>{TEAM_LABEL[view.team]}</dd>
          </div>
        </dl>
        <p className={`team-note team-note--${view.team}`}>{view.team === 'red' ? row?.red : view.team === 'blue' ? row?.blue : row?.purple}</p>
        <div className="badges">
          {badges.map((b) => (
            <span key={b.label} className={`badge badge--${b.tone}`}>
              <span className="badge__label">{b.label}</span> <strong>{b.value}</strong>
            </span>
          ))}
        </div>
      </section>

      <section className="insp__section">
        <h2 className="insp__label mono">FIELD MAPPING · {view.revision === 'before' ? 'BEFORE' : 'AFTER'}</h2>
        <ul className="mini-kv">
          {fields.map((f) => (
            <li key={f.field} className={`mini-kv__row is-${f.status}`}>
              <span className="mono">{f.field}</span>
              <span className="mono">{f.v2}</span>
              <span className="mono mini-kv__status">{f.status === 'gap' ? 'gap at v1 parser' : f.status === 'mapped' ? 'mapped' : 'ok'}</span>
            </li>
          ))}
        </ul>
        <p className="insp__hint">
          Detection at this step: <strong>{detectionResult(view.revision, view.step)}</strong>. Access decision stays <strong>denied</strong> in both revisions.
        </p>
      </section>

      <section className="insp__section">
        <NavA to={{ name: 'papers', paperSlug: 'mak-02-missing-event' }} navigate={navigate} className="btn btn--small">
          Read Paper 02
        </NavA>
      </section>
    </>
  )
}

/* ───────────────────────────── Clock inspector ───────────────────────────── */

function ClockInspector({ app, route }: { app: AppApi; route: Route }) {
  const { updateRoute } = app
  const corrected = route.corrected ?? false
  const markers = clockMarkers()
  return (
    <>
      <section className="insp__section">
        <h2 className="insp__label mono">EVIDENCE CLOCK</h2>
        <label className="switch">
          <input type="checkbox" checked={corrected} onChange={(e) => updateRoute({ corrected: e.target.checked }, { record: true })} />
          <span>Apply offset correction</span>
        </label>
        <p className="insp__note">
          Raw timestamps are always shown. Toggling correction moves the markers by each source clock’s offset so the same event aligns on one UTC ruler.
        </p>
      </section>
      <section className="insp__section">
        <h2 className="insp__label mono">ORDER BY RAW CLOCK</h2>
        <ol className="mini-list">
          {orderByRaw().map((m) => (
            <li key={m.id}>
              <span>{m.name}</span>
              <span className="mono">{m.rawLabel}</span>
            </li>
          ))}
        </ol>
        <h2 className="insp__label mono" style={{ marginTop: 12 }}>
          ORDER AFTER CORRECTION
        </h2>
        <ol className="mini-list">
          {orderByCorrected().map((m) => (
            <li key={m.id}>
              <span>{m.name}</span>
              <span className="mono">{m.correctedLabel}</span>
            </li>
          ))}
        </ol>
        {rawOrderMisleading() && (
          <p className="insp__hint">Raw sorting swaps the firewall and the SIEM collector. Uncorrected timestamps can mislead a timeline review.</p>
        )}
      </section>
      <section className="insp__section">
        <h2 className="insp__label mono">SOURCES</h2>
        <ul className="mini-list mini-list--stack">
          {markers.map((m) => (
            <li key={m.id}>
              <span>
                {m.name} · offset {m.offsetMs > 0 ? '+' : ''}
                {(m.offsetMs / 1000).toFixed(2)} s
              </span>
            </li>
          ))}
        </ul>
        <p className="insp__hint">{CLOCK_EVENT.description}</p>
      </section>
    </>
  )
}

/* ───────────────────────────── UART inspector ───────────────────────────── */

function UartInspector({ route }: { route: Route }) {
  const view = uartViewFor(route)
  const segments = frameSegments()
  const seg = view.bit !== null ? segments.find((s) => s.bitIndex === view.bit) : undefined
  const decoded = decodeFixture()
  return (
    <>
      <section className="insp__section">
        <h2 className="insp__label mono">SELECTED PIN</h2>
        <p className="insp__asm mono">{view.pin.toUpperCase()}</p>
        <p className="insp__note">
          {view.pin === 'tx'
            ? 'Transmit pin. The synthetic UART frame below the stage is sampled from this pin.'
            : view.pin === 'rx'
              ? 'Receive pin. Idle high. No frame is sent to it in this fixture.'
              : view.pin === 'vcc'
                ? 'Supply pin. Constant high in this synthetic board.'
                : 'Ground reference for the logic probe.'}
        </p>
      </section>
      <section className="insp__section">
        <h2 className="insp__label mono">FRAME · 9600 8N1</h2>
        {seg ? (
          <>
            <p className="insp__asm mono">
              {seg.label} = {seg.value}
            </p>
            <p className="insp__note">{seg.explanation}</p>
            {seg.durationUs !== null && (
              <p className="insp__hint mono">
                bit time ≈ {seg.durationUs.toFixed(2)} µs · 1 / {UART_FIXTURE.baud} s
              </p>
            )}
          </>
        ) : (
          <p className="insp__hint">Select a bit in the waveform, or pick a pin on the board. Each bit lasts about 104.17 µs.</p>
        )}
        <dl className="kv">
          <div>
            <dt>Data bits</dt>
            <dd className="mono">{decoded.bits.slice(1, 9).join(' ')}</dd>
          </div>
          <div>
            <dt>Byte</dt>
            <dd className="mono">
              0x{decoded.byte.toString(16).toUpperCase().padStart(2, '0')} = "{view.bit !== null && seg && seg.kind !== 'idle' ? decoded.char : '·'}"
            </dd>
          </div>
          <div>
            <dt>Order</dt>
            <dd>LSB first</dd>
          </div>
          <div>
            <dt>Stop bit</dt>
            <dd className="mono">index {UART_STOP_INDEX} = 1</dd>
          </div>
        </dl>
        {view.bit !== null && (
          <p className="insp__hint">
            Decoded ASCII: <strong>{decoded.char}</strong>. Bit order on a serial line is not the same as byte endianness in memory.
          </p>
        )}
      </section>
    </>
  )
}

/* ───────────────────────────── Agent inspector ───────────────────────────── */

function AgentInspector({ route }: { route: Route }) {
  const view = agentViewFor(route)
  const edge = view.edge ? agentEdgeById(view.edge) : undefined
  return (
    <>
      <section className="insp__section">
        <h2 className="insp__label mono">
          AGENT BOUNDARY <span className="tag tag--synthetic">SYNTHETIC</span>
        </h2>
        {edge ? (
          <>
            <p className="insp__asm">{edge.label}</p>
            <dl className="kv">
              <div>
                <dt>Source</dt>
                <dd>{edge.source}</dd>
              </div>
              <div>
                <dt>Trust</dt>
                <dd>
                  <span className={`badge badge--${edge.trust === 'untrusted' ? 'warn' : 'ok'}`}>{edge.trust}</span>
                </dd>
              </div>
              <div>
                <dt>Permission</dt>
                <dd className="mono">{edge.permission}</dd>
              </div>
              <div>
                <dt>Outcome</dt>
                <dd>
                  <span className={`badge badge--${edge.outcome === 'denied' ? 'warn' : 'ok'}`}>{edge.outcome}</span>
                </dd>
              </div>
            </dl>
            <p className="insp__note">{edge.detail}</p>
          </>
        ) : (
          <p className="insp__hint">Select an edge to inspect its source, trust, permission, and outcome.</p>
        )}
      </section>
      <section className="insp__section">
        <h2 className="insp__label mono">WHY IT IS SAFE</h2>
        <p className="insp__hint">
          The ticket text is untrusted data. The read-only boundary denies the external send before any tool runs. Output validation returns only the local summary. Every decision is
          deterministic and fixed in the fixture.
        </p>
      </section>
    </>
  )
}

/* ───────────────────────────── Atlas inspector ───────────────────────────── */

function AtlasInspector({ app, route }: { app: AppApi; route: Route }) {
  const { updateRoute, navigate, setUi } = app
  const topic = route.node ? topicById(route.node) : undefined
  if (!topic) {
    return (
      <section className="insp__section">
        <h2 className="insp__label mono">ATLAS</h2>
        <p className="insp__note">Select a topic node on the stage, or pick one from the structured list below the stage.</p>
        <ul className="mini-list mini-list--stack">
          {TOPICS.map((t) => (
            <li key={t.id}>
              <button type="button" className="linklike" onClick={() => updateRoute({ node: t.id }, { record: true })}>
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      </section>
    )
  }
  return (
    <>
      <section className="insp__section">
        <div className="insp__topic-head">
          <TopicGlyph id={topic.glyph} size={52} />
          <div>
            <h2 className="insp__asm">{topic.label}</h2>
            <p className="insp__hint mono">{topic.group} layer</p>
          </div>
        </div>
        <p className="insp__note">{topic.summary}</p>
      </section>
      <section className="insp__section">
        <h2 className="insp__label mono">RELATED CONCEPTS</h2>
        <div className="chip-row">
          {topic.related.map((rel) => {
            const t = topicById(rel)
            return (
              <button key={rel} type="button" className="chip" onClick={() => updateRoute({ node: rel }, { record: true })}>
                {t?.label ?? rel}
              </button>
            )
          })}
        </div>
      </section>
      <section className="insp__section">
        <h2 className="insp__label mono">EVIDENCE AND READING</h2>
        <ul className="mini-list mini-list--stack">
          {topic.evidenceIds.map((id) => {
            const target = evidenceTarget(id)
            return target ? (
              <li key={id}>
                <NavA to={target.route} navigate={navigate} className="linklike">
                  {target.label} →
                </NavA>
              </li>
            ) : null
          })}
          {topic.references.map((id) => {
            const ref = referenceById(id)
            return ref ? (
              <li key={id}>
                <ExternalA href={ref.url} className="linklike">
                  {ref.title} ↗
                </ExternalA>
              </li>
            ) : null
          })}
        </ul>
      </section>
      <section className="insp__section">
        <button type="button" className="btn btn--small" onClick={() => setUi({ xrefOpen: true, xrefTerm: 'provenance' })}>
          Open xref lens
        </button>
      </section>
    </>
  )
}

