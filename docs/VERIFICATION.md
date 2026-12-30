# Verification report

Date: 30–31 December 2026. Machine: Windows, Git Bash, Node v20.16.0, npm 10.8.1. Browser checks used `playwright-core` 1.49.1 with the installed Google Chrome in headless mode (SwiftShader WebGL 2). Preview server: `vite preview` at `http://127.0.0.1:4173/security/` (the real `/security/` base path).

## Command results

| Check | Command | Result |
|---|---|---|
| Typecheck | `node node_modules/typescript/bin/tsc --noEmit` | exit 0 |
| Lint | `node scripts/lint.mjs` | pass: no risky patterns, placeholders, machine paths, or secret-like strings |
| Unit tests | `vitest run` (4 files) | 43 passed, 0 failed |
| Production build | `vite build` | exit 0; 75 modules transformed |
| Browser + screenshots | `node scripts/shoot.mjs` | 67/67 checks passed; 31 screenshots; exit 0 |
| Console errors | captured by `shoot.mjs` | 0 |
| Uncaught page errors | captured by `shoot.mjs` | 0 |
| External runtime requests | request listener in `shoot.mjs` | 0 (only `http://127.0.0.1:4173/security/…`) |
| Failed requests | requestfailed listener | 0 |

The machine's TypeScript check takes roughly 1–2 minutes, so local runs used a long timeout. `npm run build` runs `tsc --noEmit && vite build`; both steps were run separately with the same arguments because of that timeout.

## Build output (measured by Vite)

| File | Raw | Gzip |
|---|---|---|
| `dist/index.html` | 3.69 kB | 1.58 kB |
| `dist/assets/index-*.css` | 59.31 kB | 11.86 kB |
| `dist/assets/index-*.js` (React shell, content, DOM UI) | 340.80 kB | 105.35 kB |
| `dist/assets/engine-*.js` (Three.js + scenes, dynamic import) | 586.32 kB | 149.58 kB |

Self-hosted IBM Plex font subsets are copied from the Fontsource packages. Browsers load only the subsets they need through `unicode-range`; the Latin files used by this page are 49.21 kB (Plex Sans variable), 14.67 kB (Plex Mono 400), and 15.12 kB (Plex Mono 500).

The graphics chunk is loaded with a dynamic `import()` after `requestIdleCallback` (700 ms timeout) and is not part of the initial module graph. Vite warns that the engine chunk is over 500 kB raw; this is Three.js and is expected. No Lighthouse or network-throttling measurement was taken, so no performance score is claimed.

## Browser checks — what passed

Covered viewports: 1440×900, 1280×720, 768×1024, 390×844, 360×800, and a reduced-motion context. Themes: Graphite (default), Amber CRT, Paper. Renderer: 3D WebGL and 2D SVG. Detail per check is in `docs/verification.json`.

- Overview: author name in the visible heading, page title, single canvas mounted, inspector opens on `0x401004 je 0x40100B` ("on path"), hero block visible in the first viewport.
- MAK-01: hover over byte +0x05 highlights both bytes of its instruction (2 bytes); clicking selects `0x401004`, marks `byte=5`, shows `Marked byte: +0x05 = 0x05`, the `rel8` note, and collapses the hero band into the expanded stage. EDI=7 takes the fall-through path, keeps `va=401004&input=7`, and returns 1 (`return 1`, path 0x401000 → 0x401002 → 0x401004 → 0x401006 → 0x40100B). Next step advances to step 4/5 (`mov eax, 1`). Clicking the skipped `mov eax, 1` row under EDI=0 shows "outside current path" and marks the skipped row.
- Data / colophon: "Decode .rodata" opens the colophon with `MAK`; Escape closes it.
- Shortcuts and palette: `Ctrl+K` opens the palette; `goto 0x401006` navigates to `va=401006&input=0&step=2`; disallowed input shows the palette error; `xref uart` opens the lens with 2 genuine occurrences; Escape closes it; `X` opens the contextual lens; `team purple` opens MAK-02 with `team=purple`. Unknown palette words never execute anything.
- MAK-02: `team=purple&step=4&rev=after` shows access denied + detection observed + "SYNTHETIC" and "Not live telemetry" labels; "Before fix" flips detection to missing while denial stays denied; the accessible table has 8 rows; "Copy case link" button exists.
- Atlas: `#/atlas?node=reverse-engineering` selects the topic; 12 topic cards; search for "uart" narrows to 1.
- Bus microscope: clicking bit 5 decodes the data bits LSB-first to `1 0 0 0 0 0 1 0 → 0x41 = "A"`; ArrowRight moves to bit 6 (`bit=6` in URL).
- Agent boundary: decision record contains `"outcome": "denied"` and `mail.send_external` (edge `model-send`; `model_calls: 0` in the record).
- Evidence clock: raw-order callout names the misleading SIEM-before-firewall order; applying correction updates the callout to the true order and sets `corrected=1` in the URL while the table keeps raw stamps.
- Work ledger: states that no public production security case files are published; 8+ entries; "Lab notes" filter leaves the 2 paper entries.
- Papers: index lists ISSUE 01, ISSUE 02, and EXTERNAL READING SHELF; deep link opens "One byte, two histories" with the "SITE DEMONSTRATION · ORIGINAL LAB NOTE" label, 2 figures, 1 code block, 7 h2 sections, and 1 note; plain-text toggle works; copy-link button works; `#/papers/mak-02-missing-event?s=4` opens "The event that never arrived".
- About: verified contact links only (GitHub `M-Arham-Khan`, email, LinkedIn) and the statement that credentials/publications are not invented here.
- Lab hub: 5 lab cards. Unknown route: shows the allowlist fallback ("outside the allowlist"). Any other hash is rejected by the router.
- Themes and modes: Amber and Paper profiles apply (`data-theme` on `<html>`), 2D profile shows the SVG stage and keeps `va=401004`, Motion toggle sets `data-motion="off"`/`on`, reduced-motion context defaults Motion to off.
- Navigation state: browser Back restores `va=401000&input=0`; reload keeps `team=blue&step=3&rev=before` and its inspector perspective.
- Responsive: no horizontal page overflow at 390×844 or 360×800 (scrollWidth equals innerWidth). Mobile inspector button is visible; tapping it opens the inspector sheet.
- Network and errors: no console errors, no uncaught page errors, no failed requests, and no external runtime requests across all visited routes and viewports. This confirms the CSP meta tag does not block the app's own module, font, or blob downloads, and that Google Fonts/CDNs are never contacted.

