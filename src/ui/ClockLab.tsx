import { CLOCK_EVENT, CLOCK_SOURCES } from '../content/fixtures'
import { clockMarkers, orderByCorrected, orderByRaw, rawOrderMisleading } from '../domain/clock'
import type { AppApi } from '../state/useApp'

export function ClockLab({ app }: { app: AppApi }) {
  const corrected = app.state.route.corrected ?? false
  const markers = clockMarkers()
  const rawOrder = orderByRaw()
  const correctedOrder = orderByCorrected()
  const misleading = rawOrderMisleading()

  return (
    <div className="panels">
      <section className="panel" aria-labelledby="clock-title">
        <div className="panel__head">
          <div>
            <p className="kicker mono">LAB · EVIDENCE CLOCK · SYNTHETIC</p>
            <h2 id="clock-title" className="panel__title">
              One event, three clocks
            </h2>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={corrected}
              onChange={(e) => app.updateRoute({ corrected: e.target.checked }, { record: true })}
            />
            <span>Apply offset correction</span>
          </label>
        </div>
        <p className="panel__lead">{CLOCK_EVENT.description}</p>
        <p className="panel__note">
          Toggle correction and watch the three markers move from their raw source clocks onto one UTC ruler. Raw timestamps stay visible in the table below in both states.
        </p>
      </section>

      <div className="panel-grid">
        <section className="panel" aria-labelledby="clock-order-title">
          <h2 id="clock-order-title" className="panel__title">
            Sorting order <span className="panel__count mono">{corrected ? 'corrected' : 'raw'}</span>
          </h2>
          <ol className="order-list">
            {(corrected ? correctedOrder : rawOrder).map((m, i) => (
              <li key={m.id}>
                <span className="order-list__n mono">{i + 1}</span>
                <span>{m.name}</span>
                <span className="mono">{corrected ? m.correctedLabel : m.rawLabel}</span>
              </li>
            ))}
          </ol>
          {misleading && (
            <p className={`callout ${corrected ? 'callout--ok' : 'callout--warn'}`}>
              {corrected
                ? 'With offsets applied, the endpoint, firewall, and collector appear in their true order: 14:02:12.400, 14:02:12.500, 14:02:12.600.'
                : 'Raw sorting puts the SIEM collector before the firewall. Uncorrected timestamps can mislead a timeline review and make one event look like two.'}
            </p>
          )}
        </section>

        <section className="panel" aria-labelledby="clock-why-title">
          <h2 id="clock-why-title" className="panel__title">
            Why sorting raw clocks misleads
          </h2>
          <p className="panel__note">
            Each source stamps its own clock. A clock that runs fast pushes its events later; a slow clock pulls them earlier. Sorting by raw time therefore sorts by clock error as
            much as by event time. Offset correction does not delete the raw value: it records both, so a reviewer can see the adjustment.
          </p>
          <p className="panel__note">
            This lab has three sources with fixed offsets. Real investigations also face network delay, timezone mistakes, duplicate records, and missing sources.
          </p>
        </section>
      </div>

      <section className="panel" aria-labelledby="clock-table-title">
        <h2 id="clock-table-title" className="panel__title">
          Source table <span className="panel__count mono">raw timestamps preserved</span>
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption>UTC base {CLOCK_EVENT.baseUtc}. Offsets in milliseconds; corrected = raw minus offset.</caption>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Raw stamp (UTC)</th>
                <th scope="col">Offset</th>
                <th scope="col">Corrected stamp (UTC)</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {markers.map((m) => {
                const src = CLOCK_SOURCES.find((s) => s.id === m.id)
                return (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    <td className="mono">{m.rawLabel}</td>
                    <td className="mono">
                      {m.offsetMs > 0 ? '+' : ''}
                      {(m.offsetMs / 1000).toFixed(2)} s
                    </td>
                    <td className="mono">{m.correctedLabel}</td>
                    <td>{src?.note}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
