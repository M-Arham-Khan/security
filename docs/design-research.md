# Design research — TRACE / MAK

Research date: 30 December 2026. Scope: interaction and editorial patterns for an inspectable, local-only security portfolio with one persistent stage and six synchronized views.

## How this research was done, and its limits

- The master brief asked for extensive internet research.
- On 30 December 2026, live web search was unavailable for most of the build. It returned late in the session. I then re-checked the sources marked **fetched** below and corrected details that had changed (notably GitHub Actions major versions and Three.js `WebGPURenderer` requirements).
- Sources marked **prior knowledge** come from my own knowledge and the author's earlier verified research file (`../marhamkhan/docs/RESEARCH.md` in the parent folder). They were not re-fetched. Treat their details as leads, not as verified copy.
- The **Reading shelf** embedded in the Papers page (`src/content/references.ts`) keeps short annotations. This file records the longer observation → decision → pitfall chain.

## What "novel" means here

Most security portfolios are a landing page with a skill grid and a list of badges. Analysts actually work in linked panes: select a byte, see the instruction; select an instruction, see the registers and the decompiler; select a field, see the bytes. That workflow exists in IDA, Ghidra, Wireshark, and Perfetto, but almost never on a personal portfolio. The novel move is to bring the synchronized-pane *method* to a small, self-contained, honest site — with a 3D stage that is genuinely tied to the selection, not a decorative hero.

Three ideas tested against the references:

1. **One selection, six synchronized views.** The selected instruction or byte drives hex bytes, listing row, control-flow block, execution cursor, registers, and the 3D stage. This follows the synchronized-view pattern in IDA, Ghidra, and Wireshark, and adds a spatial stage.
2. **A local, deterministic adversarial inspector.** Presets such as EDI=0/7 and before/after revisions make the lab testable without running anything. The "decision record" for the agent lab follows the "show generated fields separately" habit of Wireshark.
3. **Journal and specimen framing.** Instead of vague blog posts, every long-form piece is an "issue" with an abstract, footnotes, a limits label, a plain-text view, and downloadable text. This follows the Phrack archive model and the explorable-explanation habit of making the reader change a parameter.

---

## 1. Synced address-based views

**Source:** Hex-Rays, *IDA 9.5 documentation — Subviews* — https://docs.hex-rays.com/ida-9.5/core/user-interface/concepts/subviews (**fetched**)

**Observed behaviour:** By default IDA View and Hex View are synchronized. Navigating in one updates the cursor in the others. Any address-based view (disassembly, pseudocode, hex) can be synchronized with another. A separate Cross References window lists all xrefs to the current location.

**Design decision:** One selection model in the URL (`va`, `byte`, `input`, `step`) drives the hex strip, listing, stage, and inspector. Byte offset is kept as a subordinate selection (`byte=5`) inside the instruction so a user can select a byte without losing the instruction context. The Cross-reference lens (`X`) is a separate overlay and never changes the route.

**Pitfall avoided:** Two competing "selected" concepts. The status line names both: instruction VA and marked byte offset.

---

## 2. Many-to-many sync highlighting

**Sources:**
- Hex-Rays, *Igor's Tip of the Week #154: Synchronized views* — https://hex-rays.com/blog/igors-tip-of-the-week-154-synchronized-views (**fetched**)
- Hex-Rays, *IDA 9.5 Subviews* (above)

**Observed behaviour:** Matching lines are highlighted in both views, but the match is not one-to-one: one pseudocode line can map to several instructions and vice versa. Views can be chained pairwise.

**Design decision:** The data model maps one instruction to 1..n bytes (`offset..offset+length`) and to a trace "execution step" that may not exist. On the EDI=0 path, `mov eax, 1` has bytes and a block but *no execution step*; the UI says "outside current path" rather than inventing a step number. In the hex strip, hovering a byte highlights every byte of its instruction (tested: byte +0x05 highlights 2 bytes of `je rel8`).

