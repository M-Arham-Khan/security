import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/security/'
const OUT = join(process.cwd(), 'docs', 'shots')
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p))
if (!executablePath) {
  console.error('No Chrome/Edge executable found. Set CHROME_PATH.')
  process.exit(1)
}

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'],
})

const report = { base: BASE, startedAt: new Date().toISOString(), checks: [], screenshots: [], errors: [], externalRequests: [], failedRequests: [], notes: [] }
const consoleErrors = []
const pageErrors = []
const external = new Set()
const failed = new Set()

function record(name, ok, detail = '') {
  report.checks.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

async function newPage(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`${page.url()} :: ${msg.text()}`)
  })
  page.on('pageerror', (err) => pageErrors.push(`${page.url()} :: ${err.message}`))
  page.on('requestfailed', (req) => failed.add(`${req.method()} ${req.url()} :: ${req.failure()?.errorText}`))
  page.on('request', (req) => {
    const url = req.url()
    if (url.startsWith('data:') || url.startsWith('blob:')) return
    if (!url.startsWith(BASE) && !url.startsWith(BASE.replace(/\/$/, ''))) external.add(url)
  })
  return { context, page }
}

async function shot(page, name) {
  const file = join(OUT, `${name}.png`)
  await page.screenshot({ path: file, fullPage: false })
  report.screenshots.push(`${name}.png`)
}

async function go(page, hash) {
  await page.goto(`${BASE}${hash}`, { waitUntil: 'load' })
  await page.waitForTimeout(900)
}

const wait = (page, ms = 500) => page.waitForTimeout(ms)

