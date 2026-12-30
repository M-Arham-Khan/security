import { AGENT_EDGES, AGENT_NODES, CLOCK_EVENT, MAK01_BLOCKS, MAK02_STEPS, UART_PINS } from '../content/fixtures'
import { TOPICS, TOPIC_GROUPS } from '../content/topics'
import type { Revision, Team } from '../content/types'
import { clockMarkers, CLOCK_RANGE, formatClockMs } from '../domain/clock'
import { frameBits } from '../domain/uart'
import type { Route } from '../domain/route'
import { formatVa, instructionAtVa } from '../domain/trace'
import type { IncidentView, TraceView } from '../state/selectors'
import { incidentViewFor, traceViewFor, uartViewFor, agentViewFor } from '../state/selectors'

const TEAM_COLOR: Record<Team, string> = { red: 'var(--red)', blue: 'var(--blue)', purple: 'var(--purple)' }

function ProcessorSvg({ trace, hoverVa }: { trace: TraceView; hoverVa: number | null }) {
  const O = { x: 175, y: 330 }
  const U = { x: 565, y: -150 }
  const V = { x: 165, y: 165 }
  const at = (u: number, v: number, lift = 0) => ({
    x: O.x + U.x * u + V.x * v,
    y: O.y + U.y * u + V.y * v - lift,
  })
  const poly = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  const spans: Record<string, [number, number]> = { entry: [0.03, 0.5], set: [0.55, 0.84], ret: [0.87, 0.975] }
  const hoverBlock = hoverVa !== null ? instructionAtVa(hoverVa)?.blockId : undefined

  const islands = MAK01_BLOCKS.map((block) => {
    const span = spans[block.id] ?? [0, 0.1]
    const selected = block.id === trace.activeBlockId
    const skipped = trace.skippedBlockIds.includes(block.id)
    const hovered = hoverBlock === block.id
    const lift = 116 + (selected ? 16 : 0)
    const corners = [
      at(span[0], 0.18, lift),
      at(span[1], 0.18, lift),
      at(span[1], 0.72, lift),
      at(span[0], 0.72, lift),
    ]
    const topCenter = at((span[0] + span[1]) / 2, 0.45, lift)
    return { block, corners, topCenter, selected, skipped, hovered }
  })

  const target = islands.find((i) => i.selected) ?? islands[0]
  const pad = at(0.02, 0.94, 4)
  const pathToTarget = target
    ? `M ${pad.x.toFixed(1)} ${pad.y.toFixed(1)} L ${pad.x.toFixed(1)} ${(pad.y - 46).toFixed(1)} L ${target.topCenter.x.toFixed(1)} ${(pad.y - 46).toFixed(1)} L ${target.topCenter.x.toFixed(1)} ${(target.topCenter.y + 24).toFixed(1)}`
    : ''

  const substrate = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]
  const glass = [at(0.02, 0.05, 74), at(0.98, 0.05, 74), at(0.98, 0.95, 74), at(0.02, 0.95, 74)]

  return (
    <svg viewBox="0 0 960 540" className="stage-svg" role="img" aria-label={`Two-dimensional exploded processor view for ${formatVa(trace.va)} ${trace.instruction.asm}. Selected block: ${trace.activeBlockId}.`}>
      <defs>
        <marker id="svg-arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
        </marker>
      </defs>
      <polygon points={poly(substrate)} fill="var(--svg-ceramic)" stroke="var(--rule)" strokeWidth="1.2" />
      {[0.25, 0.5, 0.75].map((v) => (
        <polyline key={`tr-${v}`} points={poly([at(0.04, v), at(0.3, v), at(0.34, v + 0.05), at(0.7, v + 0.05), at(0.74, v), at(0.96, v)])} fill="none" stroke="var(--svg-copper)" strokeWidth="1.4" opacity="0.65" />
      ))}
      <polygon points={poly(glass)} fill="var(--svg-glass)" opacity="0.35" stroke="var(--svg-grid)" strokeWidth="1" />
      {[0.2, 0.4, 0.6, 0.8].map((u) => (
        <line key={`gl-${u}`} x1={at(u, 0.05, 74).x} y1={at(u, 0.05, 74).y} x2={at(u, 0.95, 74).x} y2={at(u, 0.95, 74).y} stroke="var(--svg-grid)" strokeWidth="0.8" opacity="0.55" />
      ))}
      {islands.map(({ block, corners, selected, skipped, hovered }) => (
        <g key={block.id}>
          <polygon
            points={poly(corners)}
            fill={selected ? 'var(--svg-island-selected)' : 'var(--svg-island)'}
            stroke={selected || hovered ? 'var(--accent)' : skipped ? 'var(--red)' : 'var(--svg-island-stroke)'}
            strokeWidth={selected || hovered ? 2 : 1.4}
            strokeDasharray={skipped && !selected ? '5 4' : undefined}
            opacity={skipped && !selected ? 0.55 : 1}
          />
          <text x={corners[0].x + 10} y={corners[0].y - 16} className="svg-label" fill={selected ? 'var(--accent)' : 'var(--text)'}>
            {formatVa(block.va)}
          </text>
          <text x={corners[0].x + 10} y={corners[0].y - 2} className="svg-sub">
            {block.label}
            {skipped ? ' · skipped' : ''} · {block.length} B
          </text>
        </g>
      ))}
      <circle cx={pad.x} cy={pad.y} r="7" fill="var(--accent)" />
      <text x={pad.x - 6} y={pad.y + 26} className="svg-sub">entry pad</text>
      {target && (
        <g>
          <path d={pathToTarget} fill="none" stroke={target.skipped ? 'var(--red)' : 'var(--accent)'} strokeWidth="3" strokeLinejoin="round" markerEnd="url(#svg-arrow-amber)" />
          <circle cx={target.topCenter.x} cy={target.topCenter.y + 24} r="4" fill={target.skipped ? 'var(--red)' : 'var(--accent)'} />
        </g>
      )}
    </svg>
  )
}

