---
title: The event that never arrived
subtitle: Schema drift in a synthetic denial pipeline
date: 2026-12-30
tags: detection, schema drift, DFIR
---

## The synthetic case

MAK-02 is an explicitly synthetic investigation. It is not a client engagement and it is not live telemetry. One case ID links three views of the same five moments on a UTC ruler marked in milliseconds: a red hypothesis, a blue evidence view, and a purple validation view.

::figure mak02-timeline The five moments of MAK-02 on a UTC ruler in milliseconds. The audit event exists at the emitter, vanishes at the collector, and never reaches the detection rule before the fix.

The story is short. At `+0 ms` a test harness asks to read a fictional protected document. At `+12 ms` the policy engine denies the read. At `+18 ms` the service emits one audit event. At `+42 ms` the collector drops it. At `+90 ms` the detection evaluation finds the expected detection absent.

## What each boundary recorded

At the harness there is a request log. At the policy engine there is a decision: deny. At the emitter there is a raw JSON event with `schema: 2`, `event_id: evt-syn-0007`, and the identity of the caller in `principal.id`. The document is never returned.

Then the event reaches the collector. The collector runs an older parser that expects schema v1 and reads a top-level `user_id`. The v2 event has no such field. The parser rejects it, and everything downstream — the rule, the alert, the dashboard — sees nothing.

The temptation is to conclude that the missing alert hides a successful breach. It does not. The denial happened at `+12 ms`, before the event was even written. A missing downstream alert is an evidence gap. It cannot, on its own, establish that access succeeded, and it cannot establish that it failed either. The honest statement is: the control worked, and the evidence chain broke.

## The schema gap

Put the two shapes next to each other and the drift is visible:

```json
{
  "schema": 2,
  "principal": { "id": "svc.synthetic-harness", "type": "service" },
  "action": "document.read",
  "decision": "deny"
}
```

The older parser's view:

```text
expects schema: 1
identity field: user_id
```

`principal.id` exists. `user_id` is absent. Nothing in the event is malicious or corrupted. It is a contract change on one side of a boundary with no matching change on the other.

## Correcting the mapping

The purple perspective applies one correction: map `user_id ← principal.id`. The corrected replay then runs the same five moments again. The access decision stays `denied`. The event now survives the collector and reaches the rule. The detection result changes from `missing` to `observed`.

This is the core assertion of the fixture, and it is exercised by tests: the fix must not invent an access, and it must not change the denial. A replay that suddenly reports "access granted" would be a bug in the story, not a successful fix.

::figure mak02-mapping Before and after the field mapping. The denial is identical in both revisions.

## What the replay does not prove

A corrected parser would have caught this event. It would not catch every future drift. Schema versions can change for good reasons, and the right long-term fix may be a contract test in CI, a schema registry, or a parser that reads both fields for a transition window.

The fixture also keeps its assumptions visible. Times are synthetic and exact. There is no clock skew in MAK-02 (the evidence clock lab covers that separately). There is no noisy pipeline, no partial delivery, and no second event that could confuse the rule. Real incidents have all four problems at once.

## Limitations and next steps

MAK-02 is a teaching model. It runs entirely in local data structures. The raw event, the old parser record, and the mapping are shown as data, not as a live pipeline. Nothing here is a detection engineering benchmark, and the "detection observed" badge is derived from fixture assertions rather than from a real rule engine.

The next useful step for a reader is to ask three questions about their own stack: where does identity live in the newest event schema, what does the oldest consumer still expect, and which test would have failed when those two answers diverged?[^1]

[^1]: A contract test between an emitter and a consumer is cheaper than an incident review. The fixture is a reminder, not a replacement for that test.