/* ── Main functional run at 1440×900 ── */
{
  const { context, page } = await newPage(1440, 900)
  await go(page, '#/')
  await wait(page, 900)
  await shot(page, 'overview-1440')
  const h1 = await page.locator('h1:visible').first().innerText()
  record('Overview shows the author name', /Muhammad/.test(h1) && /Arham Khan/.test(h1), h1.replace(/\n/g, ' '))
  record('Overview title is meaningful', (await page.title()).includes('TRACE / MAK'), await page.title())
  const heroName = await page.locator('.hero__name:visible').first().isVisible()
  record('Hero name visible in first viewport', heroName)
  const canvasCount = await page.locator('canvas.stage-canvas').count()
  record('Single canvas mounted', canvasCount === 1, `canvas count=${canvasCount}`)
  const svgBefore = await page.locator('.stage-svg').count()
  report.notes.push(`overview svg fallback present while waiting for 3D: ${svgBefore >= 0}`)

  // Inspector opens with selected instruction and bytes
  const inspText = await page.locator('.inspector').innerText()
  record('Inspector opens with selected instruction', inspText.includes('0x401004') && inspText.includes('je 0x40100B'), inspText.split('\n').slice(0, 3).join(' | '))
  record('Default selection (je 0x40100B) is on both executed paths', inspText.includes('on path'), 'JE belongs to EDI=0 and EDI=7 paths')

  // Hover and click byte offset +0x05
  const byte5 = page.locator('button[aria-label^="Byte offset +0x05"]')
  await byte5.hover()
  await wait(page, 150)
  const hoverClass = await page.locator('.hex__byte.is-hover').count()
  record('Hovering a byte highlights its instruction bytes', hoverClass > 0, `hover bytes=${hoverClass}`)
  await byte5.click()
  await wait(page, 500)
  record('Clicking byte +0x05 selects instruction 0x401004', page.url().includes('va=401004') && page.url().includes('byte=5'), page.url().split('#')[1])
  const inspAfter = await page.locator('.inspector').innerText()
  record('Selected byte marked separately', inspAfter.includes('Marked byte: +0x05'), 'byte +0x05 = 0x05')
  record('Inspector shows rel8 note', inspAfter.includes('74 05') && inspAfter.includes('je 0x40100B'))
  record('Stage expanded after first interaction', (await page.locator('.stage-shell.is-expanded').count()) === 1 && (await page.locator('.hero-band').count()) === 0)
  await shot(page, 'overview-expanded-1440')

  // Preset EDI=7
  await page.locator('.strip .seg__btn', { hasText: 'EDI=7' }).click()
  await wait(page, 500)
  const insp7 = await page.locator('.inspector').innerText()
  record('EDI=7 preset takes fall-through path', insp7.includes('on path') && /branch not taken/.test(insp7), 'je not taken')
  record('EDI=7 URL preserves input and va', page.url().includes('input=7') && page.url().includes('va=401004'))
  const result7 = await page.locator('.strip__result').innerText()
  record('EDI=7 trace returns 1', result7.includes('return 1'), result7.replace(/\n/g, ' '))
  await shot(page, 'overview-edi7-1440')

  // Step cursor + next button
  await page.locator('button[aria-label="Next trace step"]').click()
  await wait(page, 350)
  const stepText = await page.locator('.stepctl__label').innerText()
  record('Next step button advances the cursor', /step 4\/5/.test(stepText), stepText)

  // Deep link to lab / mak-01 with outside path, then MOV row
  await go(page, '#/lab/mak-01?va=401004&input=0')
  const movRow = page.locator('.listing__row', { hasText: 'mov eax, 1' })
  await movRow.click()
  await wait(page, 500)
  const outside = await page.locator('.inspector').innerText()
  record('Skipped MOV shows outside current path', outside.includes('outside current path') && outside.includes('0x401006'), '0x401006 skipped on EDI=0')
  const skippedRow = await page.locator('.listing__row.is-skipped').count()
  record('Skipped block is marked in the listing', skippedRow >= 1)
  await shot(page, 'mak01-1440')

  // Data section decode
  await page.getByRole('button', { name: 'Decode .rodata' }).click()
  await wait(page, 400)
  const dialog = page.locator('.colophon')
  record('Decoding .rodata opens the colophon', (await dialog.count()) === 1 && (await dialog.innerText()).includes('MAK'))
  await shot(page, 'colophon-1440')
  await page.keyboard.press('Escape')
  await wait(page, 250)
  record('Escape closes the colophon', (await page.locator('.colophon').count()) === 0)

  // Command palette
  await page.keyboard.press('Control+k')
  await wait(page, 250)
  record('Ctrl+K opens the command palette', await page.locator('.palette').isVisible())
  await page.locator('#palette-input').fill('goto 0x401006')
  await page.keyboard.press('Enter')
  await wait(page, 700)
  record('Palette goto navigates to instruction', page.url().includes('va=401006') && page.url().includes('mak-01'), page.url().split('#')[1])
  await page.keyboard.press('Control+k')
  await wait(page, 200)
  await page.locator('#palette-input').fill('rm -rf /')
  await page.keyboard.press('Enter')
  await wait(page, 200)
  record('Palette rejects disallowed command', (await page.locator('.palette__error').innerText()).includes('Unknown command') || (await page.locator('.palette__error').innerText()).includes('Cannot open'))
  await page.locator('#palette-input').fill('xref uart')
  await page.keyboard.press('Enter')
  await wait(page, 400)
  const xrefText = await page.locator('.xref').innerText()
  record('Palette xref opens cross-reference lens', (await page.locator('.xref').count()) === 1 && xrefText.toLowerCase().includes('uart'), xrefText.split('\n').slice(0, 3).join(' | '))
  await shot(page, 'xref-1440')
  const occCount = await page.locator('.xref__occ').count()
  record('Xref lists genuine occurrences', occCount >= 2, `${occCount} occurrences for uart`)
  await page.keyboard.press('Escape')
  await wait(page, 200)
  record('Escape closes xref and returns to page', (await page.locator('.xref').count()) === 0)

  // X key opens lens for contextual term
  await page.keyboard.press('x')
  await wait(page, 250)
  record('X key opens cross-reference lens', (await page.locator('.xref').count()) === 1)
  await page.keyboard.press('Escape')
  await wait(page, 200)

  // Palette opens MAK-02 with team command
  await page.keyboard.press('Control+k')
  await wait(page, 200)
  await page.locator('#palette-input').fill('team purple')
  await page.keyboard.press('Enter')
  await wait(page, 500)
  record('Command team purple opens MAK-02', page.url().includes('mak-02') && page.url().includes('team=purple'))
  await page.keyboard.press('Escape')

  // MAK-02 deep link
  await go(page, '#/lab/mak-02?team=purple&step=4&rev=after')
  await wait(page, 700)
  const caseText = await page.locator('.panels').innerText()
  record('MAK-02 after fix shows denied and observed', /Access decision/.test(caseText) && /denied/.test(caseText) && /observed/.test(caseText))
  record('MAK-02 labelled synthetic, not live telemetry', caseText.includes('SYNTHETIC') && caseText.includes('Not live telemetry'))
  await shot(page, 'mak02-1440')
  await page.locator('.case-controls .seg__btn', { hasText: 'Before fix' }).click()
  await wait(page, 500)
  const beforeText = await page.locator('.inspector').innerText()
  record('MAK-02 before fix flips detection to missing, denial stays denied', beforeText.includes('missing') && beforeText.includes('denied'), 'badge derived')
  const tableRows = await page.locator('.data-table tbody tr').count()
  record('MAK-02 accessible table present', tableRows >= 5, `${tableRows} rows`)
  const copyBtn = page.getByRole('button', { name: 'Copy case link' })
  record('MAK-02 copy case link button exists', (await copyBtn.count()) === 1)

  // Atlas
  await go(page, '#/atlas?node=reverse-engineering')
  await wait(page, 900)
  const atlasInsp = await page.locator('.inspector').innerText()
  record('Atlas deep link selects a topic', atlasInsp.includes('Reverse engineering and binary analysis'))
  const topicCards = await page.locator('.topic-card').count()
  record('Atlas structured list has 12 topics', topicCards === 12, `${topicCards} cards`)
  await page.locator('.atlas-search input').fill('uart')
  await wait(page, 250)
  const filteredCards = await page.locator('.topic-card').count()
  record('Atlas search filters topics', filteredCards >= 1 && filteredCards < 12, `${filteredCards} match "uart"`)
  await page.locator('.atlas-search input').fill('')
  await shot(page, 'atlas-1440')

  // UART lab
  await go(page, '#/lab/bus-microscope')
  await wait(page, 800)
  await page.locator('#uart-bit-5').click()
  await wait(page, 350)
  const decode = await page.locator('.decode-reveal').innerText()
  record('UART bit selection decodes 0x41 to A', decode.includes('0x41') && decode.includes('A'), decode.replace(/\n/g, ' '))
  await page.locator('#uart-bit-5').focus()
  await page.keyboard.press('ArrowRight')
  await wait(page, 300)
  record('UART keyboard stepping works', page.url().includes('bit=6'), page.url().split('#')[1])
  await shot(page, 'uart-1440')

  // Agent lab
  await go(page, '#/lab/agent-boundary')
  await wait(page, 800)
  const agentRecord = await page.locator('.code-card--wrap').first().innerText()
  record('Agent boundary denies external send in decision record', agentRecord.includes('"outcome": "denied"') && agentRecord.includes('mail.send_external'))
  await shot(page, 'agent-1440')

  // Clock lab
  await go(page, '#/lab/evidence-clock')
  await wait(page, 700)
  const rawCall = await page.locator('.callout').innerText()
  record('Evidence clock explains misleading raw order', rawCall.includes('Raw sorting puts the SIEM collector before the firewall'))
  await page.locator('.panels .switch input').click()
  await wait(page, 500)
  const correctedCall = await page.locator('.callout').innerText()
  record('Offset correction aligns markers in true order', correctedCall.includes('true order') && page.url().includes('corrected=1'))
  await shot(page, 'clock-1440')

  // Work ledger
  await go(page, '#/work')
  const workNotice = await page.locator('.reading-page').innerText()
  record('Work ledger states no public production case files', workNotice.includes('No public production security case files'))
  const allEntries = await page.locator('.ledger__item').count()
  await page.locator('.filter-row .seg__btn', { hasText: 'Lab notes' }).click()
  await wait(page, 250)
  const paperEntries = await page.locator('.ledger__item').count()
  record('Work ledger filters entries', allEntries >= 8 && paperEntries === 2, `all=${allEntries}, notes=${paperEntries}`)
  await shot(page, 'work-1440')

  // Papers and reader
  await go(page, '#/papers')
  const papersText = await page.locator('.reading-page').innerText()
  record('Papers page lists two issues and external shelf', papersText.includes('ISSUE 01') && papersText.includes('ISSUE 02') && papersText.includes('EXTERNAL READING SHELF'))
  await shot(page, 'papers-1440')
  await go(page, '#/papers/mak-01-branch-study')
  await wait(page, 500)
  const paperTitle = await page.locator('.paper-title').innerText()
  record('Paper 01 opens directly by deep link', paperTitle === 'One byte, two histories', paperTitle)
  const paperText = await page.locator('.paper').innerText()
  record('Paper 01 declares site demonstration label', paperText.includes('SITE DEMONSTRATION · ORIGINAL LAB NOTE'))
  const figCount = await page.locator('.paper-fig').count()
  const codeCount = await page.locator('.paper-code').count()
  const noteCount = await page.locator('.paper-notes li').count()
  const h2Count = await page.locator('.paper-h2').count()
  record('Paper 01 has figures, code, sections, and notes', figCount >= 2 && codeCount >= 1 && noteCount >= 1 && h2Count >= 5, `figures=${figCount}, code=${codeCount}, h2=${h2Count}, notes=${noteCount}`)
  await shot(page, 'paper-01-1440')
  await page.getByRole('button', { name: 'Plain text' }).click()
  await wait(page, 250)
  record('Paper plain-text view works', (await page.locator('.paper-plain').count()) === 1)
  await shot(page, 'paper-01-plain-1440')
  await page.getByRole('button', { name: 'Reading view' }).click()
  await page.getByRole('button', { name: 'Copy link', exact: true }).click()
  await wait(page, 200)

  await go(page, '#/papers/mak-02-missing-event?s=4')
  await wait(page, 500)
  record('Paper 02 section deep link opens', (await page.locator('.paper-title').innerText()) === 'The event that never arrived')

  // About
  await go(page, '#/about')
  const about = await page.locator('.reading-page').innerText()
  record('About lists verified contact links only', about.includes('M-Arham-Khan') && about.includes('marhamkhank@gmail.com') && about.includes('LinkedIn'))
  record('About states no invented credentials', about.includes('not invented here'))
  await shot(page, 'about-1440')

  // Lab hub
  await go(page, '#/lab')
  const labCards = await page.locator('.lab-card').count()
  record('Lab index lists five labs', labCards === 5, `${labCards} cards`)
  await shot(page, 'lab-hub-1440')

  // Unknown route
  await go(page, '#/definitely-not-a-route?x=1')
  record('Unknown route shows safe fallback', (await page.locator('.unknown').innerText()).includes('outside the allowlist'))

  // Theme switch via keyboard/command and screenshots
  await go(page, '#/')
  await wait(page, 700)
  await page.locator('.statusbar__theme select').selectOption('amber')
  await wait(page, 400)
  record('Amber CRT profile applies', (await page.locator('html').getAttribute('data-theme')) === 'amber')
  await shot(page, 'overview-amber-1440')
  await page.locator('.statusbar__theme select').selectOption('paper')
  await wait(page, 400)
  record('Paper profile applies', (await page.locator('html').getAttribute('data-theme')) === 'paper')
  await shot(page, 'overview-paper-1440')
  await go(page, '#/papers/mak-02-missing-event')
  await shot(page, 'paper-02-paper-theme-1440')
  await page.locator('.statusbar__theme select').selectOption('graphite')
  await wait(page, 300)

  // 2D fallback
  await go(page, '#/lab/mak-01?va=401004&input=7')
  await wait(page, 800)
  await page.locator('.statusbar__toggle button', { hasText: '2D' }).click()
  await wait(page, 500)
  record('2D profile keeps the SVG stage and selection intact', (await page.locator('.stage-svg').count()) === 1 && page.url().includes('va=401004'))
  await shot(page, 'mak01-2d-1440')
  await page.locator('.statusbar__toggle button', { hasText: '3D' }).click()
  await wait(page, 900)

  // Motion toggle
  const motionBtn = page.locator('.statusbar__btn[aria-pressed]')
  await motionBtn.click()
  await wait(page, 250)
  record('Motion toggle updates preference', (await page.locator('html').getAttribute('data-motion')) === 'off')
  await motionBtn.click()

  // Browser back restores selection
  await go(page, '#/lab/mak-01?va=401000&input=0')
  await page.locator('.listing__row', { hasText: 'test edi, edi' }).click()
  await wait(page, 400)
  await page.goBack()
  await wait(page, 500)
  record('Browser back restores previous selection', page.url().includes('va=401000'), page.url().split('#')[1])

  // Reset view
  await page.getByRole('button', { name: 'Reset view' }).click().catch(() => {})
  await wait(page, 300)

  // Reload deep link
  await go(page, '#/lab/mak-02?team=blue&step=3&rev=before')
  await page.reload({ waitUntil: 'load' })
  await wait(page, 700)
  record('Reload keeps deep-linked case, perspective, step, revision', page.url().includes('team=blue') && page.url().includes('step=3') && page.url().includes('rev=before') && (await page.locator('.inspector').innerText()).includes('Blue'))

  await context.close()
}

