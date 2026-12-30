import { describe, expect, it } from 'vitest'
import { MAK01_DATA, MAK01_INSTRUCTIONS } from '../src/content/fixtures'
import {
  MAK01_MAX_STEP,
  asciiForByte,
  clampStep,
  edgeViewFor,
  fixtureBytes,
  formatOffset,
  formatVa,
  hexBytes,
  instructionAtVa,
  instructionForByte,
  pathBlocks,
  traceFor,
} from '../src/domain/trace'

describe('MAK-01 byte and instruction model', () => {
  it('owns 12 bytes with no gaps or overlap', () => {
    const bytes = fixtureBytes()
    expect(bytes).toHaveLength(12)
    expect(MAK01_INSTRUCTIONS.map((i) => i.offset)).toEqual([0, 2, 4, 6, 11])
    for (let offset = 0; offset < 12; offset++) {
      const owners = MAK01_INSTRUCTIONS.filter((i) => offset >= i.offset && offset < i.offset + i.bytes.length)
      expect(owners).toHaveLength(1)
      expect(instructionForByte(offset)?.va).toBe(owners[0]?.va)
    }
  })

  it('0x401004 selects bytes 74 05 at file offsets +0x04 and +0x05', () => {
    const instr = instructionAtVa(0x401004)
    expect(instr?.bytes).toEqual([0x74, 0x05])
    expect(hexBytes(instr?.bytes ?? [])).toBe('74 05')
    expect(instructionForByte(4)?.va).toBe(0x401004)
    expect(instructionForByte(5)?.va).toBe(0x401004)
    expect(instructionForByte(6)?.va).toBe(0x401006)
    expect(formatOffset(4)).toBe('+0x04')
    expect(formatVa(0x40100b)).toBe('0x40100B')
  })

  it('resolves the rel8 jump target from the next instruction', () => {
    const je = instructionAtVa(0x401004)
    const displacement = je?.bytes[1] ?? 0
    const nextInstruction = 0x401006
    const target = nextInstruction + displacement
    expect(target).toBe(0x40100b)
    expect(instructionAtVa(target)?.asm).toBe('ret')
    const edges = edgeViewFor(0x401004, 0)
    const taken = edges.find((e) => e.kind === 'taken')
    expect(taken?.destinationVa).toBe(0x40100b)
    expect(edges.find((e) => e.kind === 'fallthrough')?.destinationVa).toBe(0x401006)
  })

  it('maps every byte to its instruction in both directions', () => {
    const expected: Record<number, number> = { 0: 0x401000, 1: 0x401000, 2: 0x401002, 3: 0x401002, 4: 0x401004, 5: 0x401004, 6: 0x401006, 7: 0x401006, 8: 0x401006, 9: 0x401006, 10: 0x401006, 11: 0x40100b }
    for (const [offset, va] of Object.entries(expected)) {
      expect(instructionForByte(Number(offset))?.va).toBe(va)
    }
    for (const instr of MAK01_INSTRUCTIONS) {
      for (let o = instr.offset; o < instr.offset + instr.bytes.length; o++) {
        expect(instructionForByte(o)?.va).toBe(instr.va)
      }
    }
  })
})

describe('MAK-01 trace: EDI=0', () => {
  const trace = traceFor(0)

  it('zero case skips MOV and returns 0', () => {
    expect(trace.path).toEqual([0x401000, 0x401002, 0x401004, 0x40100b])
    expect(trace.skipped).toEqual([0x401006])
    expect(trace.returnValue).toBe(0)
    expect(trace.executedAt[0x401006]).toBeUndefined()
    expect(pathBlocks(0)).toEqual(['entry', 'entry', 'entry', 'ret'])
  })

  it('shows ZF=1 after TEST and takes the jump', () => {
    const afterTest = trace.steps[2]
    expect(afterTest?.executedVa).toBe(0x401002)
    expect(afterTest?.state.flags.zf).toBe(1)
    const afterJe = trace.steps[3]
    expect(afterJe?.executedVa).toBe(0x401004)
    expect(afterJe?.delta).toContain('branch taken')
    expect(afterJe?.state.flags.zf).toBe(1)
  })

  it('keeps EAX and flags unknown before the first instruction', () => {
    const entry = trace.steps[0]
    expect(entry?.executedVa).toBeNull()
    expect(entry?.state.eax).toBeNull()
    expect(entry?.state.flags.zf).toBeNull()
    expect(entry?.state.flags.cf).toBeNull()
  })
})

describe('MAK-01 trace: EDI=7', () => {
  const trace = traceFor(7)

  it('nonzero case executes MOV and returns 1', () => {
    expect(trace.path).toEqual([0x401000, 0x401002, 0x401004, 0x401006, 0x40100b])
    expect(trace.skipped).toEqual([])
    expect(trace.returnValue).toBe(1)
    expect(trace.executedAt[0x401006]).toBe(4)
  })

  it('shows ZF=0 after TEST and falls through', () => {
    expect(trace.steps[2]?.state.flags.zf).toBe(0)
    const afterJe = trace.steps[3]
    expect(afterJe?.delta).toContain('branch not taken')
    const afterMov = trace.steps[4]
    expect(afterMov?.executedVa).toBe(0x401006)
    expect(afterMov?.state.eax).toBe(1)
  })

  it('MOV preserves every flag', () => {
    const afterTest = trace.steps[2]?.state.flags
    const afterJe = trace.steps[3]?.state.flags
    const afterMov = trace.steps[4]?.state.flags
    expect(afterJe).toEqual(afterTest)
    expect(afterMov).toEqual(afterTest)
  })

  it('marks the real edge for each preset', () => {
    const zero = edgeViewFor(0x401004, 0)
    expect(zero.find((e) => e.kind === 'taken')?.active).toBe(true)
    expect(zero.find((e) => e.kind === 'fallthrough')?.active).toBe(false)
    const seven = edgeViewFor(0x401004, 7)
    expect(seven.find((e) => e.kind === 'taken')?.active).toBe(false)
    expect(seven.find((e) => e.kind === 'fallthrough')?.active).toBe(true)
  })
})

describe('step bounds and data section', () => {
  it('clamps the step cursor to the real trace length', () => {
    expect(clampStep(-5, 0)).toBe(0)
    expect(clampStep(99, 0)).toBe(4)
    expect(clampStep(99, 7)).toBe(MAK01_MAX_STEP)
    expect(MAK01_MAX_STEP).toBe(5)
  })

  it('keeps the MAK initials separate from the executable bytes', () => {
    expect(MAK01_DATA.bytes).toEqual([0x4d, 0x41, 0x4b])
    expect(MAK01_DATA.ascii).toBe('MAK')
    expect(fixtureBytes()).not.toContain(0x4d)
    expect(asciiForByte(0x41)).toBe('A')
    expect(asciiForByte(0x00)).toBe('.')
  })
})