**Pitfall avoided:** Forcing a fake one-to-one link between the 3D stage, the listing, and the executed trace. Absence is shown as absence.

---

## 3. Static/dynamic synchronization and PC seek

**Source:** Ghidra, *A Tour of the Debugger* — https://ghidra.re/ghidra_docs/GhidraClass/Debugger/A2-UITour.html (**fetched**)

**Observed behaviour:** Static and dynamic listings move together while stepping. Navigating in either keeps the other synchronized where a corresponding location exists. Double-clicking `pc = …` seeks back to the program counter. A Synchronization menu controls the behaviour.

**Design decision:** The step controls walk the current execution path; clicking a listing row (even one not on the path) moves the selection but keeps the trace path intact, and the inspector reports execution membership. The URL's `step` is clamped to the active path. Selecting a byte on the path moves the cursor to the step that executes that instruction (tested: selecting byte +0x05 sets `va=401004` and `step=3` on EDI=0).

**Pitfall avoided:** Hidden global state. Every sync link is expressible in the hash route, so back/forward and reload restore the same inspection state.

---

## 4. Cross-reference graph as a path question

**Sources:**
- Hex-Rays, *IDA 9.4: Smarter Navigation and Quality-of-Life Improvements* (23 June 2026) — https://hex-rays.com/blog/ida-9.4-smarter-navigation-and-quality-of-life-improvements (**fetched**)
- Ghidra docs — https://ghidra.re/ghidra_docs/ (**prior knowledge**, general)

**Observed behaviour:** Pathfinder accepts an ordered list of function waypoints and reports whether a path exists ("N nodes, shortest path: M"), with exclusions for noisy utility functions. Cross-reference windows are lists that can be acted on.

**Design decision:** The Cross-reference lens in this site answers a smaller but honest question: "where does this term genuinely occur on the site?" It lists only curated occurrences (`src/content/xrefs.ts`) and links to real routes. The Atlas shows topic relationships as a layered graph with direction labelled as "prerequisite" or "related", not as an exploit graph. Waypoint pathfinding is out of scope for 12 topics and would imply a completeness the dataset does not have.

**Pitfall avoided:** A "knowledge graph" with auto-generated edges that look authoritative. Every edge in the Atlas was written by hand.

---

## 5. Decompiler sync failures and honest absence

**Source:** Ghidra issue #8185, *Decompiler location not synced with Listing view* (21 May 2025) — https://github.com/NationalSecurityAgency/ghidra/issues/8185 (**fetched**)

**Observed behaviour:** Users report that following a reference can land mid-function; the listing shows the exact address, but the decompiler sometimes shows only the function start and no matching lines. Call instructions link better than argument-setup instructions.

**Design decision:** The site does not ship a decompiler. It does show a "pseudocode-ish" plain-language note per instruction (e.g. `test edi, edi` sets flags from `EDI & EDI`). Where an instruction is skipped on a path, the inspector shows the absence explicitly ("outside current path") instead of drawing a misleading arrow or silently highlighting another row. The stage dims non-path blocks.

**Pitfall avoided:** Claiming a mapping the data does not support. Semantic notes are authored per instruction and tested for presence.

---

## 6. Field ↔ byte linkage with hover

**Sources:**
- Wireshark User's Guide, *3.20 The "Packet Bytes" Pane* — https://www.wireshark.org/docs/wsug_html_chunked/ChUsePacketBytesPaneSection.html (**fetched**)
- Wireshark User's Guide, *3.3 The Main window* — https://www.wireshark.org/docs/wsug_html_chunked/ChUseMainWindowSection.html (**fetched**)
- Wireshark Study Series, Part 1 (14 Dec 2026) — https://relayrack1.com/wireshark-study-series-part-1-the-interface-profiles-and-columns (**fetched**)

**Observed behaviour:** Selecting a packet drives details and bytes. Hovering a field highlights its bytes in the hex dump, and clicking a byte selects the field it belongs to. Canonical hexdump layout: offset, sixteen hex bytes, sixteen ASCII bytes; non-printable as `.`. The status bar names the selected field, its filter name, and its byte count. Generated fields (calculated, not on the wire) are shown in square brackets.

