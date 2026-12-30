import type { MdBlock, MdInline, PaperSection } from '../content/types'

export type ParsedMarkdown = {
  meta: Record<string, string>
  blocks: MdBlock[]
  sections: PaperSection[]
  plainText: string
  readingMinutes: number
  footnotes: Record<string, string>
}

const SAFE_PROTOCOL = /^(https?:|mailto:)/i

export function isSafeHref(href: string): boolean {
  return SAFE_PROTOCOL.test(href.trim())
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function parseFrontmatter(src: string): { meta: Record<string, string>; body: string } {
  const normalized = src.replace(/\r\n/g, '\n')
  if (!normalized.startsWith('---\n')) return { meta: {}, body: normalized }
  const end = normalized.indexOf('\n---\n', 4)
  if (end === -1) return { meta: {}, body: normalized }
  const meta: Record<string, string> = {}
  const head = normalized.slice(4, end)
  for (const line of head.split('\n')) {
    const i = line.indexOf(':')
    if (i === -1) continue
    const key = line.slice(0, i).trim()
    const value = line
      .slice(i + 1)
      .trim()
      .replace(/^["']|["']$/g, '')
    if (key) meta[key] = value
  }
  return { meta, body: normalized.slice(end + 5) }
}

function parseInline(text: string, footnotes: Record<string, string>): MdInline[] {
  const out: MdInline[] = []
  let buffer = ''
  const flush = () => {
    if (buffer) {
      out.push({ kind: 'text', text: buffer })
      buffer = ''
    }
  }
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '`') {
      const end = text.indexOf('`', i + 1)
      if (end !== -1) {
        flush()
        out.push({ kind: 'code', text: text.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }
    if (ch === '[' && text[i + 1] === '^') {
      const end = text.indexOf(']', i + 2)
      if (end !== -1) {
        const id = text.slice(i + 2, end).trim()
        if (footnotes[id]) {
          flush()
          out.push({ kind: 'fn', id })
          i = end + 1
          continue
        }
      }
    }
    if (ch === '[') {
      const close = text.indexOf(']', i + 1)
      if (close !== -1 && text[close + 1] === '(') {
        const paren = text.indexOf(')', close + 2)
        if (paren !== -1) {
          const label = text.slice(i + 1, close)
          const href = text.slice(close + 2, paren).trim()
          if (isSafeHref(href)) {
            flush()
            out.push({ kind: 'link', text: label || href, href })
            i = paren + 1
            continue
          }
        }
      }
    }
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2)
      if (end !== -1) {
        flush()
        out.push({ kind: 'strong', text: text.slice(i + 2, end) })
        i = end + 2
        continue
      }
    }
    if (ch === '*') {
      const end = text.indexOf('*', i + 1)
      if (end !== -1 && end > i + 1) {
        flush()
        out.push({ kind: 'em', text: text.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }
    buffer += ch
    i += 1
  }
  flush()
  return out
}

function inlineToText(inlines: MdInline[]): string {
  return inlines
    .map((n) => {
      switch (n.kind) {
        case 'text':
        case 'code':
        case 'strong':
        case 'em':
          return n.text
        case 'link':
          return n.text
        case 'fn':
          return `[^${n.id}]`
      }
    })
    .join('')
}

function isBlockStart(line: string): boolean {
  return (
    line.startsWith('## ') ||
    line.startsWith('### ') ||
    line.startsWith('```') ||
    line.startsWith('- ') ||
    /^\d+\.\s/.test(line) ||
    line.startsWith('> ') ||
    line.startsWith('::figure ') ||
    line.startsWith('[^')
  )
}

export function parseMarkdown(source: string): ParsedMarkdown {
  const { meta, body } = parseFrontmatter(source)
  const lines = body.split('\n')

  // Pass 1: collect footnote definitions.
  const footnotes: Record<string, string> = {}
  const contentLines: string[] = []
  for (const line of lines) {
    const m = /^\[\^([a-z0-9-]+)\]:\s*(.+)$/i.exec(line)
    if (m) {
      footnotes[m[1]] = m[2].trim()
    } else {
      contentLines.push(line)
    }
  }

  const blocks: MdBlock[] = []
  const sections: PaperSection[] = []
  let major = 0
  let minor = 0
  let i = 0

  while (i < contentLines.length) {
    const line = contentLines[i]
    if (!line.trim()) {
      i += 1
      continue
    }
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim() || 'text'
      const code: string[] = []
      i += 1
      while (i < contentLines.length && !contentLines[i].startsWith('```')) {
        code.push(contentLines[i])
        i += 1
      }
      i += 1
      blocks.push({ kind: 'code', lang, code: code.join('\n') })
      continue
    }
    if (line.startsWith('::figure ')) {
      const rest = line.slice(9).trim()
      const space = rest.indexOf(' ')
      const figureId = space === -1 ? rest : rest.slice(0, space)
      const caption = space === -1 ? '' : rest.slice(space + 1).trim()
      blocks.push({ kind: 'figure', figureId, caption })
      i += 1
      continue
    }
    if (line.startsWith('## ') || line.startsWith('### ')) {
      const level: 2 | 3 = line.startsWith('### ') ? 3 : 2
      const title = line.slice(level === 3 ? 4 : 3).trim()
      let id: string
      let number: string
      if (level === 2) {
        major += 1
        minor = 0
        number = String(major)
        id = `s-${major}`
        sections.push({ id, number, title })
      } else {
        minor += 1
        number = `${major || 1}.${minor}`
        id = `s-${major || 1}-${minor}`
      }
      blocks.push({ kind: 'heading', level, id: id || slugify(title), number, inlines: parseInline(title, footnotes) })
      i += 1
      continue
    }
    if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
      const ordered = /^\d+\.\s/.test(line)
      const items: MdInline[][] = []
      while (i < contentLines.length) {
        const itemLine = contentLines[i]
        if (ordered ? /^\d+\.\s/.test(itemLine) : itemLine.startsWith('- ')) {
          items.push(parseInline(itemLine.replace(/^(?:- |\d+\.\s)/, '').trim(), footnotes))
          i += 1
        } else {
          break
        }
      }
      blocks.push({ kind: 'list', ordered, items })
      continue
    }
    if (line.startsWith('> ')) {
      const quote: string[] = []
      while (i < contentLines.length && contentLines[i].startsWith('> ')) {
        quote.push(contentLines[i].slice(2).trim())
        i += 1
      }
      blocks.push({ kind: 'quote', inlines: parseInline(quote.join(' '), footnotes) })
      continue
    }
    const para: string[] = []
    while (i < contentLines.length && contentLines[i].trim() && !isBlockStart(contentLines[i])) {
      para.push(contentLines[i].trim())
      i += 1
    }
    blocks.push({ kind: 'paragraph', inlines: parseInline(para.join(' '), footnotes) })
  }

  // Plain text export.
  const plainParts: string[] = []
  let words = 0
  for (const b of blocks) {
    if (b.kind === 'heading') {
      const t = `${b.number}  ${inlineToText(b.inlines).toUpperCase()}`
      plainParts.push('', t)
      words += inlineToText(b.inlines).split(/\s+/).filter(Boolean).length
    } else if (b.kind === 'paragraph' || b.kind === 'quote') {
      const t = inlineToText(b.inlines)
      plainParts.push('', t)
      words += t.split(/\s+/).filter(Boolean).length
    } else if (b.kind === 'list') {
      b.items.forEach((item, idx) => {
        const t = inlineToText(item)
        plainParts.push(b.ordered ? ` ${idx + 1}. ${t}` : ` - ${t}`)
        words += t.split(/\s+/).filter(Boolean).length
      })
    } else if (b.kind === 'code') {
      plainParts.push('', ...b.code.split('\n').map((l) => `    ${l}`))
    } else if (b.kind === 'figure') {
      plainParts.push('', `[Figure ${b.figureId}] ${b.caption}`)
    }
  }
  if (Object.keys(footnotes).length) {
    plainParts.push('', 'NOTES')
    Object.entries(footnotes).forEach(([id, text]) => plainParts.push(` [^${id}] ${text}`))
  }

  return {
    meta,
    blocks,
    sections,
    plainText: plainParts.join('\n').trim(),
    readingMinutes: Math.max(1, Math.round(words / 200)),
    footnotes,
  }
}