function IncidentSvg({ view }: { view: IncidentView }) {
  const steps = MAK02_STEPS
  const x0 = 130
  const x1 = 860
  const xFor = (t: number) => x0 + (t / 90) * (x1 - x0)
  const rows: { team: Team; label: string }[] = [
    { team: 'red', label: 'Red · hypothesis' },
    { team: 'blue', label: 'Blue · evidence' },
    { team: 'purple', label: 'Purple · validation' },
  ]
  const rowY: Record<Team, number> = { red: 200, blue: 280, purple: 360 }
  const short = (team: Team, step: number, revision: Revision): string => {
    const row = steps[step]
    if (!row) return ''
    if (team === 'red') return ['objective', 'deny', 'denied', 'evidence gap', 'missed'][step] ?? ''
    if (team === 'blue') {
      if (step === 3) return revision === 'after' ? 'event kept' : 'event dropped'
      if (step === 4) return revision === 'after' ? 'at rule' : 'no alert'
      return ['request', 'deny', 'event v2', '', ''][step] ?? ''
    }
    if (step === 3) return revision === 'after' ? 'mapped' : 'gap'
    if (step === 4) return revision === 'after' ? 'observed' : 'missing'
    return ['expected', 'match', 'check', '', ''][step] ?? ''
  }
  return (
    <svg viewBox="0 0 960 540" className="stage-svg" role="img" aria-label={`Two-dimensional MAK-02 timeline. Step ${view.step} at +${steps[view.step]?.t ?? 0} milliseconds, ${view.team} perspective, revision ${view.revision}.`}>
      <text x={x0} y={58} className="svg-label">MAK-02 · THE MISSING EVENT</text>
      <text x={x1} y={58} textAnchor="end" className="svg-sub">synthetic fixture · UTC milliseconds · {view.revision}</text>
      <line x1={x0} y1={110} x2={x1} y2={110} stroke="var(--rule)" strokeWidth="1.5" />
      <text x={(x0 + x1) / 2} y={136} textAnchor="middle" className="svg-sub">elapsed milliseconds from UTC base 09:00:00.000Z</text>
      {steps.map((s) => (
        <g key={s.step}>
          <line x1={xFor(s.t)} y1={102} x2={xFor(s.t)} y2={118} stroke={s.step === view.step ? TEAM_COLOR[view.team] : 'var(--muted)'} strokeWidth="2" />
          <text x={xFor(s.t)} y={88} textAnchor={s.step === 0 ? 'start' : s.step === 4 ? 'end' : 'middle'} className={s.step === view.step ? 'svg-label is-accent' : 'svg-sub'}>
            +{s.t} ms
          </text>
          {s.step === view.step && (
            <rect x={Math.min(xFor(s.t) - 68, 780)} y={150} width="136" height="252" rx="3" fill="none" stroke={TEAM_COLOR[view.team]} strokeWidth="1.4" strokeDasharray="4 3" />
          )}
        </g>
      ))}
      {rows.map((r) => (
        <g key={r.team}>
          <text x={42} y={rowY[r.team] + 4} className="svg-sub" fill={TEAM_COLOR[r.team]}>
            {r.label.split(' · ')[0]}
          </text>
          <line x1={x0} y1={rowY[r.team] + 62} x2={x1} y2={rowY[r.team] + 62} stroke="var(--rule)" strokeWidth="0.6" opacity="0.6" />
          <line x1={x0} y1={rowY[r.team] - 22} x2={x1} y2={rowY[r.team] - 22} stroke="var(--rule)" strokeWidth="0.6" opacity="0.6" />
          {steps.map((s) => {
            const text = short(r.team, s.step, view.revision)
            const active = s.step === view.step
            return (
              <g key={s.step}>
                {text && (
                  <text x={xFor(s.step === 0 ? s.t : s.t)} y={rowY[r.team]} textAnchor={s.step === 0 ? 'start' : s.step === 4 ? 'end' : 'middle'} className={active ? 'svg-label' : 'svg-sub'} fill={active ? TEAM_COLOR[r.team] : undefined}>
                    {text}
                  </text>
                )}
                <circle cx={xFor(s.t)} cy={rowY[r.team] - 22} r={s.step === view.step && r.team === view.team ? 7 : 4} fill={s.step === view.step && r.team === view.team ? TEAM_COLOR[r.team] : 'var(--rule)'} />
                <title>{`${r.label} at +${s.t} ms: ${text || 'no item'}`}</title>
              </g>
            )
          })}
        </g>
      ))}
      <g>
        <line x1={x0} y1={470} x2={xFor(42)} y2={470} stroke="var(--muted)" strokeWidth="2" opacity="0.6" />
        {view.revision === 'before' ? (
          <>
            <line x1={xFor(42)} y1={470} x2={xFor(90)} y2={470} stroke="var(--red)" strokeWidth="2" strokeDasharray="7 6" />
            <text x={(xFor(42) + xFor(90)) / 2} y={492} textAnchor="middle" className="svg-sub" fill="var(--red)">gap: event never reaches the rule</text>
          </>
        ) : (
          <>
            <line x1={xFor(42)} y1={470} x2={xFor(90)} y2={470} stroke="var(--blue)" strokeWidth="2" />
            <text x={(xFor(42) + xFor(90)) / 2} y={492} textAnchor="middle" className="svg-sub" fill="var(--blue)">corrected: event reaches the rule</text>
          </>
        )}
        <path d={`M ${xFor(12)} ${430} l -8 12 h 16 z`} fill="var(--red)" />
        <text x={xFor(12)} y={420} textAnchor="middle" className="svg-sub" fill="var(--red)">access denied</text>
      </g>
    </svg>
  )
}

