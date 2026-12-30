import type { KeyboardEvent } from 'react'
import { UART_FIXTURE, UART_PINS } from '../content/fixtures'
import { decodeFixture, frameSegments, type FrameSegment } from '../domain/uart'
import type { AppApi } from '../state/useApp'

const HIGH_Y = 46
const LOW_Y = 104
const LEFT = 24
const IDLE_W = 44
const BIT_W = 60

type Placed = FrameSegment & { x: number; w: number; levelY: number }

function placeSegments(): { segments: Placed[]; path: string; width: number } {
  const raw = frameSegments(UART_FIXTURE.byte)
  let x = LEFT
  let prevLevel = HIGH_Y
  const pathParts: string[] = [`M ${x} ${HIGH_Y}`]
  const placed: Placed[] = []
  for (const seg of raw) {
    const w = seg.kind === 'idle' ? IDLE_W : BIT_W
    const levelY = seg.value === 1 ? HIGH_Y : LOW_Y
    if (levelY !== prevLevel) pathParts.push(`L ${x} ${levelY}`)
    pathParts.push(`L ${x + w} ${levelY}`)
    placed.push({ ...seg, x, w, levelY })
    x += w
    prevLevel = levelY
  }
  return { segments: placed, path: pathParts.join(' '), width: x + LEFT }
}

const BIT_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

