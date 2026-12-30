import type { CSSProperties, ReactNode } from 'react'

export function Monogram({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="monogram">
      <rect x="0.5" y="0.5" width="31" height="31" stroke="currentColor" strokeOpacity="0.5" />
      <path d="M5 25V7l6 9 6-9v18" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M17 25V7m0 9 7-6m-7 6 7 9" stroke="#FFC66D" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="5" cy="7" r="2" fill="#FFC66D" />
    </svg>
  )
}

const GLYPHS: Record<string, { body: ReactNode; label: string }> = {
  listing: {
    label: 'Listing glyph: address gutter, bytes, and disassembly rows',
    body: (
      <g>
        <text x="6" y="15" className="glyph-text" fontSize="7">401000</text>
        <text x="34" y="15" className="glyph-text" fontSize="7">31 C0</text>
        <text x="58" y="15" className="glyph-text" fontSize="7">xor</text>
        <text x="6" y="26" className="glyph-text is-accent" fontSize="7">401004</text>
        <text x="34" y="26" className="glyph-text is-accent" fontSize="7">74 05</text>
        <text x="58" y="26" className="glyph-text is-accent" fontSize="7">je</text>
      </g>
    ),
  },
  memory: {
    label: 'Memory glyph: stacked cells with a protected boundary',
    body: (
      <g>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={8 + i * 11} y={22 - i * 2} width="9" height="10" className={i === 2 ? 'glyph-fill' : 'glyph-stroke'} />
        ))}
        <path d="M6 28h36" className="glyph-stroke" />
        <path d="M6 8l36 4" className="glyph-stroke" strokeDasharray="2 2" />
      </g>
    ),
  },
  boundary: {
    label: 'Trust boundary glyph: request arrow meets a policy wall',
    body: (
      <g>
        <path d="M6 17h16" className="glyph-stroke" />
        <path d="M19 13l4 4-4 4" className="glyph-stroke" />
        <path d="M27 6v22" className="glyph-stroke is-accent" strokeWidth="2" />
        <path d="M32 17h10" className="glyph-stroke" strokeDasharray="2 2" />
      </g>
    ),
  },
  coverage: {
    label: 'Coverage glyph: deterministic map with covered cells',
    body: (
      <g>
        {[0, 1, 2, 3].map((r) =>
          [0, 1, 2, 3, 4].map((c) => (
            <rect
              key={`${r}-${c}`}
              x={7 + c * 6}
              y={7 + r * 6}
              width="4.5"
              height="4.5"
              className={(r === 1 && c < 4) || (r === 2 && c === 2) ? 'glyph-fill' : 'glyph-stroke'}
            />
          )),
        )}
      </g>
    ),
  },
  entropy: {
    label: 'Entropy glyph: histogram bars that prove little alone',
    body: (
      <g>
        {[10, 16, 9, 22, 13, 18, 8].map((h, i) => (
          <rect key={i} x={8 + i * 6} y={28 - h} width="4" height={h} className={i === 3 ? 'glyph-fill' : 'glyph-stroke'} />
        ))}
        <path d="M6 29h38" className="glyph-stroke" />
      </g>
    ),
  },
  lanes: {
    label: 'Timeline glyph: three lanes on a shared ruler',
    body: (
      <g>
        <path d="M6 10h38M6 20h38M6 30h38" className="glyph-stroke" />
        <circle cx="14" cy="10" r="2.5" className="glyph-fill" />
        <circle cx="25" cy="20" r="2.5" className="glyph-fill" />
        <rect x="31" y="26" width="7" height="8" className="glyph-stroke is-accent" />
      </g>
    ),
  },
  'evidence-graph': {
    label: 'Evidence graph glyph: observed and inferred edges',
    body: (
      <g>
        <path d="M11 24L23 12M23 12l14 4M11 24l18 8M23 12L10 10" className="glyph-stroke" />
        <path d="M29 16l8 10" className="glyph-stroke is-accent" strokeDasharray="3 2" />
        <circle cx="11" cy="24" r="3" className="glyph-fill" />
        <circle cx="23" cy="12" r="3" className="glyph-fill" />
        <circle cx="29" cy="16" r="3" className="glyph-stroke" />
        <circle cx="37" cy="26" r="3" className="glyph-stroke" />
      </g>
    ),
  },
  board: {
    label: 'Board glyph: chip with traces to a pin header',
    body: (
      <g>
        <rect x="7" y="10" width="14" height="14" className="glyph-stroke" />
        <path d="M21 14h10v10h8M21 20h14v6h4M21 24h6" className="glyph-stroke" />
        <circle cx="40" cy="24" r="2.5" className="glyph-fill" />
        <path d="M10 32h8m10 0h10" className="glyph-stroke" strokeDasharray="2 2" />
      </g>
    ),
  },
  layers: {
    label: 'Layer stack glyph: three permission decks',
    body: (
      <g>
        <path d="M24 7l16 7-16 7-16-7z" className="glyph-stroke" />
        <path d="M8 21l16 7 16-7" className="glyph-stroke" />
        <path d="M8 28l16 7 16-7" className="glyph-stroke is-accent" />
      </g>
    ),
  },
  'agent-loop': {
    label: 'Agent loop glyph: request, tool call denied, local answer',
    body: (
      <g>
        <circle cx="24" cy="18" r="10" className="glyph-stroke" />
        <path d="M24 8v10l7 4" className="glyph-stroke" />
        <path d="M35 12l5-2M6 32h16" className="glyph-stroke" />
        <path d="M34 30l6 6m0-6l-6 6" className="glyph-stroke is-accent" strokeWidth="2" />
      </g>
    ),
  },
  braces: {
    label: 'Language glyph: braces around a pipeline',
    body: (
      <g>
        <text x="7" y="24" className="glyph-text" fontSize="16">{'{'}</text>
        <path d="M19 15h10M19 21h14M19 27h8" className="glyph-stroke" />
        <text x="33" y="24" className="glyph-text is-accent" fontSize="16">{'}'}</text>
      </g>
    ),
  },
  zine: {
    label: 'Zine glyph: folded issue with page numbers',
    body: (
      <g>
        <rect x="9" y="7" width="18" height="26" className="glyph-stroke" />
        <rect x="27" y="11" width="11" height="22" className="glyph-stroke is-accent" />
        <path d="M13 13h10M13 17h10M13 21h7M31 17h3M31 21h3M31 25h3" className="glyph-stroke" />
      </g>
    ),
  },
}

export function TopicGlyph({ id, size = 48 }: { id: string; size?: number }) {
  const glyph = GLYPHS[id] ?? GLYPHS.listing
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 40"
      role="img"
      aria-label={glyph.label}
      className="topic-glyph"
      style={{ '--glyph-size': `${size}px` } as CSSProperties}
    >
      {glyph.body}
    </svg>
  )
}

export function LabGlyph({ id, size = 40 }: { id: string; size?: number }) {
  const map: Record<string, string> = {
    'mak-01': 'listing',
    'mak-02': 'lanes',
    'evidence-clock': 'evidence-graph',
    'bus-microscope': 'board',
    'agent-boundary': 'agent-loop',
  }
  return <TopicGlyph id={map[id] ?? 'listing'} size={size} />
}