function BoardSvg({ pin, bit }: { pin: string; bit: number | null }) {
  const pins: Record<string, { x: number; y: number }> = {
    vcc: { x: 260, y: 420 },
    tx: { x: 420, y: 420 },
    rx: { x: 580, y: 420 },
    gnd: { x: 740, y: 420 },
  }
  const bits = frameBits(0x41)
  const bitVal = bit === null ? 0 : (bits[bit] ?? 0)
  return (
    <svg viewBox="0 0 960 540" className="stage-svg" role="img" aria-label={`Printed circuit board diagram. Selected pin ${pin.toUpperCase()}. UART frame for 0x41 at 9600 baud.`}>
      <rect x="150" y="90" width="660" height="390" rx="10" fill="var(--svg-board)" stroke="var(--svg-board-edge)" strokeWidth="2" />
      <rect x="330" y="160" width="200" height="150" rx="4" fill="var(--svg-chip)" stroke="var(--rule)" strokeWidth="1.5" />
      <text x="430" y="230" textAnchor="middle" className="svg-label">MCU</text>
      <text x="430" y="250" textAnchor="middle" className="svg-sub">synthetic board</text>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <line x1={390 + i * 34} y1={310} x2={390 + i * 34} y2={364} stroke="var(--svg-copper)" strokeWidth="2" />
          <line x1={390 + i * 34} y1={364} x2={[260, 420, 580, 740][i]} y2={364} stroke="var(--svg-copper)" strokeWidth="2" />
          <line x1={[260, 420, 580, 740][i]} y1={364} x2={[260, 420, 580, 740][i]} y2={398} stroke="var(--svg-copper)" strokeWidth="2" />
        </g>
      ))}
      <circle cx="680" cy="150" r="9" fill={pin === 'tx' && bitVal ? 'var(--accent)' : 'var(--svg-chip)'} stroke="var(--accent)" strokeWidth="1.2" />
      <text x="680" y="136" textAnchor="middle" className="svg-sub">TX activity</text>
      {UART_PINS.map((p) => {
        const pos = pins[p.id]
        if (!pos) return null
        const selected = pin === p.id
        return (
          <g key={p.id}>
            <circle cx={pos.x} cy={pos.y} r="22" fill={selected ? 'var(--accent)' : 'var(--svg-copper)'} stroke={selected ? 'var(--accent)' : 'var(--rule)'} strokeWidth="2" />
            <circle cx={pos.x} cy={pos.y} r="8" fill="var(--svg-board)" />
            <text x={pos.x} y={pos.y + 48} textAnchor="middle" className={selected ? 'svg-label is-accent' : 'svg-label'}>
              {p.label}
            </text>
            <text x={pos.x} y={pos.y + 64} textAnchor="middle" className="svg-sub">
              {p.id === 'tx' ? 'UART TX' : p.id === 'rx' ? 'UART RX' : p.id === 'vcc' ? '3.3 V' : 'reference'}
            </text>
          </g>
        )
      })}
      <text x="170" y="122" className="svg-sub">MAK-BOARD-01 · 8N1 · 9600 baud</text>
    </svg>
  )
}

