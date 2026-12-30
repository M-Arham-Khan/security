import { UART_FIXTURE } from '../content/fixtures'

export type FrameSegment = {
  index: number
  kind: 'idle' | 'start' | 'data' | 'stop'
  label: string
  value: 0 | 1
  durationUs: number | null
  bitIndex: number | null
  explanation: string
}

export const UART_START_BIT_INDEX = 0
export const UART_DATA_START_INDEX = 1
export const UART_STOP_INDEX = 9

export function dataBitsLsbFirst(byte: number): number[] {
  return Array.from({ length: 8 }, (_, i) => (byte >> i) & 1)
}

export function frameBits(byte: number): number[] {
  return [0, ...dataBitsLsbFirst(byte), 1]
}

export function frameSegments(byte: number = UART_FIXTURE.byte): FrameSegment[] {
  const bits = frameBits(byte)
  const bitUs = UART_FIXTURE.bitDurationUs
  const segments: FrameSegment[] = [
    {
      index: -1,
      kind: 'idle',
      label: 'idle',
      value: 1,
      durationUs: null,
      bitIndex: null,
      explanation: 'The line rests high before the frame. Idle is not a data bit.',
    },
  ]
  bits.forEach((value, i) => {
    if (i === UART_START_BIT_INDEX) {
      segments.push({
        index: i,
        kind: 'start',
        label: 'start',
        value: 0,
        durationUs: bitUs,
        bitIndex: i,
        explanation: 'Start bit. The line drops low for one bit time: 1 / 9600 s ≈ 104.17 µs.',
      })
    } else if (i === UART_STOP_INDEX) {
      segments.push({
        index: i,
        kind: 'stop',
        label: 'stop',
        value: 1,
        durationUs: bitUs,
        bitIndex: i,
        explanation: 'Stop bit. The line returns high for one bit time and the frame ends.',
      })
    } else {
      const dataIndex = i - UART_DATA_START_INDEX
      segments.push({
        index: i,
        kind: 'data',
        label: `d${dataIndex}`,
        value: value as 0 | 1,
        durationUs: bitUs,
        bitIndex: i,
        explanation: `Data bit d${dataIndex} (LSB first) = ${value}.`,
      })
    }
  })
  return segments
}

export function decodeFrame(bits: number[]): { ok: boolean; byte: number | null; char: string | null; reason: string } {
  if (bits.length !== 10) return { ok: false, byte: null, char: null, reason: 'A frame needs 10 bits: start, 8 data bits, stop.' }
  const start = bits[0]
  const stop = bits[9]
  if (start !== 0) return { ok: false, byte: null, char: null, reason: 'Start bit must be low (0).' }
  if (stop !== 1) return { ok: false, byte: null, char: null, reason: 'Stop bit must be high (1).' }
  let byte = 0
  for (let i = 0; i < 8; i++) {
    if (bits[i + 1] === 1) byte |= 1 << i
  }
  const printable = byte >= 0x20 && byte <= 0x7e
  return {
    ok: true,
    byte,
    char: printable ? String.fromCharCode(byte) : null,
    reason: printable ? 'Valid 8N1 frame.' : 'Valid frame. The byte is not printable ASCII.',
  }
}

export function decodeFixture(): { byte: number; char: string; bits: number[] } {
  const bits = frameBits(UART_FIXTURE.byte)
  const decoded = decodeFrame(bits)
  return { byte: decoded.byte ?? UART_FIXTURE.byte, char: decoded.char ?? UART_FIXTURE.char, bits }
}

/** Which waveform segment covers a character offset in microseconds from frame start. */
export function segmentAtUs(us: number): FrameSegment | undefined {
  const segs = frameSegments()
  const bitUs = UART_FIXTURE.bitDurationUs
  if (us < 0) return segs[0]
  const bitIndex = Math.min(Math.floor(us / bitUs), 9)
  return segs.find((s) => s.bitIndex === bitIndex)
}
