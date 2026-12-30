export type Team = 'red' | 'blue' | 'purple'
export type Revision = 'before' | 'after'
export type InputPreset = 0 | 7
export type Theme = 'graphite' | 'amber' | 'paper'
export type ViewMode = '3d' | '2d'
export type Provenance = 'verified-work' | 'synthetic-lab' | 'external-source' | 'topic'

export type Instruction = {
  va: number
  /** File-relative position inside the 12-byte inert fixture. Not an ELF offset. */
  offset: number
  bytes: number[]
  asm: string
  blockId: string
  note: string
}

export type Block = {
  id: string
  label: string
  va: number
  /** Byte length of the block inside the fixture. */
  length: number
  summary: string
}

export type Edge = {
  from: string
  to: string
  kind: 'taken' | 'fallthrough' | 'sequential'
  label: string
  condition?: string
}

export type Topic = {
  id: string
  label: string
  summary: string
  related: string[]
  references: string[]
  evidenceIds: string[]
  group: 'analysis' | 'defense' | 'platforms'
  glyph: string
}

export type Reference = {
  id: string
  title: string
  publisher: string
  url: string
  note: string
  tags: string[]
  kind: 'tool' | 'archive' | 'paper' | 'standard' | 'design'
}

export type PaperMeta = {
  slug: string
  number: string
  title: string
  subtitle: string
  abstract: string
  date: string
  readingMinutes: number
  tags: string[]
  provenance: 'synthetic-lab'
  markdown: string
}

export type Paper = PaperMeta & {
  blocks: MdBlock[]
  plainText: string
  sections: PaperSection[]
  footnotes: Record<string, string>
}

export type PaperSection = { id: string; number: string; title: string }

export type MdInline =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'em'; text: string }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'fn'; id: string }

export type MdBlock =
  | { kind: 'heading'; level: 2 | 3; id: string; number: string; inlines: MdInline[] }
  | { kind: 'paragraph'; inlines: MdInline[] }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'list'; ordered: boolean; items: MdInline[][] }
  | { kind: 'figure'; figureId: string; caption: string }
  | { kind: 'quote'; inlines: MdInline[] }

export type XrefOccurrence = {
  where: string
  hash: string
  note: string
  kind: 'lab' | 'paper' | 'topic'
}

export type Xref = {
  term: string
  summary: string
  occurrences: XrefOccurrence[]
}

export type WorkEntry = {
  id: string
  title: string
  category: 'lab' | 'paper' | 'scope'
  provenance: Provenance
  date: string
  status: string
  evidence: string
  sourceLabel: string
  sourceHash: string
  relatedSymbols: string[]
  summary: string
}
