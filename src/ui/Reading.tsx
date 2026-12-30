import { useEffect, useMemo, useState, type ReactElement } from 'react'
import { LAB_ROUTES } from '../content/labIndex'
import { PAPERS, paperBySlug } from '../content/papers'
import { PROFILE } from '../content/profile'
import { REFERENCES } from '../content/references'
import { XREF_TERMS } from '../content/xrefs'
import { WORK_ENTRIES, WORK_FILTERS, WORK_NOTICE } from '../content/work'
import type { MdBlock, MdInline, WorkEntry } from '../content/types'
import { encodeRoute, parseHash } from '../domain/route'
import type { AppApi } from '../state/useApp'
import { absoluteUrl, copyText } from './clipboard'
import { LabGlyph, Monogram } from './Glyph'
import { ExternalA, NavA } from './Nav'

/* ───────────────────────────── Figures ───────────────────────────── */

function FigureMak01Cfg() {
  return (
    <svg viewBox="0 0 760 260" className="paper-figure" role="img" aria-label="Control flow graph of MAK-01 with three blocks and three edges.">
      <defs>
        <marker id="fig-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="currentColor" />
        </marker>
      </defs>
      <rect x="26" y="80" width="220" height="104" rx="6" className="fig-box" />
      <text x="42" y="102" className="fig-title">0x401000 · entry</text>
      <text x="42" y="124" className="fig-mono">31 C0        xor eax, eax</text>
      <text x="42" y="142" className="fig-mono">85 FF        test edi, edi</text>
      <text x="42" y="160" className="fig-mono is-accent">74 05        je 0x40100B</text>

      <rect x="330" y="20" width="190" height="62" rx="6" className="fig-box" />
      <text x="346" y="44" className="fig-title">0x401006 · set</text>
      <text x="346" y="64" className="fig-mono">B8 01 00 00 00  mov eax, 1</text>

      <rect x="560" y="130" width="170" height="62" rx="6" className="fig-box Fig-box--selected" />
      <text x="576" y="154" className="fig-title">0x40100B · ret</text>
      <text x="576" y="174" className="fig-mono">C3           ret</text>

      <path d="M 246 112 H 300 V 202 H 556" fill="none" stroke="currentColor" strokeWidth="2" markerEnd="url(#fig-arrow)" />
      <text x="312" y="224" className="fig-sub">JE taken · ZF=1 (EDI=0) · target = 0x401006 + 5</text>
      <path d="M 246 152 H 286 V 52 H 326" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="5 4" markerEnd="url(#fig-arrow)" />
      <text x="334" y="10" className="fig-sub">JE not taken · ZF=0 (EDI=7)</text>
      <path d="M 520 52 H 640 V 126" fill="none" stroke="currentColor" strokeWidth="1.4" markerEnd="url(#fig-arrow)" />
      <text x="534" y="78" className="fig-sub">fall-through</text>
    </svg>
  )
}

