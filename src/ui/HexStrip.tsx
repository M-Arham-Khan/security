import type { InputPreset } from '../content/types'
import { asciiForByte, fixtureBytes, formatOffset, hexBytes, instructionAtVa, instructionForByte } from '../domain/trace'
import type { TraceView } from '../state/selectors'

export type HexStripProps = {
  trace: TraceView
  hoverVa: number | null
  onHoverOffset: (offset: number | null) => void
  onSelectByte: (offset: number) => void
  onStep: (step: number, opts?: { replace?: boolean }) => void
  onInput: (input: InputPreset) => void
}

export function HexStrip({ trace, hoverVa, onHoverOffset, onSelectByte, onStep, onInput }: HexStripProps) {
  const bytes = fixtureBytes()
  const rows = [bytes.slice(0, 8), bytes.slice(8, 12)]
  const maxStep = trace.trace.steps.length - 1
  const currentStep = trace.trace.steps[trace.step]
  const selectedInstr = instructionAtVa(trace.va)
  const hoverInstr = hoverVa !== null ? instructionAtVa(hoverVa) : undefined

  return (
    <div className="strip" role="group" aria-label="Trace controls and fixture hex view">
      <div className="strip__controls">
        <div className="seg" role="group" aria-label="Trace preset">
          {([0, 7] as InputPreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              className={`seg__btn${trace.input === preset ? ' is-active' : ''}`}
              aria-pressed={trace.input === preset}
              onClick={() => onInput(preset)}
            >
              EDI={preset}
            </button>
          ))}
        </div>

        <div className="stepctl">
          <button
            type="button"
            className="stepctl__btn"
            onClick={() => onStep(trace.step - 1)}
            disabled={trace.step <= 0}
            aria-label="Previous trace step"
          >
            ‹ Prev
          </button>
          <div className="stepctl__mid">
            <label className="visually-hidden" htmlFor="step-range">
              Trace step cursor
            </label>
            <input
              id="step-range"
              className="stepctl__range"
              type="range"
              min={0}
              max={maxStep}
              step={1}
              value={trace.step}
              onChange={(e) => onStep(Number(e.target.value), { replace: true })}
            />
            <span className="stepctl__label mono" aria-hidden="true">
              step {trace.step}/{maxStep} · {currentStep?.title ?? ''}
            </span>
          </div>
          <button
            type="button"
            className="stepctl__btn"
            onClick={() => onStep(trace.step + 1)}
            disabled={trace.step >= maxStep}
            aria-label="Next trace step"
          >
            Next ›
          </button>
        </div>

        <p className="strip__result mono">
          return <strong>{trace.trace.returnValue === null ? '—' : trace.trace.returnValue}</strong>
          <span className="strip__path">path: {trace.trace.path.map((va) => `0x${va.toString(16).toUpperCase().slice(-4)}`).join(' → ')}</span>
        </p>
      </div>

      <div className="hex" role="group" aria-label="Hex view. Twelve fixture bytes. Select a byte to select its instruction.">
        <div className="hex__row hex__head" aria-hidden="true">
          <span className="hex__off">file off</span>
          <span className="hex__bytes">00 01 02 03 04 05 06 07</span>
          <span className="hex__ascii">ASCII</span>
        </div>
        {rows.map((row, r) => (
          <div className="hex__row" key={r}>
            <span className="hex__off mono">{formatOffset(r * 8)}</span>
            <span className="hex__bytes">
              {row.map((byte, i) => {
                const offset = r * 8 + i
                const instr = instructionForByte(offset)
                const selectedByte = trace.byte === offset
                const ownsSelected = instr?.va === selectedInstr?.va
                const hovered = Boolean(hoverInstr && instr?.va === hoverInstr.va)
                const cls = ['hex__byte', 'mono', selectedByte ? 'is-byte' : '', ownsSelected ? 'is-instr' : '', hovered ? 'is-hover' : '']
                  .filter(Boolean)
                  .join(' ')
                return (
                  <button
                    key={offset}
                    type="button"
                    className={cls}
                    aria-pressed={selectedByte}
                    aria-label={`Byte offset ${formatOffset(offset)}, value 0x${byte.toString(16).toUpperCase().padStart(2, '0')}. Instruction ${instr?.asm ?? 'none'}${selectedByte ? '. Selected byte.' : ''}`}
                    onMouseEnter={() => onHoverOffset(offset)}
                    onMouseLeave={() => onHoverOffset(null)}
                    onFocus={() => onHoverOffset(offset)}
                    onBlur={() => onHoverOffset(null)}
                    onClick={() => onSelectByte(offset)}
                  >
                    {byte.toString(16).toUpperCase().padStart(2, '0')}
                  </button>
                )
              })}
              {row.length < 8 && [0, 1, 2, 3].slice(row.length - 4).map((i) => <span key={`pad-${i}`} className="hex__pad" aria-hidden="true" />)}
            </span>
            <span className="hex__ascii mono" aria-hidden="true">
              {row.map((byte) => asciiForByte(byte)).join('')}
            </span>
          </div>
        ))}
        <p className="hex__note">
          Selected: <strong className="mono">0x{trace.va.toString(16).toUpperCase()}</strong>{' '}
          <span className="mono">{hexBytes(selectedInstr?.bytes ?? [])}</span> {selectedInstr?.asm}
          {trace.byte !== null && <span> · byte at {formatOffset(trace.byte)} = <span className="mono">0x{bytes[trace.byte]?.toString(16).toUpperCase().padStart(2, '0')}</span></span>}
        </p>
      </div>
    </div>
  )
}