**Design decision:** The MAK-01 hex strip shows offset, byte, and ASCII columns; each byte is a real `<button>` with an accessible label (`Byte offset +0x05, value 0x05`). Hovering a byte highlights the instruction's bytes; clicking selects the parent instruction with the byte held as "marked byte". Additional metadata (`.rodata` bytes 4D 41 4B = "MAK") is labelled as data, and the colophon clearly names it as a site easter egg, separate from the executed code. The `.reloc` note and `rel8` target are computed, and labelled as computed.

**Pitfall avoided:** Faking decoded content in the byte grid. Every byte shown is from the fixture; ASCII only renders printable bytes and `.` otherwise.

---

## 7. Timeline selection on one persistent canvas

**Source:** Perfetto, *Perfetto UI* — https://perfetto.dev/docs/visualization/perfetto-ui (**fetched**)

**Observed behaviour:** Tracks share one timeline; clicking an event opens its details in a "Current Selection" tab. Keyboard: `W`/`S` zoom, `A`/`D` pan, `Shift+Drag` pan, `Ctrl+MouseWheel` zoom, `.` and `,` move between adjacent slices on a track, `F` fits selection, `Escape` or empty-space click clears selection.

**Design decision:** MAK-02's five steps are discrete and always visible in both the 3D timeline and the structured table, so no zoom/pan is needed. Keyboard stepping is provided on the trace (`[` / `]` or the prev/next buttons; the step control is a real range/number control with accessible labels) and on the UART bits (arrow keys move between bits). Escape clears overlays, never the selection.

**Pitfall avoided:** A 3D timeline that hides the only copy of the data. The table is complete and usable with CSS only; the stage is enhancement.

---

## 8. Local transformations with visible input and output

**Sources:**
- Hex-Rays docs, *CyberChef* — https://docs.hex-rays.com/add-ons/malware/concepts/cyberchef (**fetched**)
- CyberChef — https://gchq.github.io/CyberChef/ (**prior knowledge**)

**Observed behaviour:** Operations are placed in a recipe between input and output, with output updating in real time. CyberChef runs as a standalone page and does not send data to a remote server. The IDA plugin follows the cursor and shows a slice of bytes transformed by the recipe.

**Design decision:** The UART lab is a miniature recipe: pin → bit → frame → byte → ASCII. Selecting bit 5 of the 8N1 frame for `0x41` gives data bit `b4=0`, and the decode reveal states `1 0 0 0 0 0 1 0 → 0x41 = "A"` with baud timing 104.17 µs per bit at 9600 baud. No data leaves the page; there is no input box that could be used to harm someone.

**Pitfall avoided:** "Try it yourself" input that becomes an arbitrary decoder. Every selector is a bounded index or a preset.

---

## 9. WebGPURenderer: async init and fallback

**Sources:**
- Three.js docs, *WebGPURenderer* — https://threejs.org/docs/pages/WebGPURenderer.html.md (**fetched**)
- Three.js manual, *WebGPURenderer* — https://threejs.org/manual/pages/webgpurenderer (**fetched**)

**Observed behaviour:** `WebGPURenderer` targets WebGPU and falls back to a WebGL 2 backend automatically. Initialization is asynchronous: `await renderer.init()` is required before `render()`, or use `setAnimationLoop()`, which awaits init. `forceWebGL: true` forces the WebGL 2 backend. `ShaderMaterial` / `RawShaderMaterial` / `onBeforeCompile` are not supported; materials are built from TSL nodes. Import path is `three/webgpu` and `three/tsl`, and only one copy of Three.js should load.