function FigureMak01Trace() {
  const rows = [
    { label: 'EDI=0', cells: ['xor eax, eax', 'test edi, edi · ZF=1', 'je → taken', 'mov skipped', 'ret 0'], returns: 'returns 0' },
    { label: 'EDI=7', cells: ['xor eax, eax', 'test edi, edi · ZF=0', 'je → not taken', 'mov eax, 1', 'ret 1'], returns: 'returns 1' },
  ]
  return (
    <svg viewBox="0 0 760 190" className="paper-figure" role="img" aria-label="Two trace paths for MAK-01, EDI=0 and EDI=7.">
      {rows.map((row, r) => (
        <g key={row.label} transform={`translate(0, ${r * 86})`}>
          <text x="12" y="34" className="fig-title">{row.label}</text>
          {row.cells.map((cell, i) => {
            const skipped = cell.includes('skipped')
            return (
              <g key={cell}>
                <rect x={78 + i * 132} y="10" width="120" height="40" rx="4" className={skipped ? 'fig-box fig-box--skipped' : i === 2 ? 'fig-box fig-box--selected' : 'fig-box'} />
                <text x={138 + i * 132} y="35" textAnchor="middle" className="fig-mono">{cell}</text>
                {i < row.cells.length - 1 && <path d={`M ${200 + i * 132} 30 h 8`} stroke="currentColor" strokeWidth="1.4" markerEnd="url(#fig-arrow)" />}
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}

function FigureMak02Timeline() {
  const steps = [
    { t: 0, label: '+0 ms', text: 'request' },
    { t: 12, label: '+12 ms', text: 'deny' },
    { t: 18, label: '+18 ms', text: 'emit v2' },
    { t: 42, label: '+42 ms', text: 'dropped' },
    { t: 90, label: '+90 ms', text: 'missing' },
  ]
  const xFor = (t: number) => 70 + (t / 90) * 620
  return (
    <svg viewBox="0 0 760 200" className="paper-figure" role="img" aria-label="Timeline of MAK-02: request at 0 milliseconds, denial at 12, emit at 18, dropped at 42, detection missing at 90.">
      <line x1="60" y1="80" x2="700" y2="80" stroke="currentColor" strokeWidth="1.4" />
      {steps.map((s) => (
        <g key={s.t}>
          <line x1={xFor(s.t)} y1="70" x2={xFor(s.t)} y2="90" stroke="currentColor" strokeWidth="2" />
          <circle cx={xFor(s.t)} cy="80" r="5" className={s.t === 42 ? 'fig-dot--red' : s.t === 90 ? 'fig-dot--red' : 'fig-dot'} />
          <text x={xFor(s.t)} y="58" textAnchor="middle" className="fig-mono">{s.label}</text>
          <text x={xFor(s.t)} y="112" textAnchor="middle" className="fig-sub">{s.text}</text>
        </g>
      ))}
      <line x1={xFor(18)} y1="140" x2={xFor(42)} y2="140" stroke="currentColor" strokeWidth="2" />
      <text x={(xFor(18) + xFor(42)) / 2} y="160" textAnchor="middle" className="fig-sub">event exists</text>
      <line x1={xFor(42)} y1="140" x2={xFor(90)} y2="140" stroke="currentColor" strokeWidth="2" strokeDasharray="7 6" />
      <text x={(xFor(42) + xFor(90)) / 2} y="160" textAnchor="middle" className="fig-sub">gap: rule never sees the event</text>
    </svg>
  )
}

function FigureMak02Mapping() {
  return (
    <svg viewBox="0 0 760 200" className="paper-figure" role="img" aria-label="Before the fix, principal.id is present and user_id is missing. After the fix, user_id is mapped from principal.id; the denial is identical.">
      <rect x="20" y="24" width="330" height="150" rx="6" className="fig-box" />
      <text x="38" y="50" className="fig-title">Before · schema v2 event</text>
      <text x="38" y="78" className="fig-mono">schema: 2</text>
      <text x="38" y="98" className="fig-mono is-accent">principal.id: svc.synthetic-harness</text>
      <text x="38" y="118" className="fig-mono fig-mono--warn">user_id: (absent)</text>
      <text x="38" y="150" className="fig-sub">collector drops · detection missing · access denied</text>

      <rect x="410" y="24" width="330" height="150" rx="6" className="fig-box" />
      <text x="428" y="50" className="fig-title">After · mapping applied</text>
      <text x="428" y="78" className="fig-mono">schema: 2 accepted</text>
      <text x="428" y="98" className="fig-mono is-accent">user_id ← principal.id</text>
      <text x="428" y="118" className="fig-mono">user_id: svc.synthetic-harness</text>
      <text x="428" y="150" className="fig-sub">collector keeps · detection observed · access denied</text>
    </svg>
  )
}

const FIGURES: Record<string, () => ReactElement> = {
  'mak01-cfg': FigureMak01Cfg,
  'mak01-trace': FigureMak01Trace,
  'mak02-timeline': FigureMak02Timeline,
  'mak02-mapping': FigureMak02Mapping,
}

/* ───────────────────────────── Paper reader ───────────────────────────── */

function Inline({ nodes }: { nodes: MdInline[] }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.kind) {
          case 'text':
            return <span key={i}>{n.text}</span>
          case 'code':
            return (
              <code key={i} className="inline-code">
                {n.text}
              </code>
            )
          case 'strong':
            return <strong key={i}>{n.text}</strong>
          case 'em':
            return <em key={i}>{n.text}</em>
          case 'link':
            return (
              <ExternalA key={i} href={n.href}>
                {n.text}
              </ExternalA>
            )
          case 'fn':
            return (
              <sup key={i} className="fn-ref" id={`fnref-${n.id}`} title={`See note ${n.id}`}>
                [{n.id}]
              </sup>
            )
        }
      })}
    </>
  )
}

function PaperBlock({ block }: { block: MdBlock }) {
  switch (block.kind) {
    case 'heading':
      return block.level === 2 ? (
        <h2 id={block.id} className="paper-h2">
          <span className="paper-h2__num mono">{block.number}</span> <Inline nodes={block.inlines} />
        </h2>
      ) : (
        <h3 id={block.id} className="paper-h3">
          <span className="paper-h3__num mono">{block.number}</span> <Inline nodes={block.inlines} />
        </h3>
      )
    case 'paragraph':
      return (
        <p className="paper-p">
          <Inline nodes={block.inlines} />
        </p>
      )
    case 'code':
      return (
        <pre className="paper-code" tabIndex={0} aria-label={`Code block, ${block.lang}`}>
          <code>{block.code}</code>
        </pre>
      )
    case 'list': {
      const items = block.items.map((item, i) => (
        <li key={i}>
          <Inline nodes={item} />
        </li>
      ))
      return block.ordered ? <ol className="paper-list">{items}</ol> : <ul className="paper-list">{items}</ul>
    }
    case 'quote':
      return (
        <blockquote className="paper-quote">
          <Inline nodes={block.inlines} />
        </blockquote>
      )
    case 'figure': {
      const Fig = FIGURES[block.figureId]
      return (
        <figure className="paper-fig">
          {Fig ? <Fig /> : null}
          <figcaption>
            <span className="mono">FIG · {block.figureId}</span> {block.caption}
          </figcaption>
        </figure>
      )
    }
  }
}

export function PaperReader({ app, slug }: { app: AppApi; slug: string }) {
  const paper = paperBySlug(slug)
  const route = app.state.route
  const [plain, setPlain] = useState(false)

  useEffect(() => {
    setPlain(false)
  }, [slug])

  useEffect(() => {
    if (route.section) {
      const el = document.getElementById(route.section)
      if (el) el.scrollIntoView({ block: 'start' })
    }
  }, [route.section, slug])

  if (!paper) {
    return <UnknownView app={app} />
  }

  const copySection = async (sectionId: string) => {
    const url = absoluteUrl(encodeRoute({ name: 'papers', paperSlug: paper.slug, section: sectionId }))
    const ok = await copyText(url)
    app.setUi({ notice: ok ? `Section link copied (${sectionId}).` : 'Copy failed. Copy the address bar URL instead.' })
    window.setTimeout(() => app.setUi({ notice: '' }), 4000)
  }

  const downloadText = () => {
    const blob = new Blob([`${paper.title}\n${paper.subtitle}\nIssue ${paper.number} · ${paper.date}\n\n${paper.plainText}\n`], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${paper.slug}.txt`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const footnoteIds = paper.blocks.some((b) => b.kind === 'paragraph' && b.inlines.some((n) => n.kind === 'fn'))

  return (
    <article className="paper" aria-labelledby="paper-title">
      <NavA to={{ name: 'papers' }} navigate={app.navigate} className="paper__back mono">
        ← Journal index
      </NavA>
      <header className="paper-masthead">
        <div className="paper-masthead__row mono">
          <span>ISSUE {paper.number}</span>
          <span>SITE DEMONSTRATION · ORIGINAL LAB NOTE</span>
        </div>
        <h1 id="paper-title" className="paper-title">
          {paper.title}
        </h1>
        <p className="paper-subtitle">{paper.subtitle}</p>
        <p className="paper-meta mono">
          {paper.date} · {paper.readingMinutes} min read · {paper.tags.join(' · ')}
        </p>
        <div className="paper-actions">
          <button type="button" className="btn btn--small" aria-pressed={plain} onClick={() => setPlain((v) => !v)}>
            {plain ? 'Reading view' : 'Plain text'}
          </button>
          <button type="button" className="btn btn--small" onClick={() => void copySection(paper.sections[0]?.id ?? 's-1')}>
            Copy link
          </button>
          <button type="button" className="btn btn--small" onClick={downloadText}>
            Download .txt
          </button>
          <button type="button" className="btn btn--small btn--ghost" onClick={() => window.print()}>
            Print
          </button>
        </div>
        {paper.abstract && (
          <div className="paper-abstract">
            <p className="kicker mono">ABSTRACT</p>
            <p>{paper.abstract}</p>
          </div>
        )}
        <details className="paper-toc">
          <summary className="mono">Contents ({paper.sections.length} sections)</summary>
          <ol>
            {paper.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${encodeRoute({ name: 'papers', paperSlug: paper.slug, section: s.id })}`} onClick={(e) => { e.preventDefault(); app.updateRoute({ section: s.id }, { replace: true }) }}>
                  <span className="mono">{s.number}</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </details>
      </header>

      {plain ? (
        <pre className="paper-plain" tabIndex={0} aria-label="Plain text version of the paper">
          {paper.plainText}
        </pre>
      ) : (
        <div className="paper-body">
          {paper.blocks.map((block, i) => (
            <div key={i} className={block.kind === 'heading' ? 'paper-block paper-block--heading' : 'paper-block'}>
              <PaperBlock block={block} />
              {block.kind === 'heading' && block.level === 2 && (
                <button type="button" className="section-link mono" onClick={() => void copySection(block.id)} aria-label={`Copy link to section ${block.number}: ${block.number}`}>
                  #{block.number} link
                </button>
              )}
            </div>
          ))}
          {footnoteIds && (
            <section className="paper-notes" aria-labelledby="paper-notes-title">
              <h2 id="paper-notes-title" className="paper-h2">
                Notes
              </h2>
              <ol>
                {paper.blocks
                  .flatMap((b) => (b.kind === 'paragraph' ? b.inlines : []))
                  .filter((n): n is Extract<MdInline, { kind: 'fn' }> => n.kind === 'fn')
                  .filter((n, i, arr) => arr.findIndex((x) => x.id === n.id) === i)
                  .map((n) => (
                    <li key={n.id} id={`fn-${n.id}`}>
                      <span className="mono">[^{n.id}]</span> {paper.footnotes[n.id] ?? ''}
                    </li>
                  ))}
              </ol>
              <p className="paper-limits mono">Label: site demonstration · not peer reviewed · not attributed to any third party.</p>
            </section>
          )}
        </div>
      )}
    </article>
  )
}

/* ───────────────────────────── Papers index ───────────────────────────── */

export function PapersPage({ app }: { app: AppApi }) {
  return (
    <div className="reading-page">
      <header className="page-head">
        <p className="kicker mono">TRACE / MAK · TECHNICAL JOURNAL</p>
        <h1 className="page-title">Papers and reading shelf</h1>
        <p className="page-lede">Two original lab notes derived from the labs, each with a figure, a precise observation, a common misreading, a verification method, and limitations. Both are site demonstrations, not peer-reviewed publications.</p>
      </header>

      <section aria-labelledby="issues-title">
        <h2 id="issues-title" className="section-title mono">ISSUES</h2>
        <div className="paper-list">
          {PAPERS.map((p) => (
            <article key={p.slug} className="paper-card">
              <div className="paper-card__num mono">ISSUE {p.number}</div>
              <div>
                <h3 className="paper-card__title">{p.title}</h3>
                <p className="paper-card__sub">{p.subtitle}</p>
                <p className="paper-card__meta mono">
                  {p.date} · {p.readingMinutes} min · {p.sections.length} sections · {p.tags.join(' / ')}
                </p>
                <p className="paper-card__abstract">{p.abstract}</p>
                <NavA to={{ name: 'papers', paperSlug: p.slug }} navigate={app.navigate} className="btn btn--small">
                  Read issue {p.number} →
                </NavA>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="shelf-title">
        <h2 id="shelf-title" className="section-title mono">EXTERNAL READING SHELF</h2>
        <p className="page-note">Public sources I studied while building this site. Each is linked at its original location; annotations are in my own words.</p>
        <ul className="shelf">
          {REFERENCES.map((ref) => (
            <li key={ref.id} className="shelf__item">
              <div className="shelf__head">
                <ExternalA href={ref.url} className="shelf__title">
                  {ref.title} ↗
                </ExternalA>
                <span className="shelf__pub mono">{ref.publisher}</span>
              </div>
              <p className="shelf__note">{ref.note}</p>
              <p className="shelf__tags mono">{ref.kind} · {ref.tags.join(' · ')}</p>
            </li>
          ))}
        </ul>
      </section>

      <p className="page-note">
        Credits and type licences are on the <NavA to={{ name: 'about' }} navigate={app.navigate}>About page</NavA>.
      </p>
    </div>
  )
}

/* ───────────────────────────── Work ledger ───────────────────────────── */

export function WorkPage({ app }: { app: AppApi }) {
  const [filter, setFilter] = useState<'all' | WorkEntry['category']>('all')
  const entries = useMemo(() => (filter === 'all' ? WORK_ENTRIES : WORK_ENTRIES.filter((e) => e.category === filter)), [filter])
  const openSymbol = (symbol: string) => {
    if (XREF_TERMS.includes(symbol)) app.setUi({ xrefOpen: true, xrefTerm: symbol })
  }

  return (
    <div className="reading-page">
      <header className="page-head">
        <p className="kicker mono">WORK LEDGER</p>
        <h1 className="page-title">Evidence over claims</h1>
        <p className="page-lede">{WORK_NOTICE}</p>
        <p className="callout callout--warn">No public production security case files are published yet. When one can be shared safely, it will be added here with the same evidence fields.</p>
      </header>

      <div className="filter-row" role="group" aria-label="Filter work ledger">
        {WORK_FILTERS.map((f) => (
          <button key={f.id} type="button" className={`seg__btn${filter === f.id ? ' is-active' : ''}`} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} <span className="mono">{f.id === 'all' ? WORK_ENTRIES.length : WORK_ENTRIES.filter((e) => e.category === f.id).length}</span>
          </button>
        ))}
      </div>

      <div className="ledger">
        {entries.map((entry) => (
          <article key={entry.id} className="ledger__item" aria-labelledby={`work-${entry.id}`}>
            <div className="ledger__top">
              <h2 id={`work-${entry.id}`} className="ledger__title">
                {entry.title}
              </h2>
              <span className={`tag ${entry.provenance === 'synthetic-lab' ? 'tag--synthetic' : entry.provenance === 'verified-work' ? 'tag--ok' : 'tag--amber'}`}>
                {entry.provenance === 'synthetic-lab' ? 'synthetic lab' : entry.provenance === 'verified-work' ? 'verified scope' : entry.provenance}
              </span>
            </div>
            <p className="ledger__summary">{entry.summary}</p>
            <dl className="ledger__meta">
              <div>
                <dt>Status</dt>
                <dd>{entry.status}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd className="mono">{entry.date}</dd>
              </div>
              <div>
                <dt>Evidence</dt>
                <dd>{entry.evidence}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>
                  <NavA to={parseHash(entry.sourceHash)} navigate={app.navigate} className="linklike">
                    {entry.sourceLabel} →
                  </NavA>
                </dd>
              </div>
            </dl>
            <div className="ledger__symbols">
              <span className="kicker mono">RELATED SYMBOLS</span>
              {entry.relatedSymbols.map((sym) => (
                <button key={sym} type="button" className="chip" onClick={() => openSymbol(sym)}>
                  {sym}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

/* ───────────────────────────── Lab hub ───────────────────────────── */

export function LabHubPage({ app }: { app: AppApi }) {
  return (
    <div className="reading-page">
      <header className="page-head">
        <p className="kicker mono">LAB BENCH</p>
        <h1 className="page-title">Five local, bounded interactions</h1>
        <p className="page-lede">Every lab is local and synthetic or inert. No shell, no scanning, no target, no malware execution, no credential collection, no external tool call. The work is in accurate representations and thoughtful interaction.</p>
      </header>
      <div className="lab-cards">
        {LAB_ROUTES.map((lab) => (
          <article key={lab.id} className="lab-card">
            <LabGlyph id={lab.id} size={54} />
            <div>
              <h2 className="lab-card__title">{lab.title}</h2>
              <p className="lab-card__tag">{lab.tagline}</p>
              <p className="lab-card__desc">{lab.description}</p>
              <p className="lab-card__meta mono">{lab.meta}</p>
              <NavA to={lab.route} navigate={app.navigate} className="btn btn--small">
                Open lab →
              </NavA>
            </div>
          </article>
        ))}
      </div>
      <p className="page-note">
        Long-form notes live in the <NavA to={{ name: 'papers' }} navigate={app.navigate}>journal</NavA>. Curated topic records live in the{' '}
        <NavA to={{ name: 'atlas' }} navigate={app.navigate}>Atlas</NavA>.
      </p>
    </div>
  )
}

/* ───────────────────────────── About ───────────────────────────── */

export function AboutPage({ app }: { app: AppApi }) {
  return (
    <div className="reading-page">
      <header className="page-head">
        <p className="kicker mono">PROFILE · VERIFIED FACTS ONLY</p>
        <h1 className="page-title">{PROFILE.name}</h1>
        <p className="page-lede">{PROFILE.role}. {PROFILE.location}.</p>
      </header>

      <section className="about-grid">
        <div>
          {PROFILE.bio.map((para, i) => (
            <p key={i} className="paper-p">
              {para}
            </p>
          ))}
          <p className="page-note">
            This page uses only facts confirmed in the author’s own profile and résumé. Certifications, years of experience, CVEs, bug bounty earnings, clients, rankings, and
            publications are not invented here.
          </p>
        </div>
        <aside className="contact-card" aria-labelledby="contact-title">
          <h2 id="contact-title" className="section-title mono">CONTACT</h2>
          <ul>
            <li>
              <ExternalA href={PROFILE.github} className="contact-link">
                GitHub · {PROFILE.githubHandle} ↗
              </ExternalA>
            </li>
            <li>
              <ExternalA href={`mailto:${PROFILE.email}`} className="contact-link">
                {PROFILE.email}
              </ExternalA>
            </li>
            <li>
              <ExternalA href={PROFILE.linkedin} className="contact-link">
                LinkedIn ↗
              </ExternalA>
            </li>
          </ul>
          <p className="page-note">{PROFILE.privacy}</p>
        </aside>
      </section>

      <section aria-labelledby="demonstrated-title">
        <h2 id="demonstrated-title" className="section-title mono">DEMONSTRATED ON THIS SITE</h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption>Each skill area links to the public evidence that demonstrates it here. Tool familiarity is distinct from authorship or proficiency.</caption>
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">How it is demonstrated</th>
                <th scope="col">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {PROFILE.demonstrated.map((d) => (
                <tr key={d.area}>
                  <th scope="row">{d.area}</th>
                  <td>{d.how}</td>
                  <td>
                    <NavA to={parseHash(d.evidence)} navigate={app.navigate} className="linklike">
                      Open →
                    </NavA>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="method-title">
        <h2 id="method-title" className="section-title mono">METHODOLOGY</h2>
        <ol className="paper-list">
          {PROFILE.methodology.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="credits-title">
        <h2 id="credits-title" className="section-title mono">CREDITS</h2>
        <ul className="paper-list">
          {PROFILE.credits.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className="page-note">
          External sources are listed on the <NavA to={{ name: 'papers' }} navigate={app.navigate}>Papers page</NavA> reading shelf. No third-party assets are copied.
        </p>
      </section>
    </div>
  )
}

/* ───────────────────────────── Unknown route ───────────────────────────── */

export function UnknownView({ app }: { app: AppApi }) {
  return (
    <div className="reading-page unknown">
      <Monogram size={40} />
      <p className="kicker mono">ROUTE NOT FOUND</p>
      <h1 className="page-title">This address is outside the allowlist</h1>
      <p className="page-lede">The router accepts only known routes and bounded numbers. Nothing was executed.</p>
      <p className="page-note mono">Requested hash: {app.state.route.raw ?? '(empty)'}</p>
      <div className="panel__links">
        <NavA to={{ name: 'overview' }} navigate={app.navigate} className="btn btn--primary">
          Back to overview
        </NavA>
        <NavA to={{ name: 'lab' }} navigate={app.navigate} className="btn btn--secondary">
          Browse labs
        </NavA>
      </div>
    </div>
  )
}

