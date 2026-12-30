import { MAK02, MAK02_BOUNDARIES, MAK02_STEPS } from '../content/fixtures'
import type { Revision, Team } from '../content/types'
import { encodeRoute, parseHash } from '../domain/route'
import { badgesFor, decisionSummary, fieldComparison, formatClock, utcStamp } from '../domain/incident'
import { incidentViewFor } from '../state/selectors'
import type { AppApi } from '../state/useApp'
import { absoluteUrl, copyText } from './clipboard'

const TEAMS: { id: Team; label: string; short: string }[] = [
  { id: 'red', label: 'Red / hypothesis', short: 'Red' },
  { id: 'blue', label: 'Blue / evidence', short: 'Blue' },
  { id: 'purple', label: 'Purple / validation', short: 'Purple' },
]

export function IncidentLab({ app }: { app: AppApi }) {
  const { state, updateRoute, navigate, setUi } = app
  const route = state.route
  const view = incidentViewFor(route)
  const row = MAK02_STEPS[view.step]
  const fields = fieldComparison(view.revision, MAK02.rawEvent)
  const badges = badgesFor(view.revision, view.step)

  const copyLink = async () => {
    const ok = await copyText(absoluteUrl(encodeRoute({ ...route, name: 'mak02', team: view.team, step: view.step, revision: view.revision })))
    setUi({ notice: ok ? 'Case link copied: case, perspective, step, and revision are preserved.' : 'Copy failed. Copy the address bar URL instead.' })
    window.setTimeout(() => setUi({ notice: '' }), 4000)
  }

  return (
    <div className="panels">
      <section className="panel panel--case" aria-labelledby="case-title">
        <div className="panel__head">
          <div>
            <p className="kicker mono">CASE {MAK02.caseId} · SYNTHETIC INVESTIGATION</p>
            <h2 id="case-title" className="panel__title">
              {row?.title}
            </h2>
          </div>
          <div className="badges">
            {badges.map((b) => (
              <span key={b.label} className={`badge badge--${b.tone}`}>
                <span className="badge__label">{b.label}</span> <strong>{b.value}</strong>
              </span>
            ))}
          </div>
        </div>
        <p className="panel__lead">{decisionSummary(view.revision)}</p>
        <p className="panel__note panel__note--warn">
          Synthetic fixture. Local and inert. Not live telemetry and not a client engagement. Case ID {MAK02.caseId} joins every pane.
        </p>

        <div className="case-controls">
          <div className="seg" role="group" aria-label="Perspective">
            {TEAMS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`seg__btn seg__btn--${t.id}${view.team === t.id ? ' is-active' : ''}`}
                aria-pressed={view.team === t.id}
                onClick={() => updateRoute({ team: t.id }, { record: true })}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Revision">
            {(['before', 'after'] as Revision[]).map((rev) => (
              <button
                key={rev}
                type="button"
                className={`seg__btn${view.revision === rev ? ' is-active' : ''}`}
                aria-pressed={view.revision === rev}
                onClick={() => updateRoute({ revision: rev }, { record: true })}
              >
                {rev === 'before' ? 'Before fix' : 'After mapping fix'}
              </button>
            ))}
          </div>
        </div>

        <ol className="timeline" aria-label="Timeline steps">
          {MAK02_STEPS.map((s) => {
            const active = s.step === view.step
            const boundary = MAK02_BOUNDARIES.find((b) => b.id === s.boundary)
            return (
              <li key={s.step}>
                <button
                  type="button"
                  className={`timeline__step timeline__step--${view.team}${active ? ' is-active' : ''}`}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => updateRoute({ step: s.step }, { record: true })}
                >
                  <span className="timeline__t mono">+{s.t} ms</span>
                  <span className="timeline__title">{boundary?.label}</span>
                  <span className="timeline__sub">{s.title}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="case-actions">
          {view.team === 'purple' && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => updateRoute({ revision: 'after', step: 4 }, { record: true })}
            >
              Replay corrected synthetic pipeline
            </button>
          )}
          <button type="button" className="btn btn--secondary" onClick={() => updateRoute({ revision: view.revision === 'before' ? 'after' : 'before' }, { record: true })}>
            Compare {view.revision === 'before' ? 'after fix' : 'before fix'}
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => updateRoute({ team: view.team, revision: 'before', step: 0 }, { record: true })}
          >
            Reset replay
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => void copyLink()}>
            Copy case link
          </button>
        </div>
      </section>

      <div className="panel-grid">
        <section className={`panel team-card team-card--${view.team}`} aria-labelledby="lane-title">
          <h2 id="lane-title" className="panel__title">
            {TEAMS.find((t) => t.id === view.team)?.label}
            <span className="panel__count mono">step {view.step} · +{row?.t ?? 0} ms</span>
          </h2>
          <p className="panel__lead">{view.team === 'red' ? row?.red : view.team === 'blue' ? row?.blue : row?.purple}</p>
          {view.team === 'red' && (
            <dl className="kv">
              <div>
                <dt>Test objective</dt>
                <dd>Confirm the synthetic protected document read is denied by policy.</dd>
              </div>
              <div>
                <dt>Expected control</dt>
                <dd>Deny the read, emit an audit event, deliver it to the detection rule.</dd>
              </div>
              <div>
                <dt>Observed denial</dt>
                <dd>
                  Policy decision: <strong>deny</strong> at +12 ms.
                </dd>
              </div>
              <div>
                <dt>Scope</dt>
                <dd>Synthetic fixture. Local, inert. No live target.</dd>
              </div>
            </dl>
          )}
          {view.team === 'blue' && (
            <>
              <h3 className="subhead">Evidence at each boundary</h3>
              <ul className="evidence-lines">
                {MAK02_BOUNDARIES.map((b, i) => {
                  const r = MAK02_STEPS[i]
                  const exists = view.revision === 'after' ? Boolean(r?.existsAfter) : Boolean(r?.existsBefore)
                  return (
                    <li key={b.id}>
                      <span className="mono">{b.label}</span>
                      <span className={`tag ${exists ? 'tag--ok' : 'tag--warn'}`}>{exists ? 'audit event present' : 'no audit event'}</span>
                    </li>
                  )
                })}
              </ul>
              <h3 className="subhead">The gap: principal.id vs user_id</h3>
              <div className="table-wrap">
                <table className="data-table data-table--compact">
                  <caption className="visually-hidden">Raw v2 fixture and older v1 parser field comparison</caption>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Raw fixture (v2)</th>
                      <th scope="col">Older parser</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((f) => (
                      <tr key={f.field} className={f.status === 'gap' ? 'is-gap' : ''}>
                        <th scope="row" className="mono">{f.field}</th>
                        <td className="mono">{f.v2}</td>
                        <td className="mono">{f.v1Parser}</td>
                        <td>
                          <span className={`tag ${f.status === 'gap' ? 'tag--warn' : f.status === 'mapped' ? 'tag--synthetic' : 'tag--ok'}`}>
                            {f.status === 'gap' ? 'gap' : f.status === 'mapped' ? 'mapped' : 'ok'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="panel__note">
                A missing downstream alert alone cannot establish that access succeeded. The denial happened before the event was written. The evidence chain broke; the control did
                not.
              </p>
            </>
          )}
          {view.team === 'purple' && (
            <>
              <h3 className="subhead">Corrected field mapping</h3>
              <pre className="code-card">
                <code>{`mapper v1_compat {
  schema: accept 1 and 2
  ${MAK02.mapping.to}: ${MAK02.mapping.from}   // was: top-level ${MAK02.mapping.to}
  decision: preserve
}`}</code>
              </pre>
              <div className="table-wrap">
                <table className="data-table data-table--compact">
                  <caption className="visually-hidden">Expected versus observed before and after the mapping fix</caption>
                  <thead>
                    <tr>
                      <th scope="col">Check</th>
                      <th scope="col">Expected</th>
                      <th scope="col">Before fix</th>
                      <th scope="col">After fix</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Access decision</th>
                      <td className="mono">denied</td>
                      <td className="mono">denied</td>
                      <td className="mono">denied</td>
                    </tr>
                    <tr>
                      <th scope="row">Event at rule</th>
                      <td>present</td>
                      <td>missing</td>
                      <td>present</td>
                    </tr>
                    <tr>
                      <th scope="row">Detection</th>
                      <td>observed</td>
                      <td>
                        <span className="tag tag--warn">missing</span>
                      </td>
                      <td>
                        <span className="tag tag--ok">{view.revision === 'after' ? 'observed' : 'pending replay'}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="panel__note">
                The replay keeps the denial identical, delivers the event to the rule, and changes the detection result from missing to observed. The badges come from fixture
                assertions, not from a live rule engine.
              </p>
            </>
          )}
        </section>

        <section className="panel" aria-labelledby="raw-title">
          <h2 id="raw-title" className="panel__title">
            Raw fixture <span className="panel__count mono">v2 event</span>
          </h2>
          <pre className="code-card code-card--wrap" tabIndex={0} aria-label="Raw synthetic audit event">
            <code>{JSON.stringify(MAK02.rawEvent, null, 2)}</code>
          </pre>
          <h3 className="subhead">Older parser expectation</h3>
          <pre className="code-card code-card--wrap">
            <code>{JSON.stringify(MAK02.oldParser, null, 2)}</code>
          </pre>
          <p className="panel__note mono">
            UTC {utcStamp('2026-01-15T09:00:00.000Z', row?.t ?? 0)} · local offset +{row?.t ?? 0} ms · wall {formatClock('2026-01-15T09:00:00.000Z', row?.t ?? 0)}Z
          </p>
          <button
            type="button"
            className="btn btn--small"
            onClick={() => navigate(parseHash('#/papers/mak-02-missing-event'))}
          >
            Read Paper 02
          </button>
        </section>
      </div>

      <section className="panel" aria-labelledby="table-title">
        <h2 id="table-title" className="panel__title">
          Accessible table equivalent <span className="panel__count mono">all perspectives · all steps</span>
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption>MAK-02 synthetic case. Case ID {MAK02.caseId}. Base UTC {MAK02.baseUtc}.</caption>
            <thead>
              <tr>
                <th scope="col">Step</th>
                <th scope="col">Offset</th>
                <th scope="col">Boundary</th>
                <th scope="col">Red / hypothesis</th>
                <th scope="col">Blue / evidence</th>
                <th scope="col">Purple / validation</th>
              </tr>
            </thead>
            <tbody>
              {MAK02_STEPS.map((s) => (
                <tr key={s.step} className={s.step === view.step ? 'is-current' : ''}>
                  <th scope="row" className="mono">{s.step}</th>
                  <td className="mono">+{s.t} ms</td>
                  <td>{MAK02_BOUNDARIES.find((b) => b.id === s.boundary)?.label}</td>
                  <td>{s.red}</td>
                  <td>{s.blue}</td>
                  <td>{s.purple}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