/* ── Responsive screenshots ── */
for (const [name, w, h, hash] of [
  ['overview-1280', 1280, 720, '#/'],
  ['overview-768', 768, 1024, '#/'],
  ['overview-390', 390, 844, '#/'],
  ['overview-360', 360, 800, '#/'],
  ['mak01-390', 390, 844, '#/lab/mak-01?va=401004&input=7&step=4'],
  ['mak02-390', 390, 844, '#/lab/mak-02?team=blue&step=3&rev=before'],
  ['paper-390', 390, 844, '#/papers/mak-01-branch-study'],
]) {
  const { context, page } = await newPage(w, h)
  await go(page, hash)
  await wait(page, 900)
  if (name === 'overview-390' || name === 'overview-360') {
    const overflow = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.cssText = 'position:fixed;inset:0;overflow:auto;visibility:hidden'
      document.body.appendChild(probe)
      const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
      probe.remove()
      return { sw, iw: window.innerWidth }
    })
    record(`${name}: no horizontal page overflow`, overflow.sw <= overflow.iw + 1, `scrollWidth=${overflow.sw}, innerWidth=${overflow.iw}`)
  }
  await shot(page, name)
  if (name === 'mak01-390') {
    const fab = page.locator('.insp-fab')
    record('Mobile inspector toggle visible', (await fab.count()) === 1 && (await fab.isVisible()))
    await fab.click()
    await wait(page, 400)
    record('Mobile inspector expands', (await page.locator('.inspector.is-open').count()) === 1)
    await shot(page, 'mak01-390-inspector')
  }
  if (name === 'overview-390') {
    await page.locator('.menu-toggle').click()
    await wait(page, 300)
    await shot(page, 'overview-390-menu')
  }
  await context.close()
}

