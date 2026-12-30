# Content guide

All public content is plain TypeScript and Markdown under `src/content/`. No CMS, no database. Every file is type-checked and the fixtures are unit-tested.

## Rules before you add anything

1. **Verified facts only.** Real names, employers, dates, certifications, and links must come from a source you can show. If it is not verified, leave it out. The site must never claim a certification, client, CVE, ranking, metric, or publication you cannot evidence.
2. **Label provenance.** Each work entry has one of `synthetic-lab`, `verified-work`, `scope-summary`, `pending-publication` (see `WorkEntry` in `src/content/types.ts`).
3. **No private data.** Never add real logs, hostnames, IP addresses, usernames, client names, internal URLs, tokens, or personal data of other people. The lint script catches some patterns; it cannot catch judgement errors.
4. **No live behaviour.** Do not add code that fetches, scans, executes fixtures, calls a model, or tracks visitors. Labs are deterministic functions over constants.
5. **Derive, don't duplicate.** Counts, byte ranges, badges, and step numbers should come from canonical data and selectors, not be typed a second time in JSX.

## Author facts — `src/content/profile.ts`

Contains the name, GitHub handle, email, LinkedIn, employer, university, city, short bio, "demonstrated on this site" rows, methodology, credits, and privacy note. The email, LinkedIn, employer, and university were carried over from the author's earlier verified portfolio profile; confirm them before publishing (see `docs/HANDOFF.md`).

## Work ledger — `src/content/work.ts`

Add an entry to `WORK_ENTRIES`:

```ts
{
  id: 'unique-kebab-id',
  title: 'Readable title',
  category: 'lab' | 'paper' | 'scope',
  provenance: 'synthetic-lab' | 'verified-work' | 'scope-summary' | 'pending-publication',
  date: 'YYYY-MM-DD',
  status: 'Short status line',
  evidence: 'What a reader can inspect to check this claim',
  sourceLabel: 'Open lab',
  sourceHash: '#/lab/…',            // must parse to a real allowlisted route
  relatedSymbols: ['uart'],          // each must exist in XREF_TERMS to open the lens
  summary: 'One or two plain sentences.',
}
```

Filter labels live in `WORK_FILTERS`. The Work page notice states that no production case files are published; keep that true unless a case is explicitly cleared for publication.

## Papers (journal issues) — `src/content/papers/`

A paper is a Markdown file imported with `?raw` and registered in `src/content/papers.ts` (`PAPERS` array). Front matter:

```
---
title: The title
subtitle: One-line subtitle
date: 2026-12-30
tags: detection, schema drift, DFIR
---
```

`slug`, `number`, `abstract`, `readingMinutes`, `sections`, and `footnotes` are derived. Do not hand-write them.

Supported Markdown (`src/domain/markdown.ts`): `##` and `###` headings, paragraphs, `**bold**`, `*italic*`, `` `inline code` ``, `[links](https://…)`, unordered (`-`) and ordered (`1.`) lists, fenced code blocks with an optional language, `>` blockquotes, footnotes `[^id]` (rendered in a Notes section, text from the `[^id]: …` definition), and figure blocks:

```
::figure mak01-cfg Caption text
```

Figure ids must have a matching React component in `src/ui/Reading.tsx` (`FIGURE_COMPONENTS`). If an id is unknown, the reader shows a clear fallback box, not a broken image. For a new figure, write an inline SVG component with a `role="img"` and a descriptive `aria-label`.

Each paper shows the label **SITE DEMONSTRATION · ORIGINAL LAB NOTE**. It is not peer-reviewed. Do not write "published", "cited", or "peer-reviewed". Include a Limitations section. Keep a plain-text view working: it is generated from the same Markdown, so no extra file is needed.

After editing, run `npm run validate` (parses both papers and checks structural expectations) and `npm test`.

## References — `src/content/references.ts`

The reading shelf on `#/papers`. Each `Reference` has `id`, `title`, `publisher`, `url`, `note` (in your own words), `tags`, and `kind`. Only link public, stable URLs. Do not copy long excerpts. Notes are displayed as plain text, not HTML. Adding a reference does not fetch anything at build or runtime.

## Atlas topics — `src/content/topics.ts`

Twelve records grouped into three layers (`foundations`, `applied`, `adjacent` in practice). Each topic carries a one-line definition, why it matters, where it is demonstrated on this site, related terms, and edges labelled `prerequisite` or `related`. Edges must point to existing topic ids (a unit test checks this). The 3D graph and the SVG fallback both read the same topics and edges.

## Cross-reference lens — `src/content/xrefs.ts`

`XREF_TERMS` lists the terms that can open the lens. Each term has genuine occurrences with route, label, and note. Only add an occurrence if the term really appears there. The lens never fabricates a hit.

## Labs and fixtures — `src/content/fixtures.ts`, `src/domain/*`, `src/ui/*Lab.tsx`, `src/graphics/engine.ts`

Changing fixture values requires updating tests if an assertion encodes the old value. The rule is: change the model and its tests together; never weaken an assertion to pass a changed fixture without re-deriving the expected value by hand or with a trusted tool.

Adding a *new route* touches more files:

1. `src/domain/route.ts` — allowlist and parameter clamping (bounded numbers only).
2. `src/content/labIndex.ts`, `src/content/work.ts`, `Profile.demonstrated` — discovery.
3. `src/ui/<Name>Lab.tsx` + `src/ui/App.tsx` — workspace or reading surface.
4. `src/ui/StageSvg.tsx` — DOM/SVG fallback for the stage.
5. `src/graphics/engine.ts` — scene for the 3D stage, with disposal.
6. `src/domain/command.ts` — optional palette commands (never add a free-form evaluator).
7. `tests/route-command.test.ts` — route bounds and fallback.
8. `src/ui/Reading.tsx` — a work-ledger entry pointing to the new route.

Until all of these exist, the route must not be in the allowlist.

## Safety scan and content validation

`npm run lint` (`scripts/lint.mjs`) scans `src/` and `index.html` for `eval`, `new Function`, `document.write`, `innerHTML`/`dangerouslySetInnerHTML` usage, `fetch`/XHR/WebSocket, shell-like placeholders, secrets patterns, local machine paths, and remote runtime asset links. Anchors (`<a href="https://…">`) and `<link rel="canonical">` are allowed because they are navigation, not runtime dependencies.

`npm run validate` runs `tests/content-markdown.test.ts`: fixtures, markdown parsing, route parsing, command grammar, and profile hygiene.

## Manual pre-publish checklist

- [ ] Every new fact has a verifiable source.
- [ ] New numbers and status strings match the fixtures.
- [ ] Screenshots refreshed with `npm run shots` while preview is running.
- [ ] No new remote requests in `docs/verification.json`.
- [ ] Paper still reads well in plain-text view and print preview.
