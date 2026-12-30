import { useMemo, useState } from 'react'
import { evidenceTarget } from '../content/links'
import { referenceById } from '../content/references'
import { TOPICS, TOPIC_GROUPS, topicById } from '../content/topics'
import type { AppApi } from '../state/useApp'
import { TopicGlyph } from './Glyph'
import { ExternalA, NavA } from './Nav'

export function AtlasLab({ app }: { app: AppApi }) {
  const { state, updateRoute, navigate, setUi } = app
  const selected = state.route.node ?? null
  const [query, setQuery] = useState('')
  const normalized = query.trim().toLowerCase()

  const filtered = useMemo(
    () =>
      TOPICS.filter((t) => {
        if (!normalized) return true
        const hay = [t.label, t.summary, t.group, ...t.related].join(' ').toLowerCase()
        return hay.includes(normalized)
      }),
    [normalized],
  )

  const openConcepts = (rel: string) => updateRoute({ node: rel }, { record: true })

  return (
    <div className="panels">
      <section className="panel" aria-labelledby="atlas-list-title">
        <div className="panel__head">
          <div>
            <p className="kicker mono">ATLAS · CURATED TOPIC RECORDS</p>
            <h2 id="atlas-list-title" className="panel__title">
              Twelve topics, three layers
            </h2>
          </div>
          <label className="atlas-search">
            <span className="visually-hidden">Search atlas topics</span>
            <input type="search" placeholder={`Search ${TOPICS.length} topics…`} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
          </label>
        </div>
        <p className="panel__lead">
          Each topic is editorial scope, not an automatic biography. Nodes carry their real explanation, related concepts, and either evidence from this site or an external reading link.
        </p>
        <ul className="legend" aria-label="Graph legend">
          {TOPIC_GROUPS.map((g) => (
            <li key={g.id}>
              <span className={`legend__glyph legend__glyph--${g.id}`} aria-hidden="true" />
              {g.label} · shape {g.id === 'analysis' ? 'diamond / octahedron' : g.id === 'defense' ? 'square / box' : 'hexagon / prism'}
            </li>
          ))}
          <li>
            <span className="legend__line" aria-hidden="true" /> amber edge = selected node and its related concepts
          </li>
        </ul>
        {filtered.length === 0 && <p className="panel__note">No topics match “{query}”.</p>}
      </section>

      <div className="topic-grid">
        {filtered.map((topic) => {
          const isSelected = selected === topic.id
          return (
            <article key={topic.id} id={`topic-${topic.id}`} className={`panel topic-card${isSelected ? ' is-selected' : ''}`} aria-labelledby={`topic-title-${topic.id}`}>
              <div className="topic-card__head">
                <TopicGlyph id={topic.glyph} size={50} />
                <div>
                  <p className="kicker mono">{topic.group.toUpperCase()} LAYER</p>
                  <h3 id={`topic-title-${topic.id}`} className="topic-card__title">
                    {topic.label}
                  </h3>
                </div>
              </div>
              <p className="panel__note">{topic.summary}</p>
              <div className="topic-card__row">
                <span className="kicker mono">RELATED</span>
                <div className="chip-row">
                  {topic.related.map((rel) => (
                    <button key={rel} type="button" className="chip" onClick={() => openConcepts(rel)}>
                      {topicById(rel)?.label ?? rel}
                    </button>
                  ))}
                </div>
              </div>
              <div className="topic-card__row">
                <span className="kicker mono">EVIDENCE</span>
                <div className="chip-row">
                  {topic.evidenceIds.map((id) => {
                    const t = evidenceTarget(id)
                    return t ? (
                      <NavA key={id} to={t.route} navigate={navigate} className="chip chip--link">
                        {t.label}
                      </NavA>
                    ) : null
                  })}
                </div>
              </div>
              <div className="topic-card__row">
                <span className="kicker mono">READING</span>
                <div className="chip-row">
                  {topic.references.map((id) => {
                    const ref = referenceById(id)
                    return ref ? (
                      <ExternalA key={id} href={ref.url} className="chip chip--link">
                        {ref.title} ↗
                      </ExternalA>
                    ) : null
                  })}
                </div>
              </div>
              <div className="topic-card__actions">
                <button type="button" className={`btn btn--small${isSelected ? ' is-active' : ''}`} aria-pressed={isSelected} onClick={() => updateRoute({ node: topic.id }, { record: true })}>
                  {isSelected ? 'Selected on stage' : 'Select on stage'}
                </button>
                <button type="button" className="btn btn--small btn--ghost" onClick={() => setUi({ xrefOpen: true, xrefTerm: 'provenance' })}>
                  Xref lens
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
