# Credits and licences

## First-party work

All site copy, lab fixtures, domain logic, 3D scenes, SVG figures, glyphs/monogram, CSS, and documentation in this repository are original to Muhammad Arham Khan's portfolio project unless a section below says otherwise.

The MAK-01 fixture is a hand-assembled 12-byte data model written for illustration, not a compiled program or a copy of any third-party binary. The MAK-02 incident, the UART frame, the evidence-clock values, and the agent boundary record are synthetic.

No AI-generated images, stock photos, icon packs, or copied third-party assets are used.

## Runtime dependencies

| Component | Version | Licence | Use |
|---|---|---|---|
| React / React DOM | 18.3.1 | MIT | UI |
| Three.js (`three`) | 0.188.0 | MIT | 3D stage (WebGLRenderer) |
| IBM Plex Sans Variable (`@fontsource-variable/ibm-plex-sans`) | 6.0.2 | SIL Open Font License 1.1 | Editorial sans typeface, self-hosted |
| IBM Plex Mono (`@fontsource/ibm-plex-mono`) | 6.0.2 | SIL Open Font License 1.1 | Labels, code, data, self-hosted |

Fonts are bundled from the Fontsource npm packages into the build; nothing is loaded from a font CDN. IBM Plex is © IBM Corp. and licensed under the SIL Open Font License, Version 1.1. The licence permits bundling and redistribution; the fonts are not sold on their own.

## Build and test tooling (not shipped in the site)

| Component | Version | Licence |
|---|---|---|
| Vite | 6.4.1 | MIT |
| TypeScript | 5.7.2 | Apache-2.0 |
| Vitest | 3.2.4 | MIT |
| `@vitejs/plugin-react` | 4.3.4 | MIT |
| `playwright-core` | 1.49.1 | Apache-2.0 |
| `@types/react`, `@types/react-dom`, `@types/three` | 18.3.x / 0.188.0 | MIT |

`playwright-core` is used only by `scripts/shoot.mjs` against a locally installed Chrome or Edge. No browser binaries are downloaded by this project.

## GitHub Actions

The deployment workflow uses official actions: `actions/checkout@v6`, `actions/setup-node@v5`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v4`, and `actions/deploy-pages@v4`. Their licences are those of the actions repositories (MIT).

## References and reading shelf

The Papers page lists public external references with links and original annotations (`src/content/references.ts`). External pages are not copied, mirrored, or embedded. Names and trademarks belong to their owners. A link does not imply endorsement of this site by the referenced authors or organisations. Some reference annotations were written from prior knowledge; see `docs/design-research.md` for which sources were fetched during the build.

## Self-hosted fonts: file list note

Fontsource packages include multiple Unicode-range subsets (Latin, Latin-ext, Cyrillic, Greek, Vietnamese). The build copies the full package CSS/font set; browsers load only the subsets needed for the glyphs on the page. All files come from the installed packages under their OFL licence.

## Contact for corrections

Open an issue or contact the author via the links on the About page (GitHub: `M-Arham-Khan`). If any attribution is missing or wrong, it will be corrected in the repository.