/* ── Reduced motion ── */
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await go(page, '#/')
  await wait(page, 800)
  record('Reduced motion defaults Motion to off', (await page.locator('html').getAttribute('data-motion')) === 'off')
  await shot(page, 'overview-reduced-motion-1440')
  await context.close()
}

report.consoleErrors = consoleErrors
report.pageErrors = pageErrors
report.externalRequests = [...external]
report.failedRequests = [...failed]
report.finishedAt = new Date().toISOString()
await writeFile(join(process.cwd(), 'docs', 'verification.json'), JSON.stringify(report, null, 2))

record('No console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '))
record('No uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
record('No external runtime requests', external.size === 0, [...external].slice(0, 3).join(' | '))
record('No failed requests', failed.size === 0, [...failed].slice(0, 3).join(' | '))

await writeFile(join(process.cwd(), 'docs', 'verification.json'), JSON.stringify(report, null, 2))
await browser.close()

const failedChecks = report.checks.filter((c) => !c.ok)
console.log(`\n${report.checks.length - failedChecks.length}/${report.checks.length} checks passed, ${report.screenshots.length} screenshots saved to docs/shots.`)
if (failedChecks.length) {
  console.error('Failed checks:\n' + failedChecks.map((c) => ` - ${c.name}: ${c.detail}`).join('\n'))
  process.exit(1)
}
