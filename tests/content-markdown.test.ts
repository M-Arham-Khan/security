import { describe, expect, it } from 'vitest'
import { AGENT_EDGES, MAK01_INSTRUCTIONS, MAK02_STEPS, UART_PINS } from '../src/content/fixtures'
import { PAPERS, PAPER_SLUGS } from '../src/content/papers'
import { PROFILE } from '../src/content/profile'
import { REFERENCES, referenceById } from '../src/content/references'
import { TOPICS, TOPIC_GROUPS, topicById } from '../src/content/topics'
import { WORK_ENTRIES, WORK_FILTERS } from '../src/content/work'
import { XREFS, XREF_TERMS } from '../src/content/xrefs'
import { EVIDENCE_ROUTES } from '../src/content/links'
import { parseMarkdown, isSafeHref } from '../src/domain/markdown'
import { encodeRoute, parseHash, routeTitle } from '../src/domain/route'

describe('content integrity', () => {
  it('has unique ids everywhere', () => {
    const uniq = (items: (string | number)[]) => new Set(items.map(String)).size === items.length
    expect(uniq(TOPICS.map((t) => t.id))).toBe(true)
    expect(uniq(REFERENCES.map((r) => r.id))).toBe(true)
    expect(uniq(PAPERS.map((p) => p.slug))).toBe(true)
    expect(uniq(WORK_ENTRIES.map((w) => w.id))).toBe(true)
    expect(uniq(XREFS.map((x) => x.term))).toBe(true)
    expect(uniq(MAK01_INSTRUCTIONS.map((i) => i.va))).toBe(true)
    expect(uniq(AGENT_EDGES.map((e) => e.id))).toBe(true)
    expect(uniq(UART_PINS.map((p) => p.id))).toBe(true)
  })

  it('covers the twelve editorial topic areas with valid links', () => {
    expect(TOPICS).toHaveLength(12)
    expect(TOPIC_GROUPS).toHaveLength(3)
    for (const topic of TOPICS) {
      expect(topic.summary.length).toBeGreaterThan(60)
      expect(topic.related).toHaveLength(2)
      for (const rel of topic.related) {
        expect(topicById(rel)).toBeDefined()
        expect(rel).not.toBe(topic.id)
      }
      expect(topic.evidenceIds.length + topic.references.length).toBeGreaterThan(0)
      for (const ref of topic.references) expect(referenceById(ref)).toBeDefined()
      for (const ev of topic.evidenceIds) expect(EVIDENCE_ROUTES[ev]).toBeDefined()
    }
  })

  it('keeps every xref occurrence on a valid allowlisted route', () => {
    for (const xref of XREFS) {
      expect(xref.occurrences.length).toBeGreaterThanOrEqual(1)
      for (const occ of xref.occurrences) {
        expect(occ.hash.startsWith('#/')).toBe(true)
        expect(routeTitle(parseHash(occ.hash))).not.toContain('Unknown')
        expect(parseHash(occ.hash).name).not.toBe('unknown')
      }
    }
    for (const term of XREF_TERMS) expect(term).toBe(term.toLowerCase())
  })

  it('keeps work entries on allowlisted routes and filters consistent', () => {
    for (const entry of WORK_ENTRIES) {
      expect(parseHash(entry.sourceHash).name).not.toBe('unknown')
      expect(['verified-work', 'synthetic-lab', 'external-source', 'topic']).toContain(entry.provenance)
      for (const sym of entry.relatedSymbols) expect(XREF_TERMS).toContain(sym)
      expect(entry.date.length).toBeGreaterThan(3)
    }
    expect(WORK_FILTERS.map((f) => f.id)).toEqual(['all', 'lab', 'paper', 'scope'])
  })

  it('publishes only verified contact and identity facts', () => {
    expect(PROFILE.name).toBe('Muhammad Arham Khan')
    expect(PROFILE.github).toBe('https://github.com/M-Arham-Khan')
    const publicText = JSON.stringify([PROFILE, TOPICS, PAPERS.map((p) => ({ ...p, markdown: '' })), WORK_ENTRIES, XREFS])
    expect(publicText.toLowerCase()).not.toContain('lorem ipsum')
    expect(publicText.toLowerCase()).not.toContain('todo')
    expect(publicText).not.toMatch(/C:\\\\|Users\\\\|\/home\//)
    expect(publicText).not.toMatch(/ghp_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{16,}|BEGIN (RSA |OPENSSH )?PRIVATE KEY/)
    expect(publicText).not.toContain('password=')
  })

  it('labels every paper as a site demonstration and keeps them substantial', () => {
    expect(PAPER_SLUGS).toEqual(['mak-01-branch-study', 'mak-02-missing-event'])
    for (const paper of PAPERS) {
      expect(paper.provenance).toBe('synthetic-lab')
      expect(paper.plainText.split(/\s+/).length).toBeGreaterThan(550)
      expect(paper.sections.length).toBeGreaterThanOrEqual(5)
      expect(paper.readingMinutes).toBeGreaterThanOrEqual(2)
      expect(paper.footnotes && Object.keys(paper.footnotes).length).toBeGreaterThan(0)
      expect(paper.blocks.some((b) => b.kind === 'figure')).toBe(true)
      expect(paper.blocks.some((b) => b.kind === 'code')).toBe(true)
    }
  })
})

describe('markdown and sanitisation', () => {
  it('parses frontmatter, numbered sections, figures, code, and footnotes', () => {
    const md = parseMarkdown('---\ntitle: T\n---\n\n## First\n\nText with `code` and a [link](https://example.com) and a note.[^1]\n\n::figure fig-id Caption here\n\n```asm\nnop\n```\n\n[^1]: A note.\n')
    expect(md.meta.title).toBe('T')
    expect(md.sections).toEqual([{ id: 's-1', number: '1', title: 'First' }])
    expect(md.blocks.map((b) => b.kind)).toEqual(['heading', 'paragraph', 'figure', 'code'])
    expect(md.footnotes['1']).toBe('A note.')
    expect(md.plainText).toContain('1  FIRST')
  })

  it('rejects unsafe link protocols', () => {
    expect(isSafeHref('https://example.com')).toBe(true)
    expect(isSafeHref('mailto:a@b.c')).toBe(true)
    expect(isSafeHref('javascript:alert(1)')).toBe(false)
    expect(isSafeHref('data:text/html,<script>')).toBe(false)
    expect(isSafeHref('vbscript:x')).toBe(false)
    const md = parseMarkdown('[bad](javascript:alert(1))')
    const para = md.blocks.find((b) => b.kind === 'paragraph')
    expect(JSON.stringify(para)).not.toContain('"link"')
  })

  it('round-trips fixtures that the labs rely on', () => {
    expect(encodeRoute(parseHash('#/lab/mak-02?team=blue&step=3&rev=before'))).toBe('#/lab/mak-02?team=blue&step=3&rev=before')
    expect(MAK02_STEPS).toHaveLength(5)
    expect(UART_PINS.find((p) => p.id === 'tx')?.signal).toContain('9600')
  })
})
