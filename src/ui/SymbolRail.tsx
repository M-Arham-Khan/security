import { useMemo, useState } from 'react'
import { PAPERS } from '../content/papers'
import { TOPICS } from '../content/topics'
import { encodeRoute, type Route } from '../domain/route'
import { DEFAULT_INPUT, DEFAULT_STEP, DEFAULT_VA } from '../domain/trace'
import type { AppApi } from '../state/useApp'
import { NavA } from './Nav'

type RailItem = { id: string; label: string; meta?: string; to: Route; active: boolean }
type RailGroup = { id: string; label: string; items: RailItem[] }

export function SymbolRail({ app }: { app: AppApi }) {
  const { state, navigate, setUi } = app
  const { route, ui } = state
  const [query, setQuery] = useState('')

  const groups: RailGroup[] = useMemo(
    () => [
      {
        id: 'specimens',
        label: 'Specimens',
        items: [
          {
            id: 'mak-01',
            label: 'MAK-01 · Branch study',
            meta: '12 B · 5 instr',
            to: { name: 'mak01', va: DEFAULT_VA, input: DEFAULT_INPUT, step: DEFAULT_STEP },
            active: route.name === 'mak01',
          },
          {
            id: 'mak-02',
            label: 'MAK-02 · Missing event',
            meta: '5 steps',
            to: { name: 'mak02', team: 'red', step: 0, revision: 'before' },
            active: route.name === 'mak02',
          },
        ],
      },
      {
        id: 'labs',
        label: 'Labs',
        items: [
          { id: 'evidence-clock', label: 'Evidence clock', meta: '3 sources', to: { name: 'clock' }, active: route.name === 'clock' },
          { id: 'bus-microscope', label: 'Bus microscope', meta: 'UART 0x41', to: { name: 'uart', pin: 'tx' }, active: route.name === 'uart' },
          { id: 'agent-boundary', label: 'Agent boundary', meta: '5 edges', to: { name: 'agent' }, active: route.name === 'agent' },
        ],
      },
      {
        id: 'topics',
        label: 'Atlas topics',
        items: TOPICS.map((t): RailItem => ({
          id: t.id,
          label: t.label,
          meta: t.group,
          to: { name: 'atlas', node: t.id },
          active: route.name === 'atlas' && route.node === t.id,
        })),
      },
      {
        id: 'journal',
        label: 'Journal',
        items: PAPERS.map((p) => ({
          id: p.slug,
          label: `Issue ${p.number} · ${p.title}`,
          meta: `${p.readingMinutes} min`,
          to: { name: 'papers', paperSlug: p.slug },
          active: route.name === 'papers' && route.paperSlug === p.slug,
        })),
      },
      {
        id: 'sections',
        label: 'Sections',
        items: [
          { id: 'overview', label: 'Overview', to: { name: 'overview' }, active: route.name === 'overview' },
          { id: 'lab', label: 'Lab index', to: { name: 'lab' }, active: route.name === 'lab' },
          { id: 'atlas', label: 'Atlas', to: { name: 'atlas' }, active: route.name === 'atlas' && !route.node },
          { id: 'work', label: 'Work ledger', to: { name: 'work' }, active: route.name === 'work' },
          { id: 'papers', label: 'Papers', to: { name: 'papers' }, active: route.name === 'papers' && !route.paperSlug },
          { id: 'about', label: 'About', to: { name: 'about' }, active: route.name === 'about' },
        ],
      },
    ],
    [route],
  )

  const normalized = query.trim().toLowerCase()
  const filtered = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !normalized || i.label.toLowerCase().includes(normalized) || g.label.toLowerCase().includes(normalized)) }))
    .filter((g) => g.items.length > 0)
  const total = groups.reduce((sum, g) => sum + g.items.length, 0)

  return (
    <aside className={`rail${ui.railOpen ? ' is-open' : ''}`} id="symbol-rail" aria-label="Symbol rail">
      <div className="rail__head">
        <p className="rail__title mono">SYMBOLS</p>
        <button type="button" className="rail__close" onClick={() => setUi({ railOpen: false })} aria-label="Close symbol rail">
          ✕
        </button>
      </div>
      <label className="visually-hidden" htmlFor="rail-search">
        Search symbols
      </label>
      <input
        id="rail-search"
        type="search"
        className="rail__search"
        placeholder={`Search ${total} symbols…`}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <div className="rail__scroll">
        {filtered.length === 0 && <p className="rail__empty">No symbols match “{query}”.</p>}
        {filtered.map((group) => (
          <section key={group.id} className="rail__group" aria-labelledby={`rail-${group.id}`}>
            <h2 className="rail__group-title" id={`rail-${group.id}`}>
              <span>{group.label}</span>
              <span className="mono rail__count">{group.items.length}</span>
            </h2>
            <ul className="rail__list">
              {group.items.map((item) => (
                <li key={item.id}>
                  <NavA
                    to={item.to}
                    navigate={navigate}
                    className={`rail__item${item.active ? ' is-active' : ''}`}
                    ariaCurrent={item.active ? 'page' : undefined}
                  >
                    <span className="rail__label">{item.label}</span>
                    {item.meta && <span className="rail__meta mono">{item.meta}</span>}
                  </NavA>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <a className="rail__footer mono" href="#/lab" onClick={(e) => { e.preventDefault(); setUi({ railOpen: false }); navigate({ name: 'lab' }) }}>
        {encodeRoute({ name: 'lab' })} · inspectable
      </a>
    </aside>
  )
}
