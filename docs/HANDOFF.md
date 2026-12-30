# Handoff and open checks

Status at handoff (30 December 2026): the site is built and verified locally under the real `/security/` base path. It is **not pushed and not deployed**. The GitHub repository `M-Arham-Khan/security` returned 404 at last check and no GitHub CLI or credentials were available on this machine.

## Must do before/just after publishing (owner actions)

- [ ] **Confirm verified facts.** Name, GitHub handle (`M-Arham-Khan`), public email, LinkedIn URL, employer (iVolve Technologies), university (NED University of Engineering and Technology, Karachi), and city were carried from the earlier verified profile (`../marhamkhan/`). Re-confirm the email and LinkedIn are still the ones you want public.
- [ ] **Create the repository** `M-Arham-Khan/security` (public), push the contents of this `security/` folder as the repository root to `main`. No secrets or env files are needed. `.gitignore` excludes `node_modules`, `dist`, `shoot.log`, and local temp files.
- [ ] **Enable Pages via Actions:** Settings → Pages → Build and deployment → Source → **GitHub Actions**. The workflow uses `configure-pages@v5` without `enablement: true`; if Pages is not enabled for Actions first, that step fails with "Get Pages site failed. Please verify that the repository has Pages enabled and configured to build using GitHub Actions".
- [ ] **Watch the first workflow run.** Required: `npm ci`, typecheck, lint, validate, test, build all green; then the deploy job publishes `dist/`. `package-lock.json` must be committed (it exists locally from `npm install`).
- [ ] **Open https://m-arham-khan.github.io/security/** and confirm: fonts load from `./assets` (no CDN), the canvas or SVG stage appears, deep links work after a hard refresh (hash routing), and the browser console has no CSP errors. If the repository or base path is different, change `base` in `vite.config.ts` and `PROFILE.siteUrl` in `src/content/profile.ts`, and re-run the workflow.
- [ ] **Check the workflow action versions again at push time.** Pinned here per GitHub's official docs fetched 30 Dec 2026: `checkout@v6`, `setup-node@v5`, `configure-pages@v5`, `upload-pages-artifact@v4`, `deploy-pages@v4`. Newer majors (configure-pages v6, upload-pages-artifact v5, deploy-pages v5 which also needs `actions: read`) were mentioned by third-party release summaries; upgrade deliberately and re-test.
- [ ] **Real-device pass.** Local checks ran in headless Chrome with SwiftShader on Windows at 1440×900, 1280×720, 768×1024, 390×844, 360×800 and with reduced motion. Not verified: real mobile GPUs (iOS Safari, Android Chrome), Firefox/Safari rendering and WebGL context loss, Windows high-contrast/forced-colors, screen-reader speech (NVDA/VoiceOver), keyboard-only full pass, and print preview of papers. `docs/VERIFICATION.md` lists what was and was not checked.
- [ ] **Optional performance audit.** No Lighthouse/WebPageTest numbers were measured. The build's reported sizes are in `docs/VERIFICATION.md`; the Three.js chunk is deferred but still 150 kB gzipped once loaded.
- [ ] **Optional: verify the MAK-01 fixture with your own disassembler.** No `objdump`/`ndisasm` was available on this machine. To check locally: take the 11 code bytes (not the `.rodata` bytes), load at base `0x401000`, disassemble as x86-64, and confirm the same five instructions and `je` target `0x40100B`. The site's own tests assert this independently.

## Content follow-ups (owner decides)

- [ ] Add real, shareable security projects to `src/content/work.ts` (provenance `verified-work` or `pending-publication`). Keep the current statement that no production security case files are published until one is cleared.
- [ ] If you have public write-ups elsewhere (blog, GitHub, conference), add them to the external reading shelf (`src/content/references.ts`) after confirming the URLs.
- [ ] Decide whether to keep the two reading-shelf items annotated from prior knowledge (see `docs/design-research.md`); the notes are cautious but can be trimmed further.
- [ ] Optional: add a third journal issue or richer Atlas nodes. Follow `docs/CONTENT.md`; new routes also need the allowlist, 2D fallback, engine scene, and tests.

## Known limitations

- **Research timing.** Live web search was unavailable for most of the build and recovered late. The sources marked "fetched" in `docs/design-research.md` were checked then; sources marked "prior knowledge" were not re-fetched. No third-party statistics are quoted in the UI.
- **WebGPU is not used.** The stage uses Three.js `WebGLRenderer` for compatibility. Three.js `WebGPURenderer` (with WebGL 2 fallback and async `init()`) exists and is documented in `docs/design-research.md` as a future option; it would require TSL/node materials and new device testing.
- **Headless 3D.** Screenshots were captured in headless Chrome using SwiftShader. They prove the scene initialises and draws, not that it looks right on a real GPU or phone. Review `docs/shots/` and the live site before sharing.
- **Screenshots and browser checks** cover one engine (Chrome) and scripted interactions. See `docs/verification.json` for exact pass/fail records and any console/network errors.
- **Analytics**: none, by design. You will not get visit numbers unless you add a privacy-respecting service yourself (not included).
- **Copying the old portfolio:** `../marhamkhan/` (the SRE portfolio) was not modified. This site deploys to `/security/` and does not touch `/` or the old site.

## Rollback

If a deploy is wrong, revert the offending commit on `main`; the workflow re-deploys the previous static build. Pages serves only `dist/` uploaded by the workflow, so disabling the workflow or switching the Pages source stops updates. No database or server state exists to roll back.