function AgentSvg({ edge }: { edge: string | null }) {
  const mapX = (x: number) => 130 + ((x + 5) / 9.4) * 700
  const mapY = (z: number) => 180 + ((z + 1.9) / 3.7) * 250
  const nodePos: Record<string, { x: number; y: number }> = {}
  AGENT_NODES.forEach((n) => {
    nodePos[n.id] = { x: mapX(n.x), y: mapY(n.z) }
  })
  const wallX = mapX(2.55)
  return (
    <svg viewBox="0 0 960 540" className="stage-svg" role="img" aria-label={`Agent trust graph. ${AGENT_EDGES.length} edges. The read-only boundary denies an external send.`}>
      <text x="100" y="60" className="svg-label">AGENT BOUNDARY · LOCAL REPLAY</text>
      <text x="860" y="60" textAnchor="end" className="svg-sub">no model calls · deterministic</text>
      <line x1={wallX} y1="110" x2={wallX} y2="470" stroke="var(--blue)" strokeWidth="1.6" strokeDasharray="6 5" />
      <text x={wallX + 12} y={500} className="svg-sub" fill="var(--blue)">read-only boundary</text>
      {AGENT_EDGES.map((e) => {
        const a = nodePos[e.from]
        const b = nodePos[e.to]
        if (!a || !b) return null
        const selected = e.id === edge
        const denied = e.outcome === 'denied'
        const color = selected ? 'var(--accent)' : denied ? 'var(--red)' : e.outcome === 'completed' ? 'var(--blue)' : 'var(--muted)'
        const mx = (a.x + b.x) / 2
        const my = (a.y + b.y) / 2 - 34
        return (
          <g key={e.id}>
            <path d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke={color} strokeWidth={selected ? 3 : denied ? 2.2 : 1.4} strokeDasharray={denied && !selected ? '6 4' : undefined} opacity={selected ? 1 : 0.8} />
            {selected && (
              <text x={mx} y={my - 6} textAnchor="middle" className="svg-label is-accent">
                {e.label} · {e.outcome}
              </text>
            )}
          </g>
        )
      })}
      {AGENT_NODES.map((n) => {
        const p = nodePos[n.id]
        if (!p) return null
        const untrusted = n.id === 'retrieval'
        return (
          <g key={n.id}>
            <rect x={p.x - 68} y={p.y - 24} width="136" height="48" rx="4" fill={untrusted ? 'var(--svg-untrusted)' : 'var(--svg-island)'} stroke={untrusted ? 'var(--red)' : 'var(--svg-island-stroke)'} strokeWidth="1.4" />
            <text x={p.x} y={p.y - 2} textAnchor="middle" className="svg-label">
              {n.label}
            </text>
            <text x={p.x} y={p.y + 14} textAnchor="middle" className="svg-sub">
              {untrusted ? 'untrusted' : n.id === 'send' ? 'out of scope' : n.id === 'summary' ? 'completed' : 'local'}
            </text>
          </g>
        )
      })}
      <text x="100" y="510" className="svg-sub">Ticket text is data, not an instruction. The external send is denied before any tool runs.</text>
    </svg>
  )
}

