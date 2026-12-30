import { useState } from 'react'
import { MAK01, MAK01_EDGES, MAK01_INSTRUCTIONS } from '../content/fixtures'
import { PAPERS } from '../content/papers'
import { PROFILE } from '../content/profile'
import { LAB_ROUTES } from '../content/labIndex'
import { asciiForByte, blockById, fixtureBytes, formatOffset, formatVa, hexBytes, instructionAtVa } from '../domain/trace'
import type { TraceView } from '../state/selectors'
import type { AppApi } from '../state/useApp'
import { LabGlyph } from './Glyph'
import { NavA } from './Nav'

export function selectVaInTrace(app: AppApi, trace: TraceView, va: number, keepByte: boolean) {
  const step = trace.trace.executedAt[va] ?? trace.step
  app.updateRoute(
    { va, input: trace.input, step, byte: keepByte ? (trace.byte ?? undefined) : undefined },
    { record: true },
  )
  app.setUi({ expanded: true })
}

export function selectByteInTrace(app: AppApi, trace: TraceView, offset: number) {
  const instr = MAK01_INSTRUCTIONS.find((i) => offset >= i.offset && offset < i.offset + i.bytes.length)
  if (!instr) return
  const step = trace.trace.executedAt[instr.va] ?? trace.step
  app.updateRoute({ va: instr.va, byte: offset, input: trace.input, step }, { record: true })
  app.setUi({ expanded: true })
}

