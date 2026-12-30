import type { Route } from '../domain/route'

export type LabIndexEntry = {
  id: string
  title: string
  tagline: string
  description: string
  route: Route
  meta: string
}

export const LAB_ROUTES: LabIndexEntry[] = [
  {
    id: 'mak-01',
    title: 'MAK-01 · Branch study',
    tagline: 'One conditional jump, two histories',
    description:
      'An inert 12-byte x86-64 fixture. Click a byte, follow the branch, compare EDI=0 and EDI=7, and read registers that stay unknown until an instruction defines them.',
    route: { name: 'mak01', va: 0x401004, input: 7, step: 3 },
    meta: '5 instructions · 3 blocks · 2 trace paths',
  },
  {
    id: 'mak-02',
    title: 'MAK-02 · The missing event',
    tagline: 'One case, three perspectives, five milliseconds',
    description:
      'A synthetic denied read. Follow the evidence gap caused by schema drift and replay the corrected mapping while the access decision stays denied.',
    route: { name: 'mak02', team: 'purple', step: 4, revision: 'after' },
    meta: '5 timeline steps · red / blue / purple',
  },
  {
    id: 'evidence-clock',
    title: 'Evidence clock',
    tagline: 'Three sources, three clocks, one event',
    description: 'Toggle offset correction and watch three markers align. Raw timestamps always stay visible, because raw sorting can mislead.',
    route: { name: 'clock' },
    meta: '3 sources · ms ruler · offset toggle',
  },
  {
    id: 'bus-microscope',
    title: 'Bus microscope',
    tagline: 'Decode UART 0x41 one bit at a time',
    description: 'Select a pin on the synthetic board, then step through idle high, the low start bit, eight LSB-first data bits, and the high stop bit at 9600 baud.',
    route: { name: 'uart', pin: 'tx' },
    meta: '8N1 · 104.17 µs per bit · ASCII A',
  },
  {
    id: 'agent-boundary',
    title: 'Agent boundary',
    tagline: 'A denied tool call and a safe local summary',
    description: 'Retrieved ticket text tries to steer an agent into an external send. Follow the read-only boundary decision, edge by edge, with no model or network call.',
    route: { name: 'agent' },
    meta: '5 edges · deterministic replay',
  },
]
