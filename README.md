# TRACE / MAK — security research portfolio

Source for the personal security-research portfolio of **Muhammad Arham Khan** (`github.com/M-Arham-Khan`). Public target: **https://m-arham-khan.github.io/security/**.

The site treats the portfolio as an inspectable lab notebook rather than a badge wall: one selection drives six synchronized views on a 3D stage, and every long-form piece is a labelled lab note with evidence, limits, and a plain-text copy. All fixtures are synthetic or inert. The site makes no network requests at runtime, no model calls, and runs nothing.

## What is in the site

| Route | Surface | What it shows |
|---|---|---|
| `#/` | Overview | Name, statement, MAK-01 trace workbench (stage + hex strip + listing + inspector) |
| `#/lab/mak-01` | MAK-01 | Five-instruction branch fixture: bytes ↔ listing ↔ trace ↔ blocks ↔ registers ↔ 3D processor. Presets EDI=0 / EDI=7 |
| `#/lab/mak-02` | MAK-02 | Synthetic denial pipeline: request → deny → emit → collector drop → evaluation; before/after revision; blue/red/purple/green perspectives |
| `#/lab/evidence-clock` | Clock | One event, three raw clocks; offset correction aligns true order while preserving raw stamps |
| `#/lab/bus-microscope` | UART | Select a board pin, step a 9600 8N1 frame bit by bit, decode `0x41` = "A" |
| `#/lab/agent-boundary` | Agent | Policy-as-data agent boundary; external send denied; deterministic decision record, `model_calls: 0` |
| `#/lab` | Lab hub | Index of the five labs |
| `#/atlas` | Atlas | 12 curated topic records + graph; search, layers, structured list, shareable node selection |
| `#/work` | Work ledger | Public demonstrations + confirmed professional scope; states plainly that no production case files are public |
| `#/papers` | Journal | Two issues + external reading shelf |
| `#/papers/mak-01-branch-study` | Issue 01 | *One byte, two histories* — rel8 branch, flags, little-endian immediate, limitations |
| `#/papers/mak-02-missing-event` | Issue 02 | *The event that never arrived* — schema drift gap, detector before/after, limits |
| `#/about` | About | Verified facts only, demonstrated skill areas, methodology, credits, contact |

Shared controls: command palette (`Ctrl/⌘ K`), cross-reference lens (`X` or palette), three display profiles (Graphite, Amber CRT, Paper), motion toggle, 2D/3D stage mode, history popover, share-link copy, print styles for papers. Deep links encode the full selection in the hash; unknown routes and out-of-range values are handled by an allowlist router.

## Quick start

Requirements: Node 20.16+ (local build used v20.16.0; CI uses Node 22) and npm. Tested on Windows with Git Bash.

```bash
npm install
npm run dev       # local dev server (Vite; open the /security/ path it prints)
npm run build     # tsc --noEmit && vite build → dist/
npm run preview   # serves dist at http://127.0.0.1:4173/security/
```

Checks:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # pattern scan for placeholders, secrets, machine paths, remote runtime deps
npm run validate    # content + markdown parser tests
npm test            # all unit tests (Vitest)
npm run shots       # browser checks + screenshots (needs preview running and local Chrome/Edge)
```

`npm run shots` uses `playwright-core` with an installed Chrome or Edge (no browser download). Set `CHROME_PATH` if auto-detection fails. It writes `docs/shots/*.png` and `docs/verification.json`. See `docs/VERIFICATION.md` for the recorded run.

## Stack

- Vite 6.4.1, React 18.3.1, TypeScript 5.7.2 (`strict`)
- Three.js 0.188.0 with `WebGLRenderer`; engine is dynamically imported after idle and reuses one canvas across routes. A React SVG stage is the 2D / no-WebGL fallback.
- IBM Plex Sans Variable + IBM Plex Mono via Fontsource (self-hosted)
- Vitest 3.2.4 for domain, routing, command, markdown, and fixture tests
- `scripts/lint.mjs` for the safety/quality pattern scan; `scripts/shoot.mjs` for browser verification
- GitHub Actions workflow at `.github/workflows/pages.yml` (verify on push/PR; deploy only on `main`)

## Project map

```
security/
  index.html                 static shell with pre-rendered fallback content
  vite.config.ts             base '/security/', build-time CSP meta plugin
  src/
    content/                 verified profile, fixtures, topics, papers, references, work, xrefs, labs
    domain/                  pure logic: trace, incident, clock, uart, agent, route, command, markdown
    state/                   reducer, selectors, storage, useApp hook
    graphics/engine.ts       Three.js scenes, labels projection, picking, disposal
    ui/                      App, Stage, StageSvg, HexStrip, Inspector, labs, reading pages, overlays
    styles.css               three themes, responsive layout, reduced motion, print
  tests/                     Vitest suites
  scripts/                   lint.mjs, shoot.mjs
  docs/                      research, composition studies, content guide, credits, verification, handoff
  .github/workflows/pages.yml
```

## Security and honesty constraints

- Only verified author facts: name, GitHub handle, email and LinkedIn as confirmed in the author's earlier profile, employer, university, city. No invented metrics, CVEs, certifications, clients, or skill percentages.
- No live tracks, model calls, network requests, analytics, or execution of fixture bytes. MAK-01 is a 12-byte data fixture, not an executable. MAK-02 is synthetic and labelled "Not live telemetry".
- Build-time CSP meta tag: `default-src 'self'`, `script-src 'self'`, no remote fonts, images, or connections; `object-src 'none'`; `form-action 'none'`.
- The site does not send credentials or environment values anywhere; no env vars are needed to build or run.

## Deployment

Source is pushed to the public repository **https://github.com/M-Arham-Khan/security** on `main` (first commit `05ff243`, 31 December 2026). The push triggered the `Deploy TRACE / MAK to GitHub Pages` workflow.

One owner step is still needed before the site can go live: in **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**. The repository had `has_pages: false` when checked after the push, so `actions/configure-pages@v5` in the deploy job will fail with "Get Pages site failed" until Pages is enabled this way. The `verify` job (typecheck, lint, validate, tests, build) runs independently of that setting.

After Pages is enabled, the workflow in `.github/workflows/pages.yml` publishes `dist/` to **https://m-arham-khan.github.io/security/**. You can re-run the workflow from the Actions tab if the deploy job already failed.

If the repository name differs, change `base` in `vite.config.ts` to `/<repo-name>/` and update `PROFILE.siteUrl` in `src/content/profile.ts`. See `docs/HANDOFF.md` for the post-deploy checklist.

## Documentation

- `docs/design-research.md` — research, sources, design decisions, pitfalls, composition choice
- `docs/compositions.html` — three static composition sketches (open locally)
- `docs/CONTENT.md` — how to add verified work, papers, references, topics, and labs
- `docs/CREDITS.md` — third-party licences and attribution
- `docs/VERIFICATION.md` — what was run and measured, with limitations
- `docs/HANDOFF.md` — remaining owner actions and open checks
