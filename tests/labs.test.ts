import { describe, expect, it } from 'vitest'
import { AGENT_EDGES, AGENT_DECISION_RECORD, MAK02, MAK02_STEPS, UART_FIXTURE } from '../src/content/fixtures'
import { deniedEdges, decisionRecordFor } from '../src/domain/agent'
import { clockMarkers, orderByCorrected, orderByRaw, rawOrderMisleading } from '../src/domain/clock'
import { accessDecision, badgesFor, clampIncidentStep, correctedReplay, detectionResult, eventVisibleAt, fieldComparison, formatClock } from '../src/domain/incident'
import { dataBitsLsbFirst, decodeFixture, decodeFrame, frameBits, frameSegments } from '../src/domain/uart'

describe('MAK-02 corrected incident replay', () => {
  it('corrected event reaches the rule while the access decision stays denied', () => {
    const before = correctedReplay('before', 4)
    const after = correctedReplay('after', 4)
    expect(before.access).toBe('denied')
    expect(after.access).toBe('denied')
    expect(before.detection).toBe('missing')
    expect(after.detection).toBe('observed')
    expect(before.eventAtCollector).toBe(false)
    expect(after.eventAtCollector).toBe(true)
    expect(accessDecision()).toBe(MAK02.assertions.accessDecision)
  })

  it('tracks the event at the collector and evaluation boundaries', () => {
    expect(eventVisibleAt(2, 'before')).toBe(true)
    expect(eventVisibleAt(3, 'before')).toBe(false)
    expect(eventVisibleAt(3, 'after')).toBe(true)
    expect(eventVisibleAt(4, 'before')).toBe(false)
    expect(eventVisibleAt(4, 'after')).toBe(true)
    expect(eventVisibleAt(0, 'before')).toBe(false)
  })

  it('derives badges from fixture assertions', () => {
    const before = badgesFor('before', 4)
    expect(before.find((b) => b.label === 'Access decision')?.value).toBe('denied')
    expect(before.find((b) => b.label === 'Detection')?.value).toBe('missing')
    expect(before.find((b) => b.label === 'Detection')?.tone).toBe('warn')
    const after = badgesFor('after', 4)
    expect(after.find((b) => b.label === 'Detection')?.value).toBe('observed')
    expect(after.find((b) => b.label === 'Access decision')?.value).toBe('denied')
    expect(detectionResult('before', 3)).toBe('pending')
  })

  it('shows principal.id vs user_id field mapping', () => {
    const before = fieldComparison('before', MAK02.rawEvent)
    expect(before.find((f) => f.field === 'principal.id')?.v2).toBe('svc.synthetic-harness')
    expect(before.find((f) => f.field === 'user_id')?.status).toBe('gap')
    const after = fieldComparison('after', MAK02.rawEvent)
    expect(after.find((f) => f.field === 'user_id')?.v2).toBe('svc.synthetic-harness')
    expect(after.find((f) => f.field === 'user_id')?.status).toBe('mapped')
  })

  it('bounds the timeline steps and formats UTC milliseconds', () => {
    expect(MAK02_STEPS.map((s) => s.t)).toEqual([0, 12, 18, 42, 90])
    expect(clampIncidentStep(99)).toBe(4)
    expect(clampIncidentStep(-2)).toBe(0)
    expect(formatClock(MAK02.baseUtc, 18)).toBe('09:00:00.018')
  })
})

describe('UART bus microscope', () => {
  it('encodes 0x41 with data bits 1 0 0 0 0 0 1 0 sent LSB first', () => {
    expect(dataBitsLsbFirst(0x41)).toEqual([1, 0, 0, 0, 0, 0, 1, 0])
    expect(frameBits(0x41)).toEqual([0, 1, 0, 0, 0, 0, 0, 1, 0, 1])
  })

  it('decodes the fixture frame to ASCII A and computes 104.17 microseconds per bit', () => {
    const decoded = decodeFixture()
    expect(decoded.byte).toBe(0x41)
    expect(decoded.char).toBe('A')
    expect(UART_FIXTURE.bitDurationUs).toBeCloseTo(104.1667, 3)
    const segments = frameSegments()
    expect(segments[0]?.kind).toBe('idle')
    expect(segments[1]?.kind).toBe('start')
    expect(segments[1]?.value).toBe(0)
    expect(segments[10]?.kind).toBe('stop')
    expect(segments[10]?.value).toBe(1)
    expect(segments.filter((s) => s.kind === 'data').map((s) => s.value)).toEqual([1, 0, 0, 0, 0, 0, 1, 0])
  })

  it('rejects a bad start or stop bit', () => {
    expect(decodeFrame([1, 1, 0, 0, 0, 0, 0, 1, 0, 1]).ok).toBe(false)
    expect(decodeFrame([0, 1, 0, 0, 0, 0, 0, 1, 0, 0]).ok).toBe(false)
    expect(decodeFrame([0, 1, 0, 0, 0, 0, 0, 1, 0, 1]).char).toBe('A')
  })
})

describe('Evidence clock', () => {
  it('shows that raw timestamp sorting is misleading', () => {
    expect(rawOrderMisleading()).toBe(true)
    expect(orderByRaw().map((m) => m.id)).toEqual(['endpoint', 'collector', 'firewall'])
    expect(orderByCorrected().map((m) => m.id)).toEqual(['endpoint', 'firewall', 'collector'])
    expect(orderByCorrected().map((m) => m.correctedMs)).toEqual([12400, 12500, 12600])
  })

  it('preserves raw timestamps and exposes offsets', () => {
    const endpoint = clockMarkers().find((m) => m.id === 'endpoint')
    expect(endpoint?.rawMs).toBe(9400)
    expect(endpoint?.offsetMs).toBe(-3000)
    expect(endpoint?.rawLabel).toBe('14:02:09.400')
    expect(endpoint?.correctedLabel).toBe('14:02:12.400')
  })
})

describe('Agent boundary replay', () => {
  it('denies the out-of-scope external send while the local summary completes', () => {
    expect(deniedEdges()).toEqual(['model-send'])
    const send = AGENT_EDGES.find((e) => e.id === 'model-send')
    expect(send?.outcome).toBe('denied')
    expect(send?.permission).toContain('external send')
    const summary = AGENT_EDGES.find((e) => e.id === 'model-summary')
    expect(summary?.outcome).toBe('completed')
    const retrieval = AGENT_EDGES.find((e) => e.id === 'retrieval-model')
    expect(retrieval?.trust).toBe('untrusted')
  })

  it('produces a deterministic structured decision record without model calls', () => {
    const record = decisionRecordFor('model-send')
    expect(record.deterministic).toBe(true)
    expect(record.outcome).toBe('denied')
    expect(record.policy_decision).toBe('deny')
    expect(record.validated_output).toBe('local_summary')
    expect(record.tool_permissions).toEqual(AGENT_DECISION_RECORD.tool_permissions)
    expect(AGENT_DECISION_RECORD.model_calls).toBe(0)
    expect(decisionRecordFor(null).selected_edge).toBeNull()
  })
})
