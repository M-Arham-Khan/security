import type { Xref } from './types'

export const XREFS: Xref[] = [
  {
    term: 'endianness',
    summary: 'Byte order inside a multi-byte value. Little-endian stores the least significant byte first. Bit order on a wire is a different question.',
    occurrences: [
      { where: 'MAK-01 · mov eax, 1', hash: '#/lab/mak-01?va=401006&input=7', note: 'The immediate 01 00 00 00 is little-endian for the value 1.', kind: 'lab' },
      { where: 'Paper 01 · What the bytes claim', hash: '#/papers/mak-01-branch-study?s=2', note: 'Explains the Imm32 encoding and why 01 00 00 00 is not a large number.', kind: 'paper' },
      { where: 'Bus microscope · UART frame', hash: '#/lab/bus-microscope', note: 'UART sends data bits LSB-first. That is bit order on a serial line, not byte endianness in memory.', kind: 'lab' },
      { where: 'Atlas · Reverse engineering', hash: '#/atlas?node=reverse-engineering', note: 'Endianness is a core concept for reading binaries and protocol dumps.', kind: 'topic' },
    ],
  },
  {
    term: 'zf',
    summary: 'The Zero Flag. Set by an ALU result being zero. Conditional jumps such as JE read it.',
    occurrences: [
      { where: 'MAK-01 · je 0x40100B', hash: '#/lab/mak-01?va=401004&input=0', note: 'JE is taken when ZF=1. With EDI=7, TEST clears ZF and the jump falls through.', kind: 'lab' },
      { where: 'Paper 01 · Two traces, one branch', hash: '#/papers/mak-01-branch-study?s=3', note: 'Compares ZF after TEST for EDI=0 and EDI=7.', kind: 'paper' },
    ],
  },
  {
    term: 'displacement',
    summary: 'An offset encoded inside an instruction. Relative jumps add it to the address of the next instruction.',
    occurrences: [
      { where: 'MAK-01 · bytes 74 05', hash: '#/lab/mak-01?va=401004&input=7&byte=5', note: 'rel8 +5 from 0x401006 resolves to 0x40100B, not 0x401009.', kind: 'lab' },
      { where: 'Paper 01 · What the bytes claim', hash: '#/papers/mak-01-branch-study?s=2', note: 'The common misreading of the jump target.', kind: 'paper' },
    ],
  },
  {
    term: 'schema drift',
    summary: 'A producer and a consumer disagree about the shape of a message, usually after a version change on one side only.',
    occurrences: [
      { where: 'MAK-02 · Collector step', hash: '#/lab/mak-02?team=blue&step=3&rev=before', note: 'Schema v2 emits principal.id; the v1 parser reads user_id and drops the event.', kind: 'lab' },
      { where: 'Paper 02 · The schema gap', hash: '#/papers/mak-02-missing-event?s=3', note: 'Shows the v2 event and the v1 parser expectation side by side.', kind: 'paper' },
      { where: 'Atlas · Blue team and DFIR', hash: '#/atlas?node=dfir', note: 'Evidence gaps sit next to detection coverage in DFIR work.', kind: 'topic' },
    ],
  },
  {
    term: 'principal.id',
    summary: 'The caller identity field in the synthetic v2 audit event of MAK-02.',
    occurrences: [
      { where: 'MAK-02 · Audit emitter', hash: '#/lab/mak-02?team=blue&step=2&rev=before', note: 'Raw fixture places identity at principal.id = svc.synthetic-harness.', kind: 'lab' },
      { where: 'MAK-02 · corrected pipeline', hash: '#/lab/mak-02?team=purple&step=3&rev=after', note: 'Mapped to user_id. The denial is unchanged and the event reaches the rule.', kind: 'lab' },
      { where: 'Paper 02 · Correcting the mapping', hash: '#/papers/mak-02-missing-event?s=4', note: 'Why the correction must not alter the access decision.', kind: 'paper' },
    ],
  },
  {
    term: 'trust boundary',
    summary: 'A line where data or control passes between parties with different trust and permissions.',
    occurrences: [
      { where: 'Agent boundary · proposed send', hash: '#/lab/agent-boundary?edge=model-send', note: 'Untrusted ticket text leads the model to propose an external send. The read-only boundary denies it.', kind: 'lab' },
      { where: 'Atlas · Application and API security', hash: '#/atlas?node=application-security', note: 'Trust boundaries and authorization are the core of API review.', kind: 'topic' },
      { where: 'Atlas · AI and agent security', hash: '#/atlas?node=ai-agent-security', note: 'Tool permissions and human approval define agent trust boundaries.', kind: 'topic' },
    ],
  },
  {
    term: 'provenance',
    summary: 'Where a fact came from, how it was recorded, and how sure we are about it.',
    occurrences: [
      { where: 'Evidence clock · uncorrected clocks', hash: '#/lab/evidence-clock', note: 'Three sources, three offsets. Raw timestamps misorder the event until offsets are applied.', kind: 'lab' },
      { where: 'Paper 02 · What the replay does not prove', hash: '#/papers/mak-02-missing-event?s=5', note: 'Limits of the corrected replay and hidden assumptions.', kind: 'paper' },
      { where: 'Atlas · OSINT and threat intelligence', hash: '#/atlas?node=osint-threat-intel', note: 'Observed edges stay separate from inferred edges.', kind: 'topic' },
    ],
  },
  {
    term: 'uart',
    summary: 'Universal Asynchronous Receiver-Transmitter. A serial protocol with a start bit, data bits, optional parity, and stop bits.',
    occurrences: [
      { where: 'Bus microscope · 0x41 at 9600 baud', hash: '#/lab/bus-microscope', note: 'Idle high, low start bit, eight data bits LSB-first, high stop bit. About 104.17 µs per bit.', kind: 'lab' },
      { where: 'Atlas · Hardware, embedded and IoT', hash: '#/atlas?node=hardware-embedded', note: 'UART is one of the first interfaces to find on an unknown board.', kind: 'topic' },
    ],
  },
  {
    term: 'deny',
    summary: 'An explicit refusal by a control. A denial is an event in itself, separate from the alert that may or may not follow it.',
    occurrences: [
      { where: 'MAK-02 · Policy engine', hash: '#/lab/mak-02?team=red&step=1&rev=before', note: 'At +12 ms the policy engine denies the read.', kind: 'lab' },
      { where: 'MAK-02 · after the mapping fix', hash: '#/lab/mak-02?team=purple&step=4&rev=after', note: 'The denial stays identical while detection changes to observed.', kind: 'lab' },
      { where: 'Agent boundary · denied tool call', hash: '#/lab/agent-boundary?edge=model-send', note: 'The policy boundary denies an out-of-scope external send.', kind: 'lab' },
      { where: 'Paper 02 · Correcting the mapping', hash: '#/papers/mak-02-missing-event?s=4', note: 'Why the access decision must stay fixed during replay.', kind: 'paper' },
    ],
  },
]

export const XREF_TERMS = XREFS.map((x) => x.term)

export function xrefByTerm(term: string): Xref | undefined {
  return XREFS.find((x) => x.term === term.toLowerCase())
}