**Design decision:** I used `WebGLRenderer` from `three` 0.188.0, not `WebGPURenderer`. Reasons: (a) the site's stage needs the widest device support, including older school and office laptops; (b) the visual language is plain lit geometry with no compute or TSL needs; (c) the React SVG fallback covers no-WebGL cases, and a 2D profile is offered explicitly. The engine is dynamically imported after idle so the initial HTML/CSS/JS payload stays small. The Three.js chunk is 586 kB raw / 150 kB gzip on this build; it is not downloaded before first interaction/idle.

**Pitfall avoided:** Migrating to `three/webgpu` without testing on real devices. If a future revision switches to `WebGPURenderer`, the checklist is: import from `three/webgpu`, `await renderer.init()` with a caught rejection, use node materials, verify `forceWebGL` fallback, and confirm only one Three.js copy is bundled. This was not done here.

---

## 10. GitHub Pages custom workflow (checked late in session)

**Sources:**
- GitHub Docs, *Deploying your website automatically* — https://docs.github.com/en/get-started/start-your-journey/deploying-your-website-automatically (**fetched**)
- GitHub Docs, *Using custom workflows with GitHub Pages* — https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages (**fetched**)
- Latchkey, *actions/deploy-pages v5* (13 Dec 2026) — https://latchkey.dev/learn/actions/deploy-pages (**fetched**)

**Observed behaviour:** The official example uses `actions/checkout@v6`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v4`, and `actions/deploy-pages@v4`, with `permissions: contents: read, pages: write, id-token: write`, a `github-pages` environment, and a dedicated deploy job. `configure-pages` exposes `base_path` (empty for `owner.github.io`, `/repo` for project sites). The Pages source setting must be **GitHub Actions**. Newer releases exist (configure-pages v6, upload-pages-artifact v5, deploy-pages v5, the last needing `actions: read`); this project pins the official documented majors.

**Design decision:** `.github/workflows/pages.yml` verifies on push and pull request (typecheck, lint, content validation, unit tests, build) and only uploads/deploys on non-PR runs. Upload and deploy are separate jobs. `vite.config.ts` sets `base: '/security/'` and the repository is expected to be `M-Arham-Khan/security`, matching `https://m-arham-khan.github.io/security/`.

**Pitfall avoided:** Deploying a project site with root-absolute `/assets/...` URLs. Everything is built under `/security/`, and routing is hash-based, so no 404-based SPA fallback is needed. `configure-pages` is not used to rewrite config; `base` is explicit. Not yet run on GitHub (repository does not exist; no push made).

---

## 11. Readings from practice: Project Zero, zines, and standard guidance

**Sources (all prior knowledge; not re-fetched this session):**
- Google Project Zero — https://projectzero.google/
- Phrack (archive reached in search results; issue numbering and plain-text philes confirmed) — https://phrack.org/
- MITRE ATT&CK Navigator — https://mitre-attack.github.io/attack-navigator/
- NIST SP 800-86, *Guide to Integrating Forensic Techniques into Incident Response*
- OWASP GenAI Security Project — https://genai.owasp.org/
- Explorable Explanations — https://explorabl.es/

**Observed patterns (as known from practice):**
- Project Zero write-ups separate observation, root cause, and limits.
- ATT&CK Navigator layers make coverage gaps visible and exportable.
- Forensic guidance separates original evidence from derived/normalised values.
- OWASP GenAI guidance names trust boundaries, prompt injection, excessive agency, and the need for evaluation and permissions.
- Explorable explanations work when the reader changes a parameter and the model responds deterministically.

**Design decisions:**
- The "evidence field" scheme: every lab and work entry names provenance (`synthetic lab`, `verified scope`, `no public production case files yet`), status, evidence, and limits.
- Evidence clock always shows raw stamps next to offsets and corrected stamps; correction never overwrites the raw value.
- Agent boundary lab shows request, policy, model input, tool call, and decision. External send is denied by local policy-as-data (`model-send` denied); no model call is made, and the record says `model_calls: 0`.
- Playable parameters are deterministic: EDI=0/7, perspective (blue/red/purple/green), step 0–4, revision before/after, bit 0–9, UART pin tx/rx, offset correction on/off.