## Defects found by verification and fixed

1. **3D engine failed for every user (critical).** Three.js r188 makes `Object3D.position` read-only; `Object.assign(mesh, { position: new THREE.Vector3(...) })` in the board scene threw `Cannot assign to read only property 'position'` during scene construction. The app silently fell back to SVG. Fixed by creating the outline mesh and calling `chipOutline.position.set(...)`.
2. **Dead canvas left after an engine error.** If `createEngine` threw after appending its canvas, the canvas was not removed. The stage catch now removes any stray canvas, and the failure reason is kept on `.stage[data-stage-error]` for diagnosis.
3. **Mobile horizontal overflow (432 px at 360/390 px viewports).** The app grid expanded to the min-content width of the status bar. Fixed with a `minmax(0, 1fr)` app column, shrinkable status-bar left side, hiding History/Share below 760 px, and easier truncation. Verified fixed at 390 and 360.
4. **Name block overlapped the 3D stage and its labels.** The overview hero was moved out of the stage into a responsive band above it: two columns on desktop (name left, actions right) and a single column on mobile. The scene no longer shifts sideways under the hero.
5. **Mobile stage title collided with projected 3D labels.** The overlay title is hidden below 760 px; the panels below already name each lab, and the browser title and breadcrumb remain.
6. **MAK-02 SVG fallback labels overlapped.** The fallback repeated full UTC timestamps and long stage names in cramped columns. It now shows fewer, shorter labels and one base-time caption. (The 3D scene is used when WebGL works; the fallback is used in 2D mode and no-WebGL cases.)
7. **3D labels clipped at stage edges on narrow screens.** Label `left` positions are now clamped in CSS between 78 px and `100% - 78px` so labels stay inside the stage.
8. **Two mistakes in the test script itself, not weakened app assertions.** The first version expected the default selection (`je 0x40100B`) to be outside the executed path; both EDI=0 and EDI=7 execute the `je`, so the correct expectation is "on path", and "outside path" is tested on the skipped `mov`. The paper check expected 2 code blocks in Issue 01; the note contains 1 listing and 2 figures, and the check was corrected to assert what the paper actually contains. A duplicate "Copy link" control was disambiguated with an exact match.

## Things that could not be checked here

- **Live GitHub Pages deploy.** The site was verified only on the local preview at the same `/security/` base path. Source was pushed to `https://github.com/M-Arham-Khan/security` (`main`, first commit `05ff243`) on 31 December 2026. At the last check the repository reported `has_pages: false`, `https://m-arham-khan.github.io/security/` returned 404, and the triggered workflow run was still `queued`. Pages must be enabled with Source = GitHub Actions before the deploy job can publish. See `docs/HANDOFF.md`.
- **Real GPU and real phones.** Headless Chrome used software WebGL 2 (SwiftShader). Visual screenshots therefore prove initialisation, layout, and interaction in that renderer, not frame rate or appearance on a physical GPU. Low-end phone GPU performance, battery use, and WebGL context-loss recovery on real devices were not tested.
- **Other browsers.** Safari (macOS/iOS), Firefox, and Edge were not exercised. `:has()` is used for hiding the mobile inspector button when the sheet is open (supported in current Chrome, Safari, Firefox); on older browsers the button may remain visible under the sheet.
- **Assistive technology.** Keyboard operation of core controls (range, buttons, palette, Escape, arrow keys on UART bits) was exercised, but no screen-reader session (NVDA, VoiceOver) or forced-colors check was run. Labels, descriptions, and `aria-live` regions exist in the DOM.
- **Print.** Print styles are written and the Print button is present, but no print preview or PDF output was visually checked.
- **Independent fixture verification.** No `objdump` or `ndisasm` was found on this machine (the NASM folder has only `nasm.exe`). MAK-01 instructions, offsets, and jump target are asserted by the unit tests from the canonical table; an independent disassembler check is left as an owner step in `docs/HANDOFF.md`.
- **Performance scores.** No Lighthouse, Core Web Vitals, or throttled-network results. Only build sizes were measured.
- **Research completeness.** Live web search was unavailable for most of the build and recovered late. Sources fetched on 30 December 2026 were rechecked; sources marked "prior knowledge" in `docs/design-research.md` were not fetched. No third-party statistics appear in the UI.

## Reproduce

```bash
npm install
npm run typecheck
npm run lint
npm run validate
npm test
npm run build
# terminal A:
npm run preview
# terminal B (needs Chrome or Edge; set CHROME_PATH if needed):
npm run shots
```

The screenshots in `docs/shots/` were produced by the final `npm run shots` run. `docs/verification.json` holds the machine-readable check list from the same run.