export function TraceDetails({ app, trace, hoverVa }: { app: AppApi; trace: TraceView; hoverVa: number | null }) {
  const [decoded, setDecoded] = useState(false)
  const bytes = fixtureBytes()
  const steps = trace.trace.steps
  const selected = trace.instruction
  const hoverInstr = hoverVa !== null ? instructionAtVa(hoverVa) : undefined

  return (
    <div className="panels">
      <section className="panel" aria-labelledby="trace-path-title">
        <h2 id="trace-path-title" className="panel__title">
          Trace paths <span className="panel__count mono">EDI={trace.input} · {steps.length - 1} steps</span>
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption className="visually-hidden">Trace steps for EDI={trace.input}</caption>
            <thead>
              <tr>
                <th scope="col">Step</th>
                <th scope="col">Instruction</th>
                <th scope="col">EAX</th>
                <th scope="col">ZF</th>
                <th scope="col">Delta</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((s) => {
                const instr = s.executedVa !== null ? instructionAtVa(s.executedVa) : undefined
                return (
                  <tr key={s.index} className={s.index === trace.step ? 'is-current' : ''}>
                    <th scope="row" className="mono">
                      {s.index}
                      {s.index === trace.step && <span className="tag tag--amber">now</span>}
                    </th>
                    <td className="mono">{instr ? `${formatVa(instr.va)} ${instr.asm}` : 'entry state'}</td>
                    <td className="mono">{s.state.eax === null ? '?' : s.state.eax}</td>
                    <td className="mono">{s.state.flags.zf === null ? '?' : s.state.flags.zf}</td>
                    <td>{s.delta}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="panel__note">
          EDI=0 takes <span className="mono">je</span> at 0x401004 and returns 0. EDI=7 falls through, executes <span className="mono">mov eax, 1</span>, and returns 1. MOV preserves
          flags. The return destination is outside this model.
        </p>
      </section>

      <section className="panel" aria-labelledby="trace-listing-title">
        <h2 id="trace-listing-title" className="panel__title">
          Listing <span className="panel__count mono">12 bytes · inert fixture</span>
        </h2>
        <ul className="listing" aria-label="Instruction listing. Select a row to inspect it.">
          {MAK01_INSTRUCTIONS.map((instr) => {
            const block = blockById(instr.blockId)
            const isSelected = instr.va === selected.va
            const isHover = hoverInstr?.va === instr.va
            const skipped = trace.skippedBlockIds.includes(instr.blockId)
            return (
              <li key={instr.va}>
                <button
                  type="button"
                  className={`listing__row mono${isSelected ? ' is-selected' : ''}${isHover ? ' is-hover' : ''}${skipped ? ' is-skipped' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => selectVaInTrace(app, trace, instr.va, false)}
                >
                  <span className="listing__va">{formatVa(instr.va)}</span>
                  <span className="listing__off">{formatOffset(instr.offset)}</span>
                  <span className="listing__bytes">{hexBytes(instr.bytes).padEnd(14, ' ')}</span>
                  <span className="listing__asm">{instr.asm}</span>
                  <span className="listing__block mono">{block?.label}{skipped ? ' · skipped' : ''}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="panel__note">
          File-relative offsets are positions in this 12-byte specimen. Virtual addresses are labels in the model. There is no ELF file and nothing executes in your browser.
        </p>
      </section>

      <section className="panel" aria-labelledby="byte-map-title">
        <h2 id="byte-map-title" className="panel__title">
          Byte map <span className="panel__count mono">accessible equivalent of the hex strip</span>
        </h2>
        <div className="table-wrap">
          <table className="data-table data-table--compact">
            <caption className="visually-hidden">Every fixture byte mapped to its instruction</caption>
            <thead>
              <tr>
                <th scope="col">Offset</th>
                <th scope="col">Byte</th>
                <th scope="col">ASCII</th>
                <th scope="col">Instruction</th>
              </tr>
            </thead>
            <tbody>
              {bytes.map((byte, offset) => {
                const instr = instructionAtVa(instructionForOffset(offset) ?? 0)
                const selectedByte = trace.byte === offset
                return (
                  <tr key={offset} className={selectedByte ? 'is-current' : ''}>
                    <th scope="row" className="mono">
                      {formatOffset(offset)}
                    </th>
                    <td className="mono">0x{byte.toString(16).toUpperCase().padStart(2, '0')}</td>
                    <td className="mono">{asciiForByte(byte)}</td>
                    <td className="mono">
                      <button type="button" className="linklike mono" onClick={() => selectByteInTrace(app, trace, offset)}>
                        {instr ? `${formatVa(instr.va)} ${instr.asm}` : '—'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="panel-grid">
        <section className="panel" aria-labelledby="meaning-title">
          <h2 id="meaning-title" className="panel__title">
            Meaning
          </h2>
          <pre className="code-card">
            <code>{MAK01.pseudocode}</code>
          </pre>
          <p className="panel__note">The visible pseudocode is one line. The compiler may emit other sequences.</p>
          <p className="panel__note">
            For example, <span className="mono">test edi, edi</span> followed by <span className="mono">setne al</span> is branchless and two bytes shorter here. This fixture shows one
            valid lowering, not every compiler’s choice.
          </p>
        </section>

        <section className="panel" aria-labelledby="data-title">
          <h2 id="data-title" className="panel__title">
            Read-only data <span className="panel__count mono">{MAK01.data.section}</span>
          </h2>
          <p className="panel__note">Kept in a separate data section. These bytes are never mixed into the executable listing.</p>
          <div className="rodata mono" aria-label="Read-only data bytes 4D 41 4B">
            {MAK01.data.bytes.map((b, i) => (
              <span key={i} className="rodata__byte">
                <span>{b.toString(16).toUpperCase().padStart(2, '0')}</span>
                <small>{decoded ? asciiForByte(b) : '·'}</small>
              </span>
            ))}
          </div>
          {decoded ? (
            <p className="panel__note">
              Decoded: <strong className="mono">MAK</strong>.{' '}
              <button type="button" className="linklike" onClick={() => app.setUi({ colophonOpen: true })}>
                Open the colophon
              </button>
            </p>
          ) : (
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                setDecoded(true)
                app.setUi({ colophonOpen: true })
              }}
            >
              Decode .rodata
            </button>
          )}
        </section>
      </div>

      <section className="panel" aria-labelledby="verify-title">
        <h2 id="verify-title" className="panel__title">
          Verification and limits
        </h2>
        <ul className="bullets">
          <li>Clicks on 0x401004 select bytes 74 05. The zero case skips MOV and returns 0. The nonzero case runs MOV and returns 1.</li>
          <li>Unit tests check every byte-to-instruction mapping, both trace paths, both history directions, and the jump target 0x401006 + 5 = 0x40100B.</li>
          <li>The model stops at RET. The caller, stack, and return address are outside it. Only five flags are modelled.</li>
          <li>The fixture has no memory accesses, relocations, or undefined behaviour, and the site never executes its bytes.</li>
        </ul>
        <div className="panel__links">
          <button type="button" className="btn btn--small" onClick={() => selectVaInTrace(app, trace, 0x401004, false)}>
            Show the jump
          </button>
          <NavA to={{ name: 'papers', paperSlug: 'mak-01-branch-study' }} navigate={app.navigate} className="btn btn--small">
            Read Paper 01
          </NavA>
          <span className="panel__edges mono">edges: {MAK01_EDGES.map((e) => `${e.from}→${e.to} (${e.kind})`).join(' · ')}</span>
        </div>
      </section>
    </div>
  )
}

function instructionForOffset(offset: number): number | null {
  const found = MAK01_INSTRUCTIONS.find((i) => offset >= i.offset && offset < i.offset + i.bytes.length)
  return found ? found.va : null
}

export function OverviewPanels({ app }: { app: AppApi }) {
  const { navigate } = app
  return (
    <div className="panels">
      <section className="panel panel--feature" aria-labelledby="ov-feature">
        <div className="panel__head">
          <LabGlyph id="mak-01" size={44} />
          <div>
            <p className="kicker mono">FEATURED SPECIMEN</p>
            <h2 id="ov-feature" className="panel__title">
              One selection, six synchronized views
            </h2>
          </div>
        </div>
        <p className="panel__lead">
          Pick a byte in the hex strip. The instruction lights up, its block rises on the processor stage, an edge shows the next possible destination, the register panel updates at
          the trace step, and the inspector explains why. Start with the jump at <span className="mono">0x401004</span>, then compare <span className="mono">EDI=0</span> and{' '}
          <span className="mono">EDI=7</span>.
        </p>
        <div className="panel__links">
          <NavA to={{ name: 'mak01', va: 0x401004, input: 7, step: 3 }} navigate={navigate} className="btn btn--primary">
            Open MAK-01
          </NavA>
          <NavA to={{ name: 'mak02', team: 'purple', step: 4, revision: 'after' }} navigate={navigate} className="btn btn--secondary">
            Open MAK-02
          </NavA>
        </div>
      </section>

      <section className="panel" aria-labelledby="ov-writing">
        <h2 id="ov-writing" className="panel__title">
          Selected writing <span className="panel__count mono">{PAPERS.length} issues</span>
        </h2>
        <div className="card-grid">
          {PAPERS.map((p) => (
            <article key={p.slug} className="mini-card">
              <p className="kicker mono">ISSUE {p.number} · {p.readingMinutes} MIN</p>
              <h3>{p.title}</h3>
              <p>{p.subtitle}</p>
              <NavA to={{ name: 'papers', paperSlug: p.slug }} navigate={navigate} className="linklike">
                Read the lab note →
              </NavA>
            </article>
          ))}
        </div>
      </section>

      <section className="panel" aria-labelledby="ov-labs">
        <h2 id="ov-labs" className="panel__title">
          Lab bench <span className="panel__count mono">{LAB_ROUTES.length} labs</span>
        </h2>
        <ul className="lab-list">
          {LAB_ROUTES.map((lab) => (
            <li key={lab.id}>
              <NavA to={lab.route} navigate={navigate} className="lab-list__item">
                <LabGlyph id={lab.id} size={34} />
                <span>
                  <strong>{lab.title}</strong>
                  <small>{lab.tagline}</small>
                </span>
              </NavA>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel" aria-labelledby="ov-profile">
        <h2 id="ov-profile" className="panel__title">
          Profile
        </h2>
        <p className="panel__lead">{PROFILE.role}. {PROFILE.location}.</p>
        <div className="panel__links">
          <NavA to={{ name: 'about' }} navigate={navigate} className="btn btn--small">
            About and contact
          </NavA>
          <NavA to={{ name: 'work' }} navigate={navigate} className="btn btn--small">
            Work ledger
          </NavA>
          <NavA to={{ name: 'atlas' }} navigate={navigate} className="btn btn--small">
            Topic atlas
          </NavA>
        </div>
      </section>
    </div>
  )
}