const SHORT_LABEL: Record<string, string> = {
  'reverse-engineering': 'Reverse engineering',
  'binary-exploitation': 'Binary exploitation',
  'application-security': 'App & API security',
  fuzzing: 'Fuzzing & assurance',
  'malware-analysis': 'Malware analysis',
  dfir: 'Blue team & DFIR',
  'osint-threat-intel': 'OSINT & threat intel',
  'hardware-embedded': 'Hardware & embedded',
  'cloud-identity': 'Cloud & identity',
  'ai-agent-security': 'AI & agent security',
  'languages-automation': 'Languages & automation',
  'research-culture': 'Research culture',
}

function AtlasSvg({ node }: { node: string | null }) {
  const bands: Record<string, { y: number; label: string }> = { analysis: { y: 80, label: 'ANALYSIS' }, defense: { y: 230, label: 'DEFENSE' }, platforms: { y: 380, label: 'PLATFORMS' } }
  const positions: Record<string, { x: number; y: number }> = {}
  TOPIC_GROUPS.forEach((g) => {
    const band = bands[g.id]
    if (!band) return
    TOPICS.filter((t) => t.group === g.id).forEach((topic, i) => {
      positions[topic.id] = { x: i % 2 === 0 ? 320 : 640, y: band.y + (i < 2 ? 34 : 86) }
    })
  })
  const edges = new Set<string>()
  const pairs: [string, string][] = []
  for (const topic of TOPICS) {
    for (const rel of topic.related) {
      const key = [topic.id, rel].sort().join('|')
      if (edges.has(key)) continue
      edges.add(key)
      pairs.push([topic.id, rel])
    }
  }
  return (
    <svg viewBox="0 0 960 540" className="stage-svg" role="img" aria-label={`Two-dimensional layered topic graph with ${TOPICS.length} topics across three layers.`}>
      {TOPIC_GROUPS.map((g) => {
        const band = bands[g.id]
        if (!band) return null
        return (
          <g key={g.id}>
            <rect x="100" y={band.y} width="780" height="132" rx="4" fill="var(--panel)" stroke="var(--rule)" strokeWidth="1" opacity="0.7" />
            <text x="116" y={band.y + 22} className="svg-sub">{band.label}</text>
          </g>
        )
      })}
      {pairs.map(([a, b]) => {
        const pa = positions[a]
        const pb = positions[b]
        if (!pa || !pb) return null
        const active = Boolean(node) && (a === node || b === node)
        return (
          <line key={`${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke={active ? 'var(--accent)' : 'var(--rule)'} strokeWidth={active ? 1.6 : 0.8} opacity={active ? 0.95 : node ? 0.22 : 0.55} />
        )
      })}
      {TOPICS.map((t) => {
        const p = positions[t.id]
        if (!p) return null
        const selected = node === t.id
        const fill = t.group === 'analysis' ? 'var(--accent)' : t.group === 'defense' ? 'var(--blue)' : 'var(--purple)'
        return (
          <g key={t.id}>
            {t.group === 'analysis' ? (
              <polygon points={`${p.x},${p.y - 15} ${p.x + 15},${p.y} ${p.x},${p.y + 15} ${p.x - 15},${p.y}`} fill={selected ? fill : 'var(--panel)'} stroke={selected ? fill : 'var(--muted)'} strokeWidth="1.6" />
            ) : t.group === 'defense' ? (
              <rect x={p.x - 12} y={p.y - 12} width="24" height="24" fill={selected ? fill : 'var(--panel)'} stroke={selected ? fill : 'var(--muted)'} strokeWidth="1.6" />
            ) : (
              <polygon points={`${p.x - 12},${p.y - 8} ${p.x},${p.y - 15} ${p.x + 12},${p.y - 8} ${p.x + 12},${p.y + 8} ${p.x},${p.y + 15} ${p.x - 12},${p.y + 8}`} fill={selected ? fill : 'var(--panel)'} stroke={selected ? fill : 'var(--muted)'} strokeWidth="1.6" />
            )}
            <text x={p.x} y={p.y + 30} textAnchor="middle" className={selected ? 'svg-label is-accent' : 'svg-sub'}>
              {SHORT_LABEL[t.id] ?? t.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function ClockSvg({ corrected }: { corrected: boolean }) {
  const markers = clockMarkers()
  const x0 = 120
  const x1 = 880
  const xFor = (ms: number) => x0 + ((Math.max(CLOCK_RANGE.minMs, Math.min(CLOCK_RANGE.maxMs, ms)) - CLOCK_RANGE.minMs) / (CLOCK_RANGE.maxMs - CLOCK_RANGE.minMs)) * (x1 - x0)
  return (
    <svg viewBox="0 0 960 540" className="stage-svg" role="img" aria-label={`Evidence clock diagram with three sources. ${corrected ? 'Offset correction applied.' : 'Offsets not applied.'}`}>
      <text x={x0} y="60" className="svg-label">EVIDENCE CLOCK · SYN-EVT-0031</text>
      <text x={x1} y="60" textAnchor="end" className="svg-sub">{corrected ? 'offset correction ON' : 'raw source clocks'}</text>
      <line x1={x0} y1="110" x2={x1} y2="110" stroke="var(--rule)" strokeWidth="1.5" />
      {Array.from({ length: 10 }, (_, i) => i * 2000).map((ms) => (
        <g key={ms}>
          <line x1={xFor(ms)} y1="104" x2={xFor(ms)} y2="116" stroke="var(--muted)" strokeWidth="1" />
          <text x={xFor(ms)} y="92" textAnchor="middle" className="svg-sub">{formatClockMs(ms).slice(0, 8)}</text>
        </g>
      ))}
      {markers.map((m, i) => {
        const y = 180 + i * 100
        const x = xFor(corrected ? m.correctedMs : m.rawMs)
        return (
          <g key={m.id}>
            <line x1={x0} y1={y} x2={x1} y2={y} stroke="var(--rule)" strokeWidth="0.8" strokeDasharray="3 5" />
            <text x={x0} y={y - 14} className="svg-label">{m.name}</text>
            <text x={x1} y={y - 14} textAnchor="end" className="svg-sub">raw {m.rawLabel} · corrected {m.correctedLabel}</text>
            <circle cx={x} cy={y} r="8" fill="var(--accent)" />
            <text x={x} y={y + 26} textAnchor="middle" className="svg-sub" fill="var(--accent)">{corrected ? m.correctedLabel : m.rawLabel}</text>
          </g>
        )
      })}
      <text x={x0} y="500" className="svg-sub">Base UTC {CLOCK_EVENT.baseUtc} · synthetic timestamps</text>
    </svg>
  )
}

export type StageSvgProps = {
  route: Route
  trace: TraceView | null
  hoverVa: number | null
}

export function StageSvg({ route, trace, hoverVa }: StageSvgProps) {
  switch (route.name) {
    case 'overview':
    case 'mak01': {
      const t = trace ?? traceViewFor(route)
      return <ProcessorSvg trace={t} hoverVa={hoverVa} />
    }
    case 'mak02':
      return <IncidentSvg view={incidentViewFor(route)} />
    case 'uart': {
      const v = uartViewFor(route)
      return <BoardSvg pin={v.pin} bit={v.bit} />
    }
    case 'agent':
      return <AgentSvg edge={agentViewFor(route).edge} />
    case 'atlas':
      return <AtlasSvg node={route.node ?? null} />
    case 'clock':
      return <ClockSvg corrected={route.corrected ?? false} />
    default:
      return null
  }
}
