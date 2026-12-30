import type { Paper } from './types'
import { parseMarkdown } from '../domain/markdown'
import mak01Raw from './papers/mak-01-branch-study.md?raw'
import mak02Raw from './papers/mak-02-missing-event.md?raw'

function buildPaper(raw: string, fallbackSlug: string): Paper {
  const parsed = parseMarkdown(raw)
  const meta = parsed.meta
  const slug = meta.slug || fallbackSlug
  const number = meta.number || (slug.startsWith('mak-01') ? '01' : '02')
  return {
    slug,
    number,
    title: meta.title || 'Untitled',
    subtitle: meta.subtitle || '',
    abstract: meta.abstract || '',
    date: meta.date || '2026-12-30',
    readingMinutes: parsed.readingMinutes,
    tags: (meta.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    provenance: 'synthetic-lab',
    markdown: raw,
    blocks: parsed.blocks,
    plainText: parsed.plainText,
    sections: parsed.sections,
    footnotes: parsed.footnotes,
  }
}

export const PAPERS: Paper[] = [buildPaper(mak01Raw, 'mak-01-branch-study'), buildPaper(mak02Raw, 'mak-02-missing-event')]

export const PAPER_SLUGS = PAPERS.map((p) => p.slug)

export function paperBySlug(slug: string): Paper | undefined {
  return PAPERS.find((p) => p.slug === slug)
}