**Pitfalls avoided:** Citing CVE numbers, incidents, or metrics from memory; inventing NIST controls; implying OWASP endorses the site. Where exact versions matter (e.g. OWASP LLM Top 10), the site says "concept" rather than claiming a specific list version.

---

## 12. Visual language references

**Sources (prior knowledge; not re-fetched):**
- Cool Retro Term — https://github.com/Swordfish90/cool-retro-term
- Bruno Simon — https://bruno-simon.com/
- Three.js examples — https://threejs.org/examples/
- IBM Plex (typefaces) — https://www.ibm.com/plex/

**Observed patterns:** Retro-terminal effects are strongest when restrained and user-controlled; spatial portfolios work when the world makes navigation physical; Plex Sans/Mono pair editorial text with code-like labels without falling into a pure terminal look.

**Design decisions:** Three opt-in display profiles: Graphite (default), Amber CRT (warm phosphor with scanline texture, decorative only), Paper (light, print-like). Motion is a single toggle and defaults off under `prefers-reduced-motion`. IBM Plex Sans Variable and IBM Plex Mono are self-hosted through Fontsource; no font CDN. Body copy is prose-first on Work, Papers, About, Atlas cards, and the journal, not all-monospace.

**Pitfall avoided:** Making the whole site a fake terminal. Monospace is reserved for labels, data, and metadata.

---

## Composition studies

Sketches: `docs/compositions.html` (open locally in a browser; not part of the deployed site). Three compositions were compared at 1440×900 and 390×844.

| | A · Editorial first | B · Workbench first (chosen) | C · Spatial world |
|---|---|---|---|
| First viewport (1440×900) | Name, statement, CTA, small stage preview | Compact name/statement, stage + inspector + hex strip, panels below | Full-viewport 3D scene with sparse HUD |
| First viewport (390×844) | Editorial intro, stage below fold | Statement, stage, hex strip; inspector behind a FAB | 3D fills screen; hard to reach text |
| Editorials | Best reading measure | Quiet reading surface, prose-first | Secondary panel, weak |
| Evidence visibility | Low | High: selection, bytes, inspector always linked | Low: selection hidden in world |
| Performance risk | Low | Medium; mitigated by deferred engine + SVG fallback | High on low-end phones |
| Accessibility risk | Low | Medium; mitigated by full DOM table/listing/inspector + 2D/SVG | High (canvas-first) |
| Novelty | Low | Medium-high: synchronized analyst panes on a personal site | High but costly |

**Choice:** B, with A's reading surface for Work, Papers, and About. The 3D stage configures itself per route: exploded processor for MAK-01/overview, 5-step incident timeline for MAK-02, PCB/board for UART, trust graph for agent boundary, layered topic graph for Atlas, and three-clock stage for the evidence clock. A single persistent WebGL context is reused across routes and disposed when switching to 2D or when the page unloads.

**Abandoned from C:** full-screen spatial navigation, free-fly camera, and forcing the user to find content in 3D. Orbit is constrained (azimuth/polar limits, zoom clamp) and the stage is always paired with DOM content.

---

## Things deliberately not built

- No live CVE feed, no malware sample execution, no external scanner, no model calls, no analytics, no third-party fonts or scripts at runtime.
- No fabricated testimonials, certifications, percentages, or client names.
- No decompiler — the semantic notes are authored annotations, labelled as such in About/Credits.
- No arbitrary code input. Every fixture is a constant.
- No WebGPU path in this release (see §9).
- No public production case files; the Work ledger says so explicitly.

## Verification of research claims

Claims marked **fetched** were checked against the cited page content returned by web search on 30 December 2026. I did not open every page in full; for example, Wireshark and Perfetto details come from the official user-guide pages as returned in search excerpts. Claims marked **prior knowledge** are not verified for this date. See `docs/VERIFICATION.md` for what was fixed after re-checking (workflow action majors, the WebGPU note, and the research-outage note).