export function UartLab({ app }: { app: AppApi }) {
  const route = app.state.route
  const pin = route.pin && UART_PINS.some((p) => p.id === route.pin) ? route.pin : 'tx'
  const bit = route.bit !== undefined && route.bit >= 0 && route.bit <= 9 ? route.bit : null
  const { segments, path, width } = placeSegments()
  const decoded = decodeFixture()
  const activeSeg = bit !== null ? segments.find((s) => s.bitIndex === bit) : undefined

  const selectBit = (next: number) => {
    app.updateRoute({ pin: 'tx', bit: next }, { record: true })
  }

  const onBitKey = (e: KeyboardEvent<HTMLButtonElement>, current: number) => {
    let next: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = Math.min(current + 1, 9)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = Math.max(current - 1, 0)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 9
    if (next !== null) {
      e.preventDefault()
      selectBit(next)
      const el = document.getElementById(`uart-bit-${next}`)
      if (el) el.focus()
    }
  }

  return (
    <div className="panels">
      <section className="panel" aria-labelledby="uart-title">
        <div className="panel__head">
          <div>
            <p className="kicker mono">LAB · BUS MICROSCOPE · SYNTHETIC BOARD</p>
            <h2 id="uart-title" className="panel__title">
              UART 8N1 · 0x41 at 9600 baud
            </h2>
          </div>
          <div className="pin-row" role="group" aria-label="Select board pin">
            {UART_PINS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`seg__btn mono${pin === p.id ? ' is-active' : ''}`}
                aria-pressed={pin === p.id}
                onClick={() => app.updateRoute({ pin: p.id, bit: p.id === 'tx' ? route.bit : undefined }, { record: true })}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <p className="panel__lead">
          {pin === 'tx'
            ? 'TX carries one synthetic frame: idle high, one low start bit, eight data bits LSB-first, and one high stop bit. Each bit lasts about 104.17 µs.'
            : 'This pin does not carry a frame in the fixture. Select TX to inspect the UART capture.'}
        </p>

        <div className="wave-wrap">
          <svg viewBox={`0 0 ${width} 160`} className="wave" role="img" aria-label="UART waveform for byte 0x41: idle high, start bit 0, data bits 1 0 0 0 0 0 1 0, stop bit 1. Use the bit buttons below for keyboard stepping.">
            {segments.map((seg) => {
              const selected = seg.bitIndex !== null && seg.bitIndex === bit
              return (
                <g key={`${seg.kind}-${seg.index}`}>
                  <rect
                    x={seg.x}
                    y={HIGH_Y - 22}
                    width={seg.w}
                    height={LOW_Y - HIGH_Y + 32}
                    fill={selected ? 'var(--accent)' : 'transparent'}
                    opacity={selected ? 0.14 : 1}
                    stroke={selected ? 'var(--accent)' : 'var(--rule)'}
                    strokeWidth={selected ? 1.6 : 0.6}
                    onClick={seg.bitIndex !== null ? () => selectBit(seg.bitIndex as number) : undefined}
                    style={{ cursor: seg.bitIndex !== null ? 'pointer' : 'default' }}
                  />
                  <text x={seg.x + seg.w / 2} y={HIGH_Y - 30} textAnchor="middle" className={selected ? 'svg-label is-accent' : 'svg-sub'}>
                    {seg.kind === 'idle' ? 'idle' : seg.label}
                  </text>
                  <text x={seg.x + seg.w / 2} y={LOW_Y + 26} textAnchor="middle" className="svg-sub">
                    {seg.kind === 'idle' ? '·' : String(seg.value)}
                  </text>
                </g>
              )
            })}
            <line x1={LEFT} y1={HIGH_Y} x2={LEFT} y2={LOW_Y} stroke="var(--rule)" strokeWidth="0.8" strokeDasharray="3 4" />
            <text x={LEFT - 6} y={HIGH_Y + 4} textAnchor="end" className="svg-sub">1</text>
            <text x={LEFT - 6} y={LOW_Y + 4} textAnchor="end" className="svg-sub">0</text>
            <path d={path} fill="none" stroke={pin === 'tx' ? 'var(--blue)' : 'var(--muted)'} strokeWidth="2.4" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="bit-row" role="group" aria-label="UART frame bits. Use arrow keys to step.">
          {BIT_INDICES.map((idx) => {
            const seg = segments.find((s) => s.bitIndex === idx)
            if (!seg) return null
            const active = bit === idx
            return (
              <button
                key={idx}
                id={`uart-bit-${idx}`}
                type="button"
                className={`bit-btn mono${active ? ' is-active' : ''} bit-btn--${seg.kind}`}
                aria-pressed={active}
                aria-label={`${seg.kind === 'data' ? `data bit ${seg.label.slice(1)}` : `${seg.label} bit`} = ${seg.value}. ${seg.explanation}`}
                onClick={() => selectBit(idx)}
                onKeyDown={(e) => onBitKey(e, idx)}
              >
                <span className="bit-btn__label">{seg.label}</span>
                <span className="bit-btn__val">{seg.value}</span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="panel-grid">
        <section className="panel" aria-labelledby="decode-title">
          <h2 id="decode-title" className="panel__title">
            Decoder <span className="panel__count mono">9600 8N1 · LSB first</span>
          </h2>
          {bit !== null && activeSeg ? (
            <>
              <p className="decode-reveal mono">
                {decoded.bits.slice(1, 9).join(' ')} → 0x{decoded.byte.toString(16).toUpperCase().padStart(2, '0')} = <strong>"{decoded.char}"</strong>
              </p>
              <p className="panel__note">{activeSeg.explanation}</p>
              <dl className="kv">
                <div>
                  <dt>Selected bit</dt>
                  <dd className="mono">{activeSeg.label} = {activeSeg.value}</dd>
                </div>
                <div>
                  <dt>Bit duration</dt>
                  <dd className="mono">≈ {UART_FIXTURE.bitDurationUs.toFixed(2)} µs</dd>
                </div>
                <div>
                  <dt>Frame</dt>
                  <dd className="mono">start 0 · 8 data bits · stop 1</dd>
                </div>
                <div>
                  <dt>Decoded</dt>
                  <dd className="mono">0x41 "{decoded.char}"</dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="panel__note">Select a bit in the waveform or a bit button to reveal the decoded character. Start bit is index 0; stop bit is index 9.</p>
          )}
        </section>

        <section className="panel" aria-labelledby="uart-static-title">
          <h2 id="uart-static-title" className="panel__title">
            Static SVG version
          </h2>
          <p className="panel__note">The same waveform as a non-interactive drawing, for print and for reduced-motion reading.</p>
          <details className="static-svg">
            <summary>Show static waveform</summary>
            <svg viewBox={`0 0 ${width} 130`} role="img" aria-label="Static UART waveform for 0x41: 0x41 in binary LSB-first is 1 0 0 0 0 0 1 0.">
              <path d={path} fill="none" stroke="var(--text)" strokeWidth="2" />
              {segments.map((seg) => (
                <text key={`s-${seg.kind}-${seg.index}`} x={seg.x + seg.w / 2} y={LOW_Y + 24} textAnchor="middle" className="svg-sub">
                  {seg.kind === 'idle' ? '' : `${seg.label}=${seg.value}`}
                </text>
              ))}
            </svg>
          </details>
        </section>
      </div>

      <section className="panel" aria-labelledby="uart-table-title">
        <h2 id="uart-table-title" className="panel__title">
          Frame table
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption>UART frame for 0x41, 9600 baud, 8 data bits, no parity, 1 stop bit. Data bits are sent least significant bit first: 1 0 0 0 0 0 1 0.</caption>
            <thead>
              <tr>
                <th scope="col">Index</th>
                <th scope="col">Kind</th>
                <th scope="col">Value</th>
                <th scope="col">Duration</th>
                <th scope="col">Explanation</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((seg) => (
                <tr key={`${seg.kind}-${seg.index}`} className={seg.bitIndex !== null && seg.bitIndex === bit ? 'is-current' : ''}>
                  <th scope="row" className="mono">{seg.bitIndex === null ? '—' : seg.bitIndex}</th>
                  <td className="mono">{seg.kind === 'data' ? `data ${seg.label}` : seg.kind}</td>
                  <td className="mono">{seg.value}</td>
                  <td className="mono">{seg.durationUs === null ? 'before frame' : `≈ ${seg.durationUs.toFixed(2)} µs`}</td>
                  <td>{seg.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
