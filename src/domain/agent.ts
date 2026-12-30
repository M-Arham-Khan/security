import { AGENT_EDGES, AGENT_NODES } from '../content/fixtures'

export function agentEdgeById(id: string) {
  return AGENT_EDGES.find((e) => e.id === id)
}

export function agentNodeById(id: string) {
  return AGENT_NODES.find((n) => n.id === id)
}

export function deniedEdges(): string[] {
  return AGENT_EDGES.filter((e) => e.outcome === 'denied').map((e) => e.id)
}

export function decisionRecordFor(edgeId: string | null) {
  const edge = edgeId ? agentEdgeById(edgeId) : undefined
  return {
    case_id: 'SYN-AGENT-0004',
    run_mode: 'deterministic local replay',
    selected_edge: edge ? edge.id : null,
    source: edge ? edge.source : null,
    trust: edge ? edge.trust : null,
    permission: edge ? edge.permission : null,
    outcome: edge ? edge.outcome : null,
    tool_permissions: ['ticket.read', 'summary.write_local'],
    denied_permission: 'mail.send_external',
    policy_decision: 'deny',
    validated_output: 'local_summary',
    deterministic: true,
  }
}
