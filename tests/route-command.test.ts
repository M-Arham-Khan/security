import { describe, expect, it } from 'vitest'
import { parseCommand, completions, COMMAND_HELP } from '../src/domain/command'
import { encodeRoute, parseHash, routeTitle } from '../src/domain/route'
import { parseHash as pHash } from '../src/domain/route'

describe('hash route codec', () => {
  it('parses the stable MAK-01 link and preserves selection', () => {
    const route = parseHash('#/lab/mak-01?va=401004&input=7')
    expect(route.name).toBe('mak01')
    expect(route.va).toBe(0x401004)
    expect(route.input).toBe(7)
  })

  it('round-trips every route with valid parameters', () => {
    const routes = [
      { name: 'overview' as const, va: 0x401006, input: 7 as const, step: 4, byte: 7 },
      { name: 'work' as const },
      { name: 'atlas' as const, node: 'reverse-engineering' },
      { name: 'papers' as const },
      { name: 'papers' as const, paperSlug: 'mak-01-branch-study', section: 's-2' },
      { name: 'about' as const },
      { name: 'lab' as const },
      { name: 'mak01' as const, va: 0x401004, byte: 5, input: 0 as const, step: 2 },
      { name: 'mak02' as const, team: 'blue' as const, step: 3, revision: 'after' as const },
      { name: 'clock' as const, corrected: true },
      { name: 'uart' as const, pin: 'tx', bit: 4 },
      { name: 'agent' as const, edge: 'model-send' },
    ]
    for (const route of routes) {
      const hash = encodeRoute(route)
      const back = parseHash(hash)
      expect(back.name).toBe(route.name)
      expect(encodeRoute(back)).toBe(hash)
    }
  })

  it('preserves case, perspective, step, and revision for MAK-02', () => {
    const hash = encodeRoute({ name: 'mak02', team: 'purple', step: 4, revision: 'after' })
    expect(hash).toBe('#/lab/mak-02?team=purple&step=4&rev=after')
    const route = parseHash(hash)
    expect(route.team).toBe('purple')
    expect(route.step).toBe(4)
    expect(route.revision).toBe('after')
  })

  it('rejects out-of-range and disallowed values with safe defaults', () => {
    expect(parseHash('#/lab/mak-01?va=deadbeef&step=99&byte=250&input=5').va).toBeUndefined()
    const bounded = parseHash('#/lab/mak-01?step=99&input=7')
    expect(bounded.step).toBe(5)
    expect(parseHash('#/lab/mak-01?va=401003').va).toBeUndefined()
    expect(parseHash('#/lab/mak-01?byte=12').byte).toBeUndefined()
    expect(parseHash('#/lab/mak-02?team=green&step=77&rev=later')).toMatchObject({ name: 'mak02', team: undefined, step: 4, revision: undefined })
    expect(parseHash('#/lab/bus-microscope?bit=10&pin=evil')).toMatchObject({ name: 'uart', bit: undefined, pin: undefined })
    expect(parseHash('#/lab/agent-boundary?edge=../etc')).toMatchObject({ name: 'agent', edge: undefined })
    expect(parseHash('#/atlas?node=not-a-topic').node).toBeUndefined()
    expect(parseHash('#/papers/not-a-paper').name).toBe('unknown')
    expect(parseHash('#/nope?x=1').name).toBe('unknown')
    expect(parseHash('#/papers/mak-01-branch-study?s=javascript:1').section).toBeUndefined()
  })

  it('provides a meaningful title for every route', () => {
    expect(routeTitle(parseHash('#/'))).toContain('TRACE / MAK')
    expect(routeTitle(parseHash('#/lab/mak-01'))).toContain('MAK-01')
    expect(routeTitle(parseHash('#/lab/mak-02'))).toContain('MAK-02')
    expect(routeTitle(parseHash('#/unknown'))).toContain('Unknown')
  })

  it('canonicalises the overview query without changing the path', () => {
    expect(encodeRoute({ name: 'overview' })).toBe('#/')
    expect(encodeRoute({ name: 'overview', va: 0x401004, input: 7 })).toBe('#/?va=401004&input=7')
    expect(parseHash('#/?va=401004&input=7').va).toBe(0x401004)
  })
})

describe('allowlisted command grammar', () => {
  it('parses every documented command', () => {
    expect(parseCommand('help')).toMatchObject({ ok: true, action: { type: 'help' } })
    expect(parseCommand('symbols')).toMatchObject({ ok: true, action: { type: 'symbols' } })
    expect(parseCommand('open mak-01')).toMatchObject({ ok: true, action: { type: 'open', target: 'mak-01' } })
    expect(parseCommand('open mak-02')).toMatchObject({ ok: true, action: { type: 'open', target: 'mak-02' } })
    expect(parseCommand('goto 0x401004')).toMatchObject({ ok: true, action: { type: 'goto', va: 0x401004 } })
    expect(parseCommand('goto 40100b')).toMatchObject({ ok: true, action: { type: 'goto', va: 0x40100b } })
    expect(parseCommand('step')).toMatchObject({ ok: true, action: { type: 'step' } })
    expect(parseCommand('compare')).toMatchObject({ ok: true, action: { type: 'compare' } })
    expect(parseCommand('team blue')).toMatchObject({ ok: true, action: { type: 'team', team: 'blue' } })
    expect(parseCommand('xref uart')).toMatchObject({ ok: true, action: { type: 'xref', term: 'uart' } })
    expect(parseCommand('papers')).toMatchObject({ ok: true, action: { type: 'papers' } })
    expect(parseCommand('theme paper')).toMatchObject({ ok: true, action: { type: 'theme', theme: 'paper' } })
    expect(parseCommand('motion off')).toMatchObject({ ok: true, action: { type: 'motion', on: false } })
    expect(parseCommand('reset')).toMatchObject({ ok: true, action: { type: 'reset' } })
    expect(parseCommand('view 2d')).toMatchObject({ ok: true, action: { type: 'view', mode: '2d' } })
    expect(parseCommand('history')).toMatchObject({ ok: true, action: { type: 'history', clear: false } })
    expect(parseCommand('clear history')).toMatchObject({ ok: true, action: { type: 'history', clear: true } })
    expect(COMMAND_HELP.length).toBeGreaterThan(8)
  })

  it('rejects arbitrary code, shell, URLs, and unknown targets with concise errors', () => {
    for (const bad of ['rm -rf /', 'eval(alert(1))', 'open https://example.com', 'open ../../etc', 'goto 0xdeadbeef', 'goto 401003', 'team green', 'xref sql injection', 'theme neon', 'curl http://x', '<script>alert(1)</script>']) {
      const result = parseCommand(bad)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error.length).toBeGreaterThan(5)
    }
  })

  it('offers completions from the same allowlist', () => {
    expect(completions('go')).toContain('goto 0x401004')
    expect(completions('theme ')).toEqual(expect.arrayContaining(['theme graphite', 'theme amber', 'theme paper']))
    expect(completions('totally-unknown')).toEqual([])
  })
})

void pHash
